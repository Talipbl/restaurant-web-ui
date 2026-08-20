import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, ChefHat, Clock3, Layers, RefreshCw, UtensilsCrossed, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { orderService, OrderLineStatus, OrderStatus, type OrderDto, type OrderLineDto, type ServiceType } from '../../api/services/order/orderService';
import { productService, type ProductLookupDto } from '../../api/services/product/productService';
import { productVariantService, type ProductComponentDto } from '../../api/services/product/productVariantService';
import { ProductStockMode } from '../../api/models/commerce';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { ErrorState } from '../../components/common/ErrorState';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { useRestaurant } from '../../context/RestaurantContext';
import { cn } from '../../lib/utils';

type KdsColumn = 'kitchen' | 'ready';

interface KdsOrder extends OrderDto {
  lines: OrderLineDto[];
}

const POLLING_INTERVAL_MS = 10_000;

function getElapsedMinutes(startedAt: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60_000));
}

function getServiceLabel(serviceType: ServiceType, tableNumber: string | undefined, t: (key: string) => string): string {
  if (tableNumber) {
    return `${t('KdsTable')} ${tableNumber}`;
  }

  return serviceType === 2 ? t('KdsTakeout') : serviceType === 3 ? t('KdsDelivery') : t('KdsDineIn');
}

function playNewOrderTone(): void {
  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return;

  const audioContext = new AudioContextConstructor();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.08, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.25);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.25);
  oscillator.addEventListener('ended', () => void audioContext.close());
}

export default function KitchenDisplayView() {
  const { t } = useTranslation();
  const { currentOu, currentOuId, isBranchSelected } = useRestaurant();
  const queryClient = useQueryClient();
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<Date | null>(null);
  const knownKitchenLineIds = useRef<Set<number> | null>(null);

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
      (lookupRes || []).forEach((product) => {
        if (product && product.id) {
          map.set(product.id, product);
        }
      });
      (availableRes.items || []).forEach((product) => {
        if (product && product.id) {
          map.set(product.id, product);
        }
      });

      return Array.from(map.values());
    },
    enabled: isBranchSelected,
    staleTime: 60_000,
  });

  const productNames = useMemo(
    () => new Map(productsQuery.data?.map((product) => [product.id, product.name]) ?? []),
    [productsQuery.data]
  );

  const productLookupMap = useMemo(
    () => new Map(productsQuery.data?.map((product) => [product.id, product]) ?? []),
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

  const componentsQuery = useQuery({
    queryKey: ['kds', 'components', compositeVariantIds.join(',')],
    queryFn: async (): Promise<Record<string, ProductComponentDto[]>> => {
      if (compositeVariantIds.length === 0) return {};
      const results = await Promise.all(
        compositeVariantIds.map(async (varId) => {
          const comps = await productVariantService.getComponents(varId).catch(() => []);
          return [varId, comps] as const;
        })
      );
      return Object.fromEntries(results);
    },
    enabled: isBranchSelected && compositeVariantIds.length > 0,
    staleTime: 60_000,
  });

  const componentsMap = componentsQuery.data ?? {};

  const kitchenOrders = useMemo(
    () => (ordersQuery.data ?? [])
      .map((order) => ({
        ...order,
        lines: order.lines.filter((line) => line.status === OrderLineStatus.InKitchen),
      }))
      .filter((order) => order.lines.length > 0)
      .sort((left, right) => {
        const leftFiredAt = Math.min(...left.lines.map((line) => new Date(line.firedAt ?? left.creationTime).getTime()));
        const rightFiredAt = Math.min(...right.lines.map((line) => new Date(line.firedAt ?? right.creationTime).getTime()));
        return leftFiredAt - rightFiredAt;
      }),
    [ordersQuery.data]
  );

  const readyOrders = useMemo(
    () => (ordersQuery.data ?? [])
      .map((order) => ({
        ...order,
        lines: order.lines.filter((line) => line.status === OrderLineStatus.Ready),
      }))
      .filter((order) => order.lines.length > 0)
      .sort((left, right) => {
        const leftReadyAt = Math.min(...left.lines.map((line) => new Date(line.firedAt ?? left.creationTime).getTime()));
        const rightReadyAt = Math.min(...right.lines.map((line) => new Date(line.firedAt ?? right.creationTime).getTime()));
        return leftReadyAt - rightReadyAt;
      }),
    [ordersQuery.data]
  );

  useEffect(() => {
    const incomingIds = new Set(kitchenOrders.flatMap((order) => order.lines.map((line) => line.id)));
    if (soundEnabled && knownKitchenLineIds.current && [...incomingIds].some((id) => !knownKitchenLineIds.current?.has(id))) {
      playNewOrderTone();
    }
    knownKitchenLineIds.current = incomingIds;
  }, [kitchenOrders, soundEnabled]);

  const markReadyMutation = useMutation({
    mutationFn: ({ orderId, lineIds }: { orderId: string; lineIds: number[] }) => orderService.markLinesReady(orderId, { lineIds }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kds', 'orders', currentOuId] }),
  });

  const retry = (): void => {
    void Promise.all([ordersQuery.refetch(), productsQuery.refetch()]);
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={t('KitchenDisplay')} />;
  }

  if (ordersQuery.isError || productsQuery.isError) {
    return <ErrorState title={t('KdsQueueUnavailable')} message={t('KdsQueueUnavailableDescription')} onRetry={retry} />;
  }

  const isLoading = ordersQuery.isLoading || productsQuery.isLoading;
  const refreshedLabel = lastRefreshAt
    ? t('KdsUpdatedAt', { time: lastRefreshAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
    : t('Loading');

  return (
    <section className="min-h-full -m-5 bg-slate-950 p-4 text-slate-50 sm:-m-6 sm:p-6">
      <header className="mb-5 flex flex-col gap-4 border-b border-slate-700 pb-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
            <ChefHat className="size-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight">{t('KitchenDisplay')}</h1>
            <p className="mt-1 text-sm font-medium text-slate-300">{currentOu?.displayName ?? t('KdsBranchUnavailable')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <span className="rounded-lg bg-slate-800 px-3 py-2 text-slate-200">{refreshedLabel}</span>
          <span className="rounded-lg bg-slate-800 px-3 py-2 tabular-nums text-slate-50" aria-live="polite">
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-slate-600 bg-slate-800 text-slate-50 hover:bg-slate-700 hover:text-white"
            onClick={() => setSoundEnabled((enabled) => !enabled)}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
            {soundEnabled ? t('KdsSoundOn') : t('KdsSoundOff')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-slate-600 bg-slate-800 text-slate-50 hover:bg-slate-700 hover:text-white"
            onClick={() => void ordersQuery.refetch()}
            disabled={ordersQuery.isFetching}
          >
            <RefreshCw className={cn('size-5', ordersQuery.isFetching && 'animate-spin')} aria-hidden="true" />
            {t('Refresh')}
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div className="flex min-h-80 items-center justify-center text-lg font-bold text-slate-300">{t('Loading')}</div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          <KdsColumnView
            column="kitchen"
            orders={kitchenOrders}
            productNames={productNames}
            componentsMap={componentsMap}
            isSubmitting={markReadyMutation.isPending}
            onMarkReady={(orderId, lineIds) => markReadyMutation.mutate({ orderId, lineIds })}
          />
          <KdsColumnView
            column="ready"
            orders={readyOrders}
            productNames={productNames}
            componentsMap={componentsMap}
            isSubmitting={false}
            onMarkReady={() => undefined}
          />
        </div>
      )}
    </section>
  );
}

interface KdsColumnViewProps {
  column: KdsColumn;
  orders: KdsOrder[];
  productNames: Map<string, string>;
  componentsMap: Record<string, ProductComponentDto[]>;
  isSubmitting: boolean;
  onMarkReady: (orderId: string, lineIds: number[]) => void;
}

function KdsColumnView({ column, orders, productNames, componentsMap, isSubmitting, onMarkReady }: KdsColumnViewProps) {
  const { t } = useTranslation();
  const isKitchen = column === 'kitchen';

  return (
    <div className={cn('rounded-2xl border p-4', isKitchen ? 'border-amber-500/40 bg-amber-950/20' : 'border-emerald-500/40 bg-emerald-950/20')}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-black">
          {isKitchen ? <UtensilsCrossed className="text-amber-300" /> : <BellRing className="text-emerald-300" />}
          {isKitchen ? t('KdsInKitchen') : t('KdsReady')}
        </h2>
        <Badge className={cn('border-0 px-3 py-1 text-sm', isKitchen ? 'bg-amber-400 text-slate-950' : 'bg-emerald-400 text-slate-950')}>
          {orders.length}
        </Badge>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {orders.map((order) => (
          <KdsOrderCard
            key={order.id}
            order={order}
            productNames={productNames}
            componentsMap={componentsMap}
            isKitchen={isKitchen}
            isSubmitting={isSubmitting}
            onMarkReady={onMarkReady}
          />
        ))}
      </div>
      {orders.length === 0 && (
        <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-600 px-6 text-center text-slate-300">
          <ChefHat className="mb-3 size-10 text-slate-500" aria-hidden="true" />
          <p className="font-bold">{isKitchen ? t('KdsNoKitchenOrders') : t('KdsNoReadyOrders')}</p>
        </div>
      )}
    </div>
  );
}

interface KdsOrderCardProps {
  order: KdsOrder;
  productNames: Map<string, string>;
  componentsMap: Record<string, ProductComponentDto[]>;
  isKitchen: boolean;
  isSubmitting: boolean;
  onMarkReady: (orderId: string, lineIds: number[]) => void;
}

function KdsOrderCard({ order, productNames, componentsMap, isKitchen, isSubmitting, onMarkReady }: KdsOrderCardProps) {
  const { t } = useTranslation();
  const [expandedModifierLines, setExpandedModifierLines] = useState<Set<number>>(() => new Set());
  const startedAt = order.lines.reduce(
    (earliest, line) => {
      const candidate = line.firedAt ?? order.creationTime;
      return new Date(candidate) < new Date(earliest) ? candidate : earliest;
    },
    order.creationTime
  );
  const age = getElapsedMinutes(startedAt);
  const isAging = age >= 15;

  return (
    <Card className={cn('border-2 bg-slate-900 text-slate-50 shadow-none', isAging ? 'border-rose-500' : isKitchen ? 'border-amber-500/70' : 'border-emerald-500/70')}>
      <CardHeader className="flex-row items-start justify-between gap-3 p-4 pb-3">
        <div>
          <CardTitle className="text-xl font-black text-white">#{order.orderNumber}</CardTitle>
          <p className="mt-1 text-sm font-bold text-slate-300">{getServiceLabel(order.serviceType, order.tableNumber, t)}</p>
        </div>
        <div className={cn('flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-black tabular-nums', isAging ? 'bg-rose-500 text-white' : 'bg-slate-700 text-slate-100')}>
          <Clock3 className="size-4" aria-hidden="true" />
          {t('KdsMinutes', { count: age })}
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <ul className="space-y-2 border-y border-slate-700 py-3">
          {order.lines.map((line) => {
            const modifiers = line.selectedModifiers ?? [];
            const isExpanded = expandedModifierLines.has(line.id);
            const visibleModifiers = isExpanded ? modifiers : modifiers.slice(0, 3);
            const hasHiddenModifiers = modifiers.length > visibleModifiers.length;
            const components = componentsMap[line.productVariantId] ?? [];

            return (
              <li key={line.id} className="rounded-lg bg-slate-800/60 p-3">
                <div className="flex items-center justify-between gap-3 text-base font-bold">
                  <span>{productNames.get(line.productVariantId) || line.productVariantName || line.productName || line.name || t('KdsUnknownProduct')}</span>
                  <span className="shrink-0 rounded-md bg-slate-700 px-2 py-1 text-sm tabular-nums">×{line.quantity}</span>
                </div>
                {components.length > 0 && (
                  <div className="mt-2.5 rounded-lg border border-slate-700/70 bg-slate-900/80 p-2.5 text-xs">
                    <div className="mb-1.5 flex items-center gap-1.5 font-bold uppercase tracking-wider text-violet-400">
                      <Layers className="size-3.5" aria-hidden="true" />
                      <span>{t('KdsMenuContent', 'Menü İçeriği')}</span>
                    </div>
                    <div className="space-y-1 pl-1">
                      {components.map((comp) => (
                        <div
                          key={comp.id || comp.componentProductVariantId}
                          className="flex items-center justify-between font-semibold text-slate-200"
                        >
                          <span>• {comp.componentProductVariantName || productNames.get(comp.componentProductVariantId) || t('KdsComponentItem', 'Bileşen')}</span>
                          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-mono text-slate-300">
                            ×{comp.quantity * line.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {modifiers.length > 0 && (
                  <div className="mt-2 border-l-2 border-amber-400 pl-3 text-sm font-semibold leading-6 text-amber-100">
                    {visibleModifiers.map((modifier) => (
                      <div key={`${modifier.modifierGroupId}-${modifier.modifierOptionId}`}>• {modifier.name}</div>
                    ))}
                    {(hasHiddenModifiers || isExpanded) && (
                      <button
                        type="button"
                        className="mt-1 min-h-10 rounded-md bg-slate-700 px-3 text-sm font-black text-white hover:bg-slate-600"
                        onClick={() => setExpandedModifierLines((current) => {
                          const next = new Set(current);
                          if (next.has(line.id)) next.delete(line.id);
                          else next.add(line.id);
                          return next;
                        })}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? t('KdsHideModifiers', 'Talimatları gizle') : t('KdsShowMoreModifiers', { count: modifiers.length - visibleModifiers.length })}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {isKitchen && (
          <Button
            type="button"
            size="lg"
            className="mt-4 min-h-14 w-full bg-emerald-500 text-lg text-slate-950 hover:bg-emerald-400"
            disabled={isSubmitting}
            onClick={() => onMarkReady(order.id, order.lines.map((line) => line.id))}
          >
            {t('KdsMarkReady')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
