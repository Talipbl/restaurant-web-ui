import React from 'react';
import { Plus } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { ServiceType } from '../../../api/services';
import type { ActiveOrder } from '../types';

export interface PosOpenOrdersProps {
  activeOrders: ActiveOrder[];
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onNewDraftOrder: () => void;
}

export const PosOpenOrders: React.FC<PosOpenOrdersProps> = ({
  activeOrders,
  selectedOrderId,
  onSelectOrder,
  onNewDraftOrder,
}) => {
  const { l } = useLocalization();

  return (
    <div
      data-testid="open-orders-ribbon"
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        padding: '0.6rem 1rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        overflowX: 'auto',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        flexShrink: 0,
      }}
    >
      {/* + Yeni Sipariş Butonu */}
      <button
        type="button"
        onClick={onNewDraftOrder}
        data-testid="new-order-draft-btn"
        style={{
          minHeight: '40px',
          padding: '0 1rem',
          borderRadius: '10px',
          border: 'none',
          backgroundColor: '#059669',
          color: '#ffffff',
          fontWeight: 800,
          fontSize: '0.82rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          cursor: 'pointer',
          flexShrink: 0,
          boxShadow: '0 2px 6px rgba(5, 150, 105, 0.2)',
        }}
      >
        <Plus size={16} />
        <span>{l('NewOrderDraft', '+ Yeni Sipariş')}</span>
      </button>

      <div style={{ width: '1px', height: '24px', backgroundColor: '#cbd5e1', margin: '0 0.25rem', flexShrink: 0 }} />

      {/* Açık Sipariş Kartları */}
      {activeOrders.map((ord) => {
        const isSelected = ord.id === selectedOrderId;
        return (
          <button
            key={ord.id}
            type="button"
            onClick={() => onSelectOrder(ord.id)}
            data-testid={`ribbon-order-${ord.id}`}
            style={{
              minHeight: '40px',
              padding: '0.4rem 0.85rem',
              borderRadius: '10px',
              border: isSelected ? '2px solid #059669' : '1px solid #e2e8f0',
              backgroundColor: isSelected ? '#ecfdf5' : '#f8fafc',
              color: isSelected ? '#047857' : '#334155',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              cursor: 'pointer',
              flexShrink: 0,
              transition: 'all 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>{ord.orderNumber}</span>
              <span style={{ fontSize: '0.68rem', color: isSelected ? '#059669' : '#64748b' }}>
                {ord.serviceType === ServiceType.Table
                  ? ord.tableNumber
                    ? `Masa ${ord.tableNumber}`
                    : 'Masa ?'
                  : ord.serviceType === ServiceType.Takeout
                  ? 'Gel-Al'
                  : 'Paket'}
              </span>
            </div>

            <span
              style={{
                fontSize: '0.85rem',
                fontWeight: 800,
                color: isSelected ? '#047857' : '#0f172a',
                paddingLeft: '0.4rem',
                borderLeft: '1px solid #cbd5e1',
              }}
            >
              {ord.totalAmount.toFixed(2)} ₺
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default PosOpenOrders;
