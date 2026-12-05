import React from 'react';
import { XCircle, Percent } from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';

export type PosActionRailVariant = 'rail' | 'grid';

export const PERMISSION_APPLY_DISCOUNT = 'Order.Orders.ApplyDiscount';
export const PERMISSION_CANCEL_ORDER = 'Order.Orders.Cancel';

export interface PosActionRailProps {
  variant?: PosActionRailVariant;
  /** Kaydedilmiş (taslak olmayan) bir sipariş seçiliyse true; işlemler yalnız backend'deki siparişe uygulanır. */
  hasPersistedOrder: boolean;
  onDiscountClick: () => void;
  onCancelOrderClick: () => void;
  className?: string;
}

interface ActionDefinition {
  id: string;
  labelKey: string;
  defaultLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  permission: string;
  isDanger?: boolean;
  onClick: () => void;
}

/**
 * Sipariş düzeyindeki POS işlemleri. Satır düzeyindeki işlemler (ikram, zayi, iptal) adisyon
 * satırlarındaki düğmelerle yapılır; burada yalnız backend'de karşılığı olan sipariş işlemleri bulunur.
 */
export const PosActionRail: React.FC<PosActionRailProps> = ({
  variant = 'rail',
  hasPersistedOrder,
  onDiscountClick,
  onCancelOrderClick,
  className = '',
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const allActions: ActionDefinition[] = [
    {
      id: 'discount',
      labelKey: 'Discount',
      defaultLabel: 'İskonto',
      icon: Percent,
      permission: PERMISSION_APPLY_DISCOUNT,
      onClick: onDiscountClick,
    },
    {
      id: 'cancel',
      labelKey: 'CancelOrder',
      defaultLabel: 'Siparişi İptal Et',
      icon: XCircle,
      permission: PERMISSION_CANCEL_ORDER,
      isDanger: true,
      onClick: onCancelOrderClick,
    },
  ];

  // Yetkisi olmayan aksiyon görünmez; taslak siparişte görünür ama pasiftir.
  const visibleActions = allActions.filter((action) => isGranted(action.permission));

  if (visibleActions.length === 0) {
    return null;
  }

  const isRail = variant === 'rail';

  return (
    <div
      className={
        isRail
          ? `pos-action-rail-vertical flex flex-col gap-2 w-[92px] min-w-[92px] p-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-y-auto ${className}`
          : `pos-action-grid-tablet grid grid-cols-4 gap-1.5 py-1.5 ${className}`
      }
      role="group"
      aria-label={l('PosActions', 'POS Aksiyonları')}
      data-testid={isRail ? 'pos-action-rail' : 'pos-action-grid'}
    >
      {visibleActions.map((action) => {
        const Icon = action.icon;
        const tone = action.isDanger
          ? 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50'
          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700';
        return (
          <button
            key={action.id}
            type="button"
            onClick={action.onClick}
            disabled={!hasPersistedOrder}
            data-testid={isRail ? `pos-action-btn-${action.id}` : `pos-action-grid-btn-${action.id}`}
            className={`pos-action-btn-item flex flex-col items-center justify-center gap-1 rounded-xl border px-1 font-extrabold text-center leading-tight select-none active:scale-95 transition-colors disabled:border-slate-200 dark:disabled:border-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed ${
              isRail ? 'min-h-[72px] text-[0.68rem]' : 'min-h-[56px] text-[0.65rem]'
            } ${tone}`}
          >
            <Icon size={isRail ? 22 : 18} />
            <span>{l(action.labelKey, action.defaultLabel)}</span>
          </button>
        );
      })}
    </div>
  );
};

export default PosActionRail;
