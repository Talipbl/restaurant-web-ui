import { useEffect, useState } from 'react';
import { Clock, BookOpen, Flame, CheckCircle, PackageCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OrderDto, OrderLineDto, ServiceType } from '../../api/services/order/orderService';
import type { ProductComponentDto } from '../../api/services/product/productVariantService';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { cn } from '../../lib/utils';
import { KdsRecipeDetailsModal } from './KdsRecipeDetailsModal';

export type KdsColumnType = 'queue' | 'in_progress' | 'ready';

interface KdsOrderCardProps {
  order: OrderDto;
  lines: OrderLineDto[];
  column: KdsColumnType;
  productNames: Map<string, string>;
  componentsMap: Record<string, ProductComponentDto[]>;
  organizationUnitId?: string;
  isSubmitting: boolean;
  onAction: (orderId: string, lineIds: number[], actionType: 'start' | 'ready' | 'deliver') => void;
}

function getServiceLabel(serviceType: ServiceType, tableNumber: string | undefined, t: (key: string) => string): string {
  if (tableNumber) {
    return `${t('KdsTable')} ${tableNumber}`;
  }
  return serviceType === 2 ? t('KdsTakeout') : serviceType === 3 ? t('KdsDelivery') : t('KdsDineIn');
}

/** Formats seconds into MM:SS or -MM:SS if negative */
function formatTimeSeconds(totalSeconds: number): string {
  const isNegative = totalSeconds < 0;
  const absSeconds = Math.abs(totalSeconds);
  const mins = Math.floor(absSeconds / 60);
  const secs = absSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return isNegative ? `-${formatted}` : formatted;
}

export function KdsOrderCard({
  order,
  lines,
  column,
  productNames,
  componentsMap,
  organizationUnitId,
  isSubmitting,
  onAction,
}: KdsOrderCardProps) {
  const { t } = useTranslation();
  const [selectedRecipeLineId, setSelectedRecipeLineId] = useState<number | null>(null);
  const [expandedModifierLines, setExpandedModifierLines] = useState<Set<number>>(() => new Set());
  const [now, setNow] = useState<number>(Date.now());

  // Second-level live timer tick
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // KDS sayacı yalnız satırın mutfağa gönderildiği FiredAt damgasından başlar.
  // Siparişin oluşturulma zamanı mutfak süresini temsil etmez.
  const kitchenStartTimes = lines
    .map((line) => line.firedAt ? new Date(line.firedAt).getTime() : Number.NaN)
    .filter((value) => Number.isFinite(value));
  const startedAtMs = kitchenStartTimes.length > 0 ? Math.min(...kitchenStartTimes) : null;
  const elapsedSeconds = startedAtMs === null ? 0 : Math.max(0, Math.floor((now - startedAtMs) / 1000));
  const targetMinutes = 15; // SLA Target: 15 minutes
  const remainingSeconds = startedAtMs === null ? null : targetMinutes * 60 - elapsedSeconds;

  // SLA Urgency Levels
  const isWarning = startedAtMs !== null && elapsedSeconds >= 600 && elapsedSeconds < 900; // 10-15 mins
  const isOverdue = startedAtMs !== null && elapsedSeconds >= 900; // > 15 mins

  // High priority check (e.g. VIP or delayed)
  const isHighPriority = isOverdue || order.serviceType === 3; // Delivery or overdue

  const lineIds = lines.map(item => item.id);

  return (
    <Card
      className={cn(
        'flex flex-col justify-between border-2 bg-slate-900 text-slate-50 shadow-lg transition-all duration-300 min-w-[320px]',
        isOverdue && 'border-rose-500 bg-rose-950/20 ring-2 ring-rose-500/50 animate-pulse',
        isWarning && 'border-amber-500 bg-amber-950/20',
        !isWarning && !isOverdue && column === 'queue' && 'border-blue-500/60',
        !isWarning && !isOverdue && column === 'in_progress' && 'border-amber-500/70',
        !isWarning && !isOverdue && column === 'ready' && 'border-emerald-500/70'
      )}
    >
      {/* Top Header */}
      <CardHeader className="flex-row items-start justify-between gap-2 p-3.5 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-2xl font-black text-white tracking-tight">#{order.orderNumber}</CardTitle>
            {isHighPriority && (
              <Badge className="bg-rose-500 text-white font-extrabold text-[11px] px-2 py-0.5 animate-bounce">
                {t('KdsPriorityHigh')}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs font-bold text-slate-300">
            {getServiceLabel(order.serviceType, order.tableNumber, t)}
          </p>
        </div>

        {/* Live Second Timer Badge */}
        <div
          className={cn(
            'flex flex-col items-end rounded-xl px-2.5 py-1 text-xs font-black tabular-nums border shadow-inner',
            isOverdue
              ? 'bg-rose-600 text-white border-rose-400'
              : isWarning
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : 'bg-slate-800 text-amber-400 border-slate-700'
          )}
        >
          <div className="flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" />
            <span className="text-sm font-mono tracking-wider">{startedAtMs === null ? '--:--' : formatTimeSeconds(elapsedSeconds)}</span>
          </div>
          <span className="text-[10px] opacity-90 font-medium">
            {remainingSeconds === null
              ? t('KdsKitchenTimeUnavailable', 'Gönderim saati bekleniyor')
              : remainingSeconds < 0
              ? `${t('KdsRemaining')}: ${formatTimeSeconds(remainingSeconds)}`
              : `${t('KdsRemaining')}: ${formatTimeSeconds(remainingSeconds)}`}
          </span>
        </div>
      </CardHeader>

      {/* Main Content - Line Items */}
      <CardContent className="p-3.5 space-y-3 flex-1">
        <ul className="space-y-2.5">
          {lines.map((line) => {
            const modifiers = line.selectedModifiers ?? [];
            const isModifierExpanded = expandedModifierLines.has(line.id);
            const visibleModifiers = isModifierExpanded ? modifiers : modifiers.slice(0, 3);
            const hasHiddenModifiers = modifiers.length > visibleModifiers.length;
            const components = componentsMap[line.productVariantId] ?? [];
            const productName =
              productNames.get(line.productVariantId) ||
              line.productVariantName ||
              line.productName ||
              line.name ||
              t('KdsUnknownProduct');

            return (
              <li key={line.id} className="rounded-xl border border-slate-800 bg-slate-800/70 p-3">
                {/* Product Name and Quantity */}
                <div className="flex items-center justify-between gap-2 text-base font-extrabold text-white">
                  <span>{productName}</span>
                  <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 font-mono text-sm text-slate-950 shadow">
                    ×{line.quantity}
                  </span>
                </div>

                {/* Modifiers / Special Instructions */}
                {modifiers.length > 0 && (
                  <div className="mt-2 border-l-2 border-amber-400 pl-2.5 text-xs font-semibold leading-5 text-amber-200">
                    {visibleModifiers.map((modifier) => (
                      <div key={`${modifier.modifierGroupId}-${modifier.modifierOptionId}`}>• {modifier.name}</div>
                    ))}
                    {(hasHiddenModifiers || isModifierExpanded) && (
                      <button
                        type="button"
                        className="mt-1 min-h-10 rounded-lg bg-slate-700 px-2.5 text-xs font-bold text-white hover:bg-slate-600 touch-manipulation"
                        onClick={() =>
                          setExpandedModifierLines((current) => {
                            const next = new Set(current);
                            if (next.has(line.id)) next.delete(line.id);
                            else next.add(line.id);
                            return next;
                          })
                        }
                      >
                        {isModifierExpanded
                          ? t('KdsHideModifiers', 'Talimatları gizle')
                          : t('KdsShowMoreModifiers', { count: modifiers.length - visibleModifiers.length })}
                      </button>
                    )}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 min-h-11 w-full border-slate-600 bg-slate-900 text-slate-100 hover:bg-slate-700 hover:text-white"
                  onClick={() => setSelectedRecipeLineId(line.id)}
                >
                  <BookOpen className="size-4 mr-2 text-amber-400" />
                  {t('KdsRecipeDetails')}
                </Button>
              </li>
            );
          })}
        </ul>
      </CardContent>

      {lines.map((line) => {
        const productName =
          productNames.get(line.productVariantId) ||
          line.productVariantName ||
          line.productName ||
          line.name ||
          t('KdsUnknownProduct');
        return (
          <KdsRecipeDetailsModal
            key={line.id}
            open={selectedRecipeLineId === line.id}
            onOpenChange={(open) => !open && setSelectedRecipeLineId(null)}
            productVariantId={line.productVariantId}
            productName={productName}
            lineQuantity={line.quantity}
            organizationUnitId={organizationUnitId}
            components={componentsMap[line.productVariantId] ?? []}
          />
        );
      })}

      {/* Bottom Action Button - Min 48px Touch Height */}
      <div className="p-3 pt-0">
        {column === 'queue' && (
          <Button
            type="button"
            className="min-h-14 w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-lg rounded-xl shadow-lg touch-manipulation active:scale-[0.98] transition-transform"
            disabled={isSubmitting}
            onClick={() => onAction(order.id, lineIds, 'start')}
          >
            <Flame className="size-6 mr-2" />
            {t('KdsStartCooking')}
          </Button>
        )}

        {column === 'in_progress' && (
          <Button
            type="button"
            className="min-h-14 w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-lg rounded-xl shadow-lg touch-manipulation active:scale-[0.98] transition-transform"
            disabled={isSubmitting}
            onClick={() => onAction(order.id, lineIds, 'ready')}
          >
            <CheckCircle className="size-6 mr-2" />
            {t('KdsMarkReady')}
          </Button>
        )}

        {column === 'ready' && (
          <Button
            type="button"
            className="min-h-14 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-lg rounded-xl shadow-lg touch-manipulation active:scale-[0.98] transition-transform"
            disabled={isSubmitting}
            onClick={() => onAction(order.id, lineIds, 'deliver')}
          >
            <PackageCheck className="size-6 mr-2" />
            {t('KdsMarkDelivered')}
          </Button>
        )}
      </div>
    </Card>
  );
}
