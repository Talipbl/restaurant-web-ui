import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  ChefHat,
  Clock,
  Flame,
  PackageCheck,
  RotateCcw,
  Search,
  UtensilsCrossed,
  WifiOff,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ProductStockMode } from '../../api/models/commerce';
import {
  OrderLineStatus,
  OrderStatus,
  orderService,
  type OrderDto,
  type OrderLineDto,
} from '../../api/services/order/orderService';
import { productService, type ProductLookupDto } from '../../api/services/product/productService';
import {
  productVariantService,
  type ProductComponentDto,
} from '../../api/services/product/productVariantService';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { useRestaurant } from '../../context/RestaurantContext';
import { cn } from '../../lib/utils';
import { KdsHeader, type ConnectionStatus } from './KdsHeader';
import { KdsOrderCard, type KdsColumnType } from './KdsOrderCard';

interface KdsOrder extends OrderDto {
  lines: OrderLineDto[];
}

function getEarliestFiredAt(order: KdsOrder): number {
  const timestamps = order.lines
    .map((line) => (line.firedAt ? new Date(line.firedAt).getTime() : Number.NaN))
    .filter((timestamp) => Number.isFinite(timestamp));
  return timestamps.length > 0 ? Math.min(...timestamps) : Number.MAX_SAFE_INTEGER;
}

interface UndoState {
  orderId: string;
  lineIds: number[];
  previousStatus: OrderLineStatus;
  message: string;
  expiresAt: number;
}

const POLLING_INTERVAL_MS = 8_000;

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;
  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new AudioContextConstructor();
  }
  return audioContext;
}

async function unlockNewOrderSound(): Promise<void> {
  const context = getAudioContext();
  if (context?.state === 'suspended') await context.resume();
}

async function playNewOrderTone(): Promise<void> {
  const audioContext = getAudioContext();
  if (!audioContext) return;
  if (audioContext.state === 'suspended') await audioContext.resume();
  if (audioContext.state !== 'running') return;

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.1, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.3);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.3);
}

export default function KitchenDisplayView() {
  const { t } = useTranslation();
  const { currentOu, currentOuId, isBranchSelected } = useRestaurant();
  const queryClient = useQueryClient();

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastRefreshAt, setLastRefreshAt] = useState<Date | null>(null);
  const [inPrepOrderIds, setInPrepOrderIds] = useState<Set<string>>(() => new Set());
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [columnFilters, setColumnFilters] = useState<{ queue: string; in_progress: string; ready: string }>({
    queue: '',
    in_progress: '',
    ready: '',
  });

  const knownKitchenLineIds = useRef<Set<number> | null>(null);

  // Network / Connection status tracking
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Tarayıcılar sesi yalnız kullanıcı etkileşiminden sonra başlatır. KDS açıkken ilk
  // dokunma/tuşla ses bağlamını hazırlarız; böylece sonraki polling bildirimi sessiz kalmaz.
  useEffect(() => {
    const unlock = () => void unlockNewOrderSound().catch(() => undefined);
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Fetch Open Orders
  const ordersQuery = useQuery({
    queryKey: ['kds', 'orders', currentOuId],
    queryFn: async (): Promise<KdsOrder[]> => {
      const result = await orderService.getList({
        status: OrderStatus.Open,
        sorting: 'creationTime asc',
        maxResultCount: 200,
      });
      setLastRefreshAt(new Date());
      return result.items;
    },
    enabled: isBranchSelected,
    refetchInterval: POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  // Fetch Products lookup for names and stock modes
  const productsQuery = useQuery({
    queryKey: ['kds', 'products', currentOuId],
    queryFn: async (): Promise<ProductLookupDto[]> => {
      const [availableRes, lookupRes] = await Promise.all([
        currentOuId
          ? productService.getAvailableProducts(currentOuId, { maxResultCount: 500 }).catch(() => ({ items: [] }))
          : Promise.resolve({ items: [] }),
        productService.getLookup().catch(() => []),
      ]);

      const map = new Map<string, ProductLookupDto>();
      (lookupRes || []).forEach((p) => p?.id && map.set(p.id, p));
      (availableRes.items || []).forEach((p) => p?.id && map.set(p.id, p));
      return Array.from(map.values());
    },
    enabled: isBranchSelected,
    staleTime: 60_000,
  });

  const productNames = useMemo(
    () => new Map(productsQuery.data?.map((p) => [p.id, p.name]) ?? []),
    [productsQuery.data]
  );

  const productLookupMap = useMemo(
    () => new Map(productsQuery.data?.map((p) => [p.id, p]) ?? []),
    [productsQuery.data]
  );

  const compositeVariantIds = useMemo(() => {
    const variantIds = new Set<string>();
    (ordersQuery.data ?? []).forEach((order) => {
      order.lines.forEach((line) => {
        const lookup = productLookupMap.get(line.productVariantId);
        if (lookup?.stockMode === ProductStockMode.Composite) {
          variantIds.add(line.productVariantId);
        }
      });
    });
    return Array.from(variantIds).sort();
  }, [ordersQuery.data, productLookupMap]);

  // Fetch Composite Product Recipe Components
  const componentsQuery = useQuery({
    queryKey: ['kds', 'components', currentOuId, compositeVariantIds.join(',')],
    queryFn: async (): Promise<Record<string, ProductComponentDto[]>> => {
      if (compositeVariantIds.length === 0) return {};
      const results = await Promise.all(
        compositeVariantIds.map(async (varId) => {
          const comps = await productVariantService.getComponents(varId, currentOuId ?? undefined).catch(() => []);
          return [varId, comps] as const;
        })
      );
      return Object.fromEntries(results);
    },
    enabled: isBranchSelected && compositeVariantIds.length > 0,
    staleTime: 60_000,
  });

  const componentsMap = componentsQuery.data ?? {};

  // Split orders into the 3 columns:
  // Column 1: Sırada Bekleyenler (queue) -> mutfağa gönderilmiş, henüz hazırlığa alınmamış satırlar
  // Column 2: Hazırlananlar (in_progress) -> lines in InKitchen that staff explicitly clicked "Hazırlamaya Al"
  // Column 3: Hazır Bekleyenler (ready) -> lines in Ready status
  const queueOrders = useMemo(() => {
    return (ordersQuery.data ?? [])
      .map((order) => ({
        ...order,
        lines: order.lines.filter(
          (line) =>
            line.status === OrderLineStatus.InKitchen &&
            !inPrepOrderIds.has(order.id)
        ),
      }))
      .filter((order) => order.lines.length > 0)
      .sort((a, b) => getEarliestFiredAt(a) - getEarliestFiredAt(b));
  }, [ordersQuery.data, inPrepOrderIds]);

  const inPrepOrders = useMemo(() => {
    return (ordersQuery.data ?? [])
      .map((order) => ({
        ...order,
        lines: order.lines.filter(
          (line) =>
            line.status === OrderLineStatus.InKitchen &&
            inPrepOrderIds.has(order.id)
        ),
      }))
      .filter((order) => order.lines.length > 0)
      .sort((a, b) => getEarliestFiredAt(a) - getEarliestFiredAt(b));
  }, [ordersQuery.data, inPrepOrderIds]);

  const readyOrders = useMemo(() => {
    return (ordersQuery.data ?? [])
      .map((order) => ({
        ...order,
        lines: order.lines.filter((line) => line.status === OrderLineStatus.Ready),
      }))
      .filter((order) => order.lines.length > 0)
      .sort((a, b) => new Date(a.creationTime).getTime() - new Date(b.creationTime).getTime());
  }, [ordersQuery.data]);

  // Audio tone notification on new queue item
  useEffect(() => {
    const incomingIds = new Set(
      [...queueOrders, ...inPrepOrders].flatMap((order) => order.lines.map((line) => line.id))
    );
    if (
      soundEnabled &&
      knownKitchenLineIds.current &&
      [...incomingIds].some((id) => !knownKitchenLineIds.current?.has(id))
    ) {
      void playNewOrderTone().catch(() => undefined);
    }
    knownKitchenLineIds.current = incomingIds;
  }, [queueOrders, inPrepOrders, soundEnabled]);

  // Status mutations with Undo support
  const markReadyMutation = useMutation({
    mutationFn: ({ orderId, lineIds }: { orderId: string; lineIds: number[] }) =>
      orderService.markLinesReady(orderId, { lineIds }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['kds', 'orders', currentOuId] });
      // Remove from prep set if was in prep
      setInPrepOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(variables.orderId);
        return next;
      });
      // Show 5-second undo toast
      triggerUndoToast({
        orderId: variables.orderId,
        lineIds: variables.lineIds,
        previousStatus: OrderLineStatus.InKitchen,
        message: t('KdsOrderReadyToast'),
      });
    },
  });

  const markDeliveredMutation = useMutation({
    mutationFn: ({ orderId, lineIds }: { orderId: string; lineIds: number[] }) =>
      orderService.markLinesDelivered(orderId, { lineIds }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['kds', 'orders', currentOuId] });
      triggerUndoToast({
        orderId: variables.orderId,
        lineIds: variables.lineIds,
        previousStatus: OrderLineStatus.Ready,
        message: t('KdsOrderDeliveredToast'),
      });
    },
  });

  const fireLinesMutation = useMutation({
    mutationFn: ({ orderId, lineIds }: { orderId: string; lineIds: number[] }) =>
      orderService.fireLines(orderId, { lineIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kds', 'orders', currentOuId] });
    },
  });

  const triggerUndoToast = ({
    orderId,
    lineIds,
    previousStatus,
    message,
  }: {
    orderId: string;
    lineIds: number[];
    previousStatus: OrderLineStatus;
    message: string;
  }) => {
    setUndoState({
      orderId,
      lineIds,
      previousStatus,
      message,
      expiresAt: Date.now() + 5000,
    });
  };

  // Undo Toast Countdown
  useEffect(() => {
    if (!undoState) return;
    const interval = setInterval(() => {
      if (Date.now() >= undoState.expiresAt) {
        setUndoState(null);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [undoState]);

  const handleUndo = () => {
    if (!undoState) return;
    const { orderId, lineIds, previousStatus } = undoState;
    if (previousStatus === OrderLineStatus.InKitchen) {
      // Revert from Ready to InKitchen / Prep
      setInPrepOrderIds((prev) => new Set(prev).add(orderId));
      fireLinesMutation.mutate({ orderId, lineIds });
    } else if (previousStatus === OrderLineStatus.Ready) {
      // Revert from Delivered to Ready
      markReadyMutation.mutate({ orderId, lineIds });
    }
    setUndoState(null);
  };

  const handleAction = (orderId: string, lineIds: number[], actionType: 'start' | 'ready' | 'deliver') => {
    if (actionType === 'start') {
      // Move to Hazırlananlar (in_progress)
      setInPrepOrderIds((prev) => new Set(prev).add(orderId));
    } else if (actionType === 'ready') {
      // Move to Hazır Bekleyenler (ready)
      markReadyMutation.mutate({ orderId, lineIds });
    } else if (actionType === 'deliver') {
      // Move to Delivered
      markDeliveredMutation.mutate({ orderId, lineIds });
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={t('KitchenDisplay')} />;
  }

  const connectionStatus: ConnectionStatus = !isOnline
    ? 'offline'
    : ordersQuery.isError || productsQuery.isError
    ? 'degraded'
    : 'online';

  const isLoading = ordersQuery.isLoading || productsQuery.isLoading;

  return (
    <section className="min-h-screen bg-slate-950 p-4 sm:p-6 text-slate-50 flex flex-col font-sans select-none overflow-x-hidden">
      {/* Header */}
      <KdsHeader
        branchName={currentOu?.displayName}
        connectionStatus={connectionStatus}
        lastRefreshAt={lastRefreshAt}
        soundEnabled={soundEnabled}
        isFetching={ordersQuery.isFetching}
        onToggleSound={() => {
          void unlockNewOrderSound().catch(() => undefined);
          setSoundEnabled((prev) => !prev);
        }}
        onRefresh={() => void ordersQuery.refetch()}
      />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-500 bg-rose-950/80 p-4 text-white shadow-xl animate-pulse">
          <div className="flex items-center gap-3">
            <WifiOff className="size-7 text-rose-400" />
            <div>
              <p className="font-extrabold text-base">{t('KdsOfflineBanner')}</p>
              <p className="text-xs text-rose-200">{t('KdsQueueUnavailableDescription')}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="border-rose-400 bg-rose-900 text-white hover:bg-rose-800 font-bold min-h-11"
            onClick={() => void ordersQuery.refetch()}
          >
            {t('Refresh')}
          </Button>
        </div>
      )}

      {/* Main 3-Column Display Body */}
      {isLoading ? (
        <KdsSkeletonLoader />
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Column A: Sırada Bekleyenler */}
          <KdsColumnView
            columnType="queue"
            title={t('KdsPendingQueue')}
            icon={<Clock className="size-6 text-blue-400" />}
            badgeColor="bg-blue-500 text-white"
            orders={queueOrders}
            filterText={columnFilters.queue}
            onFilterChange={(val) => setColumnFilters((prev) => ({ ...prev, queue: val }))}
            productNames={productNames}
            organizationUnitId={currentOuId ?? undefined}
            componentsMap={componentsMap}
            isSubmitting={markReadyMutation.isPending}
            onAction={handleAction}
            emptyMessage={t('KdsNoPendingOrders')}
          />

          {/* Column B: Hazırlananlar */}
          <KdsColumnView
            columnType="in_progress"
            title={t('KdsInPreparation')}
            icon={<Flame className="size-6 text-amber-400" />}
            badgeColor="bg-amber-400 text-slate-950"
            orders={inPrepOrders}
            filterText={columnFilters.in_progress}
            onFilterChange={(val) => setColumnFilters((prev) => ({ ...prev, in_progress: val }))}
            productNames={productNames}
            organizationUnitId={currentOuId ?? undefined}
            componentsMap={componentsMap}
            isSubmitting={markReadyMutation.isPending}
            onAction={handleAction}
            emptyMessage={t('KdsNoPrepOrders')}
          />

          {/* Column C: Hazır Bekleyenler */}
          <KdsColumnView
            columnType="ready"
            title={t('KdsReadyPickup')}
            icon={<BellRing className="size-6 text-emerald-400" />}
            badgeColor="bg-emerald-400 text-slate-950"
            orders={readyOrders}
            filterText={columnFilters.ready}
            onFilterChange={(val) => setColumnFilters((prev) => ({ ...prev, ready: val }))}
            productNames={productNames}
            organizationUnitId={currentOuId ?? undefined}
            componentsMap={componentsMap}
            isSubmitting={markDeliveredMutation.isPending}
            onAction={handleAction}
            emptyMessage={t('KdsNoReadyPickupOrders')}
          />
        </div>
      )}

      {/* Floating Undo Toast (5 Seconds) */}
      {undoState && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-4 rounded-2xl border-2 border-amber-400 bg-slate-900 px-6 py-4 text-white shadow-2xl animate-in slide-in-from-bottom-5">
          <div className="flex items-center gap-3">
            <PackageCheck className="size-7 text-emerald-400" />
            <div>
              <p className="font-extrabold text-base">{undoState.message}</p>
              <p className="text-xs text-slate-300 font-mono">
                #{undoState.orderId.slice(0, 8)}
              </p>
            </div>
          </div>
          <Button
            type="button"
            className="min-h-12 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm px-5 rounded-xl shadow active:scale-95 touch-manipulation"
            onClick={handleUndo}
          >
            <RotateCcw className="size-5 mr-1.5" />
            {t('KdsUndo')}
          </Button>
        </div>
      )}
    </section>
  );
}

interface KdsColumnViewProps {
  columnType: KdsColumnType;
  title: string;
  icon: React.ReactNode;
  badgeColor: string;
  orders: KdsOrder[];
  filterText: string;
  onFilterChange: (val: string) => void;
  productNames: Map<string, string>;
  organizationUnitId?: string;
  componentsMap: Record<string, ProductComponentDto[]>;
  isSubmitting: boolean;
  onAction: (orderId: string, lineIds: number[], actionType: 'start' | 'ready' | 'deliver') => void;
  emptyMessage: string;
}

function KdsColumnView({
  columnType,
  title,
  icon,
  badgeColor,
  orders,
  filterText,
  onFilterChange,
  productNames,
  organizationUnitId,
  componentsMap,
  isSubmitting,
  onAction,
  emptyMessage,
}: KdsColumnViewProps) {
  const { t } = useTranslation();
  const [showSearch, setShowSearch] = useState(false);

  // Filter orders by order number or table number
  const filteredOrders = useMemo(() => {
    if (!filterText.trim()) return orders;
    const term = filterText.toLowerCase();
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(term) ||
        (o.tableNumber && o.tableNumber.toLowerCase().includes(term))
    );
  }, [orders, filterText]);

  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border p-4 shadow-inner min-h-[650px] bg-slate-900/60',
        columnType === 'queue' && 'border-blue-500/30 bg-blue-950/10',
        columnType === 'in_progress' && 'border-amber-500/30 bg-amber-950/10',
        columnType === 'ready' && 'border-emerald-500/30 bg-emerald-950/10'
      )}
    >
      {/* Column Header */}
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          {icon}
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          {/* Quick Filter Toggle Button */}
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white touch-manipulation"
            onClick={() => setShowSearch((prev) => !prev)}
            aria-label={t('Search')}
          >
            <Search className="size-5" />
          </button>
          {/* Total Counter Badge */}
          <Badge className={cn('border-0 px-3 py-1 text-base font-black rounded-xl', badgeColor)}>
            {orders.length}
          </Badge>
        </div>
      </div>

      {/* Touch Filter Bar */}
      {showSearch && (
        <div className="mb-3">
          <Input
            type="text"
            placeholder={t('OrderNumberSearch')}
            value={filterText}
            onChange={(e) => onFilterChange(e.target.value)}
            className="min-h-11 border-slate-700 bg-slate-950 text-white placeholder:text-slate-400 font-semibold"
          />
        </div>
      )}

      {/* Cards List container with smooth vertical scrolling */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1 max-h-[calc(100vh-250px)]">
        {filteredOrders.map((order) => (
          <KdsOrderCard
            key={order.id}
            order={order}
            lines={order.lines}
            column={columnType}
            productNames={productNames}
            componentsMap={componentsMap}
            organizationUnitId={organizationUnitId}
            isSubmitting={isSubmitting}
            onAction={onAction}
          />
        ))}

        {filteredOrders.length === 0 && (
          <div className="flex min-h-[350px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/40 p-6 text-center text-slate-400">
            <ChefHat className="mb-3 size-14 text-slate-600" aria-hidden="true" />
            <p className="text-lg font-bold text-slate-300">{emptyMessage}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Skeleton UI Loader for 3 columns */
function KdsSkeletonLoader() {
  return (
    <div className="grid flex-1 grid-cols-1 gap-4 xl:grid-cols-3">
      {[1, 2, 3].map((col) => (
        <div key={col} className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4 space-y-4 animate-pulse">
          <div className="h-10 rounded-xl bg-slate-800 w-3/4" />
          <div className="h-56 rounded-2xl bg-slate-800/80" />
          <div className="h-56 rounded-2xl bg-slate-800/80" />
        </div>
      ))}
    </div>
  );
}
