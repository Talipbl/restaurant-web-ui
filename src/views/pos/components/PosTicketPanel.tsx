import React from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  CreditCard,
  Loader2,
  Check,
  Trash2,
  UtensilsCrossed,
  Bike,
  Flame,
  Gift,
  AlertOctagon,
} from 'lucide-react';
import { Select } from '../../../components/common/Select';
import { useLocalization } from '../../../context/AbpContext';
import {
  OrderLineStatus,
  ServiceType,
  SalesChannel,
  type TableDto,
} from '../../../api/services';
import {
  type ActiveOrder,
  type OrderItem,
  canBeDeliveredWithoutKitchen,
} from '../types';

export interface PosTicketPanelProps {
  currentOrder?: ActiveOrder;
  selectedServiceType: ServiceType;
  selectedTableId: string;
  selectedSalesChannel: SalesChannel;
  tables: TableDto[];
  hasNewLinesToFire: boolean;
  isProcessingAction: boolean;
  onRequestServiceTypeChange: (type: ServiceType) => void;
  onRequestTableChange: (tableId: string) => void;
  onSalesChannelChange: (channel: SalesChannel) => void;
  onQuantityChange: (item: OrderItem, newQty: number) => void;
  onRemoveOrVoidLine: (item: OrderItem) => void;
  onMarkLineDelivered: (item: OrderItem) => void;
  onDirectDeliveryClick: (item: OrderItem) => void;
  onCompClick: (item: OrderItem) => void;
  onWasteClick: (item: OrderItem) => void;
  onCreateOrderFromDraft: () => void;
  onFireToKitchen: () => void;
  onOpenPaymentDrawer: () => void;
}

export const PosTicketPanel: React.FC<PosTicketPanelProps> = ({
  currentOrder,
  selectedServiceType,
  selectedTableId,
  selectedSalesChannel,
  tables,
  hasNewLinesToFire,
  isProcessingAction,
  onRequestServiceTypeChange,
  onRequestTableChange,
  onSalesChannelChange,
  onQuantityChange,
  onRemoveOrVoidLine,
  onMarkLineDelivered,
  onDirectDeliveryClick,
  onCompClick,
  onWasteClick,
  onCreateOrderFromDraft,
  onFireToKitchen,
  onOpenPaymentDrawer,
}) => {
  const { l } = useLocalization();

  const getLineStatusBadge = (status: OrderLineStatus) => {
    switch (status) {
      case OrderLineStatus.New:
        return { label: l('LineStatusNew', 'Yeni'), bg: '#eff6ff', color: '#1d4ed8' };
      case OrderLineStatus.InKitchen:
        return { label: l('LineStatusInKitchen', 'Mutfakta'), bg: '#fff7ed', color: '#c2410c' };
      case OrderLineStatus.Ready:
        return { label: l('LineStatusReady', 'Hazır'), bg: '#f0fdf4', color: '#15803d' };
      case OrderLineStatus.Delivered:
        return { label: l('LineStatusDelivered', 'Teslim'), bg: '#f8fafc', color: '#475569' };
      case OrderLineStatus.Comp:
        return { label: l('LineStatusComp', 'İkram'), bg: '#f5f3ff', color: '#6d28d9' };
      case OrderLineStatus.Waste:
        return { label: l('LineStatusWaste', 'Zayi'), bg: '#fee2e2', color: '#991b1b' };
      case OrderLineStatus.Voided:
        return { label: l('LineStatusVoid', 'İptal'), bg: '#f1f5f9', color: '#64748b' };
      default:
        return { label: 'Yeni', bg: '#eff6ff', color: '#1d4ed8' };
    }
  };

  return (
    <div
      data-testid="expanded-cart-panel"
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      {/* Servis Türü Seçicisi */}
      <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem', marginBottom: '0.5rem' }}>
          {[
            { type: ServiceType.Table, label: l('DiningRoom', 'Salon'), icon: UtensilsCrossed },
            { type: ServiceType.Takeout, label: l('Takeout', 'Gel-Al'), icon: ShoppingBag },
            { type: ServiceType.Delivery, label: l('Delivery', 'Paket'), icon: Bike },
          ].map((item) => {
            const isSelected = selectedServiceType === item.type;
            const Icon = item.icon;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => onRequestServiceTypeChange(item.type)}
                data-testid={`service-type-btn-${item.type}`}
                style={{
                  minHeight: '38px',
                  borderRadius: '8px',
                  border: isSelected ? '2px solid #059669' : '1px solid #cbd5e1',
                  backgroundColor: isSelected ? '#ecfdf5' : '#ffffff',
                  color: isSelected ? '#047857' : '#475569',
                  fontWeight: isSelected ? 800 : 600,
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.3rem',
                  cursor: 'pointer',
                }}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ marginBottom: '0.5rem' }}>
          <label style={{ display: 'block', marginBottom: '0.25rem', color: '#475569', fontSize: '0.72rem', fontWeight: 800 }}>
            {l('SalesChannel', 'Satış Kanalı')}
          </label>
          <Select
            data-testid="pos-sales-channel-select"
            value={String(selectedSalesChannel)}
            disabled={!currentOrder?.isDraft}
            onChange={(val) => {
              onSalesChannelChange(Number(val) as SalesChannel);
            }}
            options={[
              { value: String(SalesChannel.InStore), label: l('SalesChannelInStore', 'Mağaza içi') },
              { value: String(SalesChannel.Phone), label: l('SalesChannelPhone', 'Telefon') },
              { value: String(SalesChannel.OnlinePlatform), label: l('SalesChannelOnline', 'Online platform') },
            ]}
          />
          {!currentOrder?.isDraft && (
            <span style={{ display: 'block', marginTop: '0.2rem', color: '#64748b', fontSize: '0.68rem' }}>
              {l('SalesChannelImmutable', 'Satış kanalı sipariş açıldıktan sonra değiştirilemez.')}
            </span>
          )}
        </div>

        {/* Masa Seçimi (Yalnız Salon servisinde) */}
        {selectedServiceType === ServiceType.Table && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
            <Select
              data-testid="pos-table-select"
              value={selectedTableId}
              onChange={(val) => onRequestTableChange(val)}
              placeholder={l('SelectTableRequired', '-- Masa Seçiniz (Zorunlu) --')}
              options={tables.map((t) => ({
                value: t.id,
                label: `${l('Table', 'Masa')} ${t.number || t.tableNumber}${t.zone ? ` (${t.zone})` : ''} ${t.isOccupied ? l('OccupiedInParentheses', '(Dolu)') : l('EmptyInParentheses', '(Boş)')}`,
              }))}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Genişletilmiş Satır Listesi */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0.75rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
        }}
      >
        {(!currentOrder || currentOrder.items.length === 0) ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: '0.85rem',
              gap: '0.5rem',
            }}
          >
            <ShoppingBag size={32} strokeWidth={1.5} />
            <span>{l('CartEmptyNotice', 'Siparişe henüz ürün eklenmedi.')}</span>
          </div>
        ) : (
          currentOrder.items.map((item, idx) => {
            const badge = getLineStatusBadge(item.status);
            const isNew = item.status === OrderLineStatus.New;
            const isReady = item.status === OrderLineStatus.Ready;
            const canCompOrWaste =
              item.status === OrderLineStatus.InKitchen ||
              item.status === OrderLineStatus.Ready ||
              item.status === OrderLineStatus.Delivered;
            const canDeliverDirectly = isNew && canBeDeliveredWithoutKitchen(item.stockMode);

            return (
              <div
                key={item.id || idx}
                data-testid={`cart-line-${item.id || idx}`}
                style={{
                  borderRadius: '10px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '0.65rem 0.8rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '0.15rem 0.45rem',
                        borderRadius: '4px',
                        backgroundColor: badge.bg,
                        color: badge.color,
                      }}
                    >
                      {badge.label}
                    </span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>{item.name}</span>
                  </div>

                  <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem' }}>
                    {(item.lineTotal || item.unitPrice * item.quantity).toFixed(2)} ₺
                  </span>
                </div>

                {(item.selectedModifiers?.length || item.modifierChargeAmount || item.campaignId || item.discountAmount || item.taxAmount != null) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', color: '#64748b', fontSize: '0.72rem' }}>
                    <span>{l('GrossAmount', 'Brüt')}: {(item.unitPrice * item.quantity).toFixed(2)} ₺</span>
                    {!!item.modifierChargeAmount && <span>{l('ModifierCharge', 'Modifier farkı')}: +{(item.modifierChargeAmount * item.quantity).toFixed(2)} ₺</span>}
                    {item.selectedModifiers?.map((modifier) => (
                      <span key={modifier.modifierOptionId} style={{ backgroundColor: '#f1f5f9', borderRadius: '4px', padding: '0.1rem 0.35rem' }}>
                        {modifier.name}{modifier.extraCharge ? ` +${modifier.extraCharge.toFixed(2)} ₺` : ''}
                      </span>
                    ))}
                    {!!item.campaignId && <span style={{ backgroundColor: '#ecfdf5', color: '#047857', borderRadius: '4px', padding: '0.1rem 0.35rem' }}>{l('CampaignApplied', 'Kampanya uygulandı')}</span>}
                    {!!item.discountAmount && <span>{l('Discount', 'İndirim')}: -{item.discountAmount.toFixed(2)} ₺</span>}
                    {item.taxAmount != null && <span>{l('Tax', 'KDV')} %{item.taxRate ?? 0}: {item.taxAmount.toFixed(2)} ₺</span>}
                  </div>
                )}

                {/* Miktar Kontrolleri ve Satır Aksiyonları */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    {isNew && (
                      <>
                        <button
                          type="button"
                          onClick={() => onQuantityChange(item, item.quantity - 1)}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Minus size={13} />
                        </button>
                        <span style={{ fontWeight: 800, minWidth: '20px', textAlign: 'center', fontSize: '0.85rem' }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onQuantityChange(item, item.quantity + 1)}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      </>
                    )}

                    {!isNew && (
                      <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700 }}>
                        {item.quantity} adet × {item.unitPrice.toFixed(2)} ₺
                      </span>
                    )}
                  </div>

                  {/* Satır Aksiyon Butonları (Teslim Et, İkram, Zayi, İptal) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    {isReady && (
                      <button
                        type="button"
                        onClick={() => onMarkLineDelivered(item)}
                        title={l('MarkDelivered', 'Teslim Et')}
                        data-testid={`mark-delivered-${item.id}`}
                        style={{
                          padding: '0.25rem 0.5rem',
                          borderRadius: '6px',
                          border: '1px solid #bbf7d0',
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Check size={12} />
                        <span>{l('Deliver', 'Teslim')}</span>
                      </button>
                    )}

                    {!currentOrder.isDraft && item.id && canCompOrWaste && (
                      <>
                        <button
                          type="button"
                          onClick={() => onCompClick(item)}
                          title={l('CompLine', 'İkram')}
                          data-testid={`comp-line-btn-${item.id}`}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#6d28d9',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Gift size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => onWasteClick(item)}
                          title={l('WasteLine', 'Zayi')}
                          data-testid={`waste-line-btn-${item.id}`}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <AlertOctagon size={13} />
                        </button>
                      </>
                    )}

                    {(currentOrder.isDraft || isNew) && (
                      <button
                        type="button"
                        onClick={() => onRemoveOrVoidLine(item)}
                        title={l('VoidLine', 'İptal')}
                        className="btn-pos-trash"
                        data-testid={`remove-line-btn-${item.id || idx}`}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}

                    {canDeliverDirectly && !currentOrder.isDraft && item.id && (
                      <button
                        type="button"
                        onClick={() => onDirectDeliveryClick(item)}
                        title={l('DeliverDirectly', 'Doğrudan Teslim Et')}
                        className="btn-pos-deliver"
                        data-testid={`deliver-directly-${item.id}`}
                        style={{
                          padding: '0.25rem 0.5rem',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.2rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Check size={12} />
                        <span>{l('DeliverDirectly', 'Doğrudan Teslim')}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Alt Finansal Özet & Aksiyon Barı */}
      <div style={{ padding: '0.85rem 1rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', color: '#64748b', marginBottom: '0.25rem' }}>
          <span>{l('Subtotal', 'Ara Toplam')}</span>
          <span>{(currentOrder?.totalAmount ? currentOrder.totalAmount * 0.909 : 0).toFixed(2)} ₺</span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '1.15rem',
            fontWeight: 800,
            lineHeight: '1.2',
            borderTop: '1px dashed #cbd5e1',
            paddingTop: '0.4rem',
            marginBottom: '0.75rem',
          }}
        >
          <span>{l('Total', 'Genel Toplam')}</span>
          <span>{(currentOrder?.totalAmount || 0).toFixed(2)} ₺</span>
        </div>

        {/* Aksiyon Butonları */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {currentOrder?.isDraft ? (
            <button
              type="button"
              onClick={onCreateOrderFromDraft}
              disabled={isProcessingAction || currentOrder.items.length === 0}
              data-testid="create-order-from-draft-btn"
              style={{
                minHeight: '44px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: currentOrder.items.length > 0 ? '#059669' : '#cbd5e1',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                cursor: currentOrder.items.length > 0 ? 'pointer' : 'not-allowed',
              }}
            >
              {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              <span>{l('CreateOrder', 'Siparişi Aç')}</span>
            </button>
          ) : (
            <>
              {hasNewLinesToFire && (
                <button
                  type="button"
                  onClick={onFireToKitchen}
                  disabled={isProcessingAction}
                  data-testid="pos-fire-kitchen-btn"
                  style={{
                    minHeight: '40px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#ea580c',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                  }}
                >
                  {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : <Flame size={16} />}
                  <span>{l('FireOnlyNewLines', 'Yeni Satırları Mutfağa Gönder')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenPaymentDrawer}
                disabled={isProcessingAction}
                data-testid="pos-open-payment-btn"
                style={{
                  minHeight: '44px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  cursor: 'pointer',
                }}
              >
                <CreditCard size={16} />
                <span>{l('TakePayment', 'Ödeme Al / Kapat')}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PosTicketPanel;
