import React from 'react';
import {
  Plus,
  Flame,
  CreditCard,
  Gift,
  AlertOctagon,
  XCircle,
  Percent,
  UserCheck,
  Scissors,
  ArrowRightLeft,
  RotateCcw,
  Printer,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';

export type PosActionRailVariant = 'rail' | 'grid';

export interface PosActionRailProps {
  variant?: PosActionRailVariant;
  onNewDraftOrder?: () => void;
  onCompClick?: () => void;
  onWasteClick?: () => void;
  onCancelOrderClick?: () => void;
  onDiscountClick?: () => void;
  onTransferOwnershipClick?: () => void;
  onSplitOrderClick?: () => void;
  onMoveTableClick?: () => void;
  onRefundClick?: () => void;
  onPrintClick?: () => void;
  className?: string;
}

export interface ActionDefinition {
  id: string;
  labelKey: string;
  defaultLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string; color?: string }>;
  permission: string;
  fallbackPermission?: string;
  isDanger?: boolean;
  onClick?: () => void;
}

export const PosActionRail: React.FC<PosActionRailProps> = ({
  variant = 'rail',
  onNewDraftOrder,
  onCompClick,
  onWasteClick,
  onCancelOrderClick,
  onDiscountClick,
  onTransferOwnershipClick,
  onSplitOrderClick,
  onMoveTableClick,
  onRefundClick,
  onPrintClick,
  className = '',
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const allActions: ActionDefinition[] = [
    {
      id: 'new-order',
      labelKey: 'NewOrderTicket',
      defaultLabel: 'Yeni',
      icon: Plus,
      permission: 'Order.Orders.Create',
      onClick: onNewDraftOrder,
    },
    {
      id: 'discount',
      labelKey: 'Discount',
      defaultLabel: 'İskonto',
      icon: Percent,
      permission: 'Order.Orders.ApplyDiscount',
      onClick: onDiscountClick,
    },
    {
      id: 'comp',
      labelKey: 'Comp',
      defaultLabel: 'İkram',
      icon: Gift,
      permission: 'Order.Orders.Comp',
      onClick: onCompClick,
    },
    {
      id: 'waste',
      labelKey: 'Waste',
      defaultLabel: 'Zayi',
      icon: AlertOctagon,
      permission: 'Order.Orders.Waste',
      onClick: onWasteClick,
    },
    {
      id: 'transfer-waiter',
      labelKey: 'TransferOwnership',
      defaultLabel: 'Devret',
      icon: UserCheck,
      permission: 'Order.Orders.TransferOwnership',
      onClick: onTransferOwnershipClick,
    },
    {
      id: 'split',
      labelKey: 'SplitOrder',
      defaultLabel: 'Böl',
      icon: Scissors,
      permission: 'Order.Orders.Split',
      fallbackPermission: 'Order.Orders.View',
      onClick: onSplitOrderClick,
    },
    {
      id: 'move',
      labelKey: 'MoveTable',
      defaultLabel: 'Taşı',
      icon: ArrowRightLeft,
      permission: 'Order.Orders.Transfer',
      fallbackPermission: 'Order.Orders.View',
      onClick: onMoveTableClick,
    },
    {
      id: 'refund',
      labelKey: 'RefundOrder',
      defaultLabel: 'İade',
      icon: RotateCcw,
      permission: 'Order.Orders.Refund',
      fallbackPermission: 'Order.Orders.View',
      onClick: onRefundClick,
    },
    {
      id: 'print',
      labelKey: 'PrintOrder',
      defaultLabel: 'Yazdır',
      icon: Printer,
      permission: 'Order.Orders.Print',
      fallbackPermission: 'Order.Orders.View',
      onClick: onPrintClick,
    },
    {
      id: 'cancel',
      labelKey: 'Cancel',
      defaultLabel: 'İptal',
      icon: XCircle,
      permission: 'Order.Orders.Cancel',
      fallbackPermission: 'Order.Orders.Void',
      isDanger: true,
      onClick: onCancelOrderClick,
    },
  ];

  // Kural: Yetkisi olmayan aksiyon GÖRÜNMEZ, pasif gösterilmez
  const visibleActions = allActions.filter((action) => {
    if (isGranted(action.permission)) return true;
    if (action.fallbackPermission && isGranted(action.fallbackPermission)) {
      // Eğer özel bir izin tanımlı değilse fallback (Order.Orders.View) geçerlidir
      return true;
    }
    return false;
  });

  if (visibleActions.length === 0) {
    return null;
  }

  if (variant === 'rail') {
    // Terminal (≥1024px): 92px genişlikte dikey ray, her buton 72px yükseklik
    return (
      <aside
        className={`pos-action-rail-vertical ${className}`}
        aria-label={l('PosActions', 'POS Aksiyonları')}
        data-testid="pos-action-rail"
        style={{
          width: '92px',
          minWidth: '92px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '8px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          overflowY: 'auto',
        }}
      >
        {visibleActions.map((action) => {
          const Icon = action.icon;
          const isDanger = action.isDanger;
          return (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              data-testid={`pos-action-btn-${action.id}`}
              style={{
                height: '72px',
                minHeight: '72px',
                width: '100%',
                borderRadius: '12px',
                border: isDanger ? '1px solid #fecdd3' : '1px solid #f1f5f9',
                backgroundColor: isDanger ? '#fff1f2' : '#f8fafc',
                color: isDanger ? '#e11d48' : '#334155',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                cursor: 'pointer',
                userSelect: 'none',
                padding: '4px',
                transition: 'all 0.15s ease',
              }}
              className="pos-action-btn-item"
            >
              <Icon size={22} color={isDanger ? '#e11d48' : 'currentColor'} />
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  lineHeight: '1.1',
                  color: isDanger ? '#e11d48' : 'inherit',
                }}
              >
                {l(action.labelKey, action.defaultLabel)}
              </span>
            </button>
          );
        })}
      </aside>
    );
  }

  // Tablet ve Mobil: 4 sütunlu ızgara, 56px butonlar
  return (
    <div
      className={`pos-action-grid-tablet ${className}`}
      aria-label={l('PosActions', 'POS Aksiyonları')}
      data-testid="pos-action-grid"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '6px',
        padding: '6px 0',
      }}
    >
      {visibleActions.map((action) => {
        const Icon = action.icon;
        const isDanger = action.isDanger;
        return (
          <button
            key={action.id}
            type="button"
            onClick={action.onClick}
            data-testid={`pos-action-grid-btn-${action.id}`}
            style={{
              height: '56px',
              minHeight: '56px',
              borderRadius: '10px',
              border: isDanger ? '1px solid #fecdd3' : '1px solid #e2e8f0',
              backgroundColor: isDanger ? '#fff1f2' : '#f8fafc',
              color: isDanger ? '#e11d48' : '#334155',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              cursor: 'pointer',
              userSelect: 'none',
              padding: '2px 4px',
              transition: 'all 0.15s ease',
            }}
          >
            <Icon size={18} color={isDanger ? '#e11d48' : 'currentColor'} />
            <span
              style={{
                fontSize: '0.65rem',
                fontWeight: 800,
                textAlign: 'center',
                lineHeight: '1.1',
                color: isDanger ? '#e11d48' : 'inherit',
              }}
            >
              {l(action.labelKey, action.defaultLabel)}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default PosActionRail;
