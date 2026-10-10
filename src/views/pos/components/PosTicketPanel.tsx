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
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { TouchButton } from '../../../components/touch';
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
import PosActionRail from './PosActionRail';

export interface PosTicketPanelProps {
  currentOrder?: ActiveOrder;
  selectedServiceType: ServiceType;
  selectedTableId: string;
  selectedSalesChannel: SalesChannel;
  tables: TableDto[];
  hasNewLinesToFire: boolean;
  isProcessingAction: boolean;
  staffName?: string;
  showActionGrid?: boolean;
  showNotification?: (message: string, type?: 'success' | 'error' | 'info') => void;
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
  onNewDraftOrder?: () => void;
  onCancelOrderClick?: () => void;
  onDiscountClick?: () => void;
  onTransferOwnershipClick?: () => void;
  onSplitOrderClick?: () => void;
  onMoveTableClick?: () => void;
  onRefundClick?: () => void;
  onPrintClick?: () => void;
}

export const PosTicketPanel: React.FC<PosTicketPanelProps> = ({
  currentOrder,
  selectedServiceType,
  selectedTableId,
  selectedSalesChannel,
  tables,
  hasNewLinesToFire,
  isProcessingAction,
  staffName: customStaffName,
  showActionGrid = false,
  showNotification,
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
  onNewDraftOrder,
  onCancelOrderClick,
  onDiscountClick,
  onTransferOwnershipClick,
  onSplitOrderClick,
  onMoveTableClick,
  onRefundClick,
  onPrintClick,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canFireToKitchen = isGranted('Order.Orders.FireToKitchen');
  const canTakePayment = isGranted('Order.Orders.TakePayment');
  const canVoid = isGranted('Order.Orders.Void');
  const canAddLine = isGranted('Order.Orders.AddLine');
  const canRemoveLine = isGranted('Order.Orders.RemoveLine');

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

  const handleMinusClick = (item: OrderItem) => {
    if (item.status === OrderLineStatus.New) {
      if (!canRemoveLine) return;
      if (item.quantity > 1) {
        onQuantityChange(item, item.quantity - 1);
      } else {
        onRemoveOrVoidLine(item);
      }
    } else {
      // Gönderilmiş satırda - dokunuşu: Void izni kontrolü
      if (canVoid) {
        onRemoveOrVoidLine(item);
      } else {
        showNotification?.(
          l('VoidPermissionRequiredToDecreaseFiredLine', 'Gönderilmiş satırı azaltmak için iptal yetkisi gerekir'),
          'error'
        );
      }
    }
  };

  const handlePlusClick = (item: OrderItem) => {
    if (!canAddLine) return;
    onQuantityChange(item, item.quantity + 1);
  };

  // Garson / personel adı
  const staffName = customStaffName || l('Staff', 'Personel');

  // Masa adı / başlığı
  const selectedTableObj = tables.find((t) => t.id === selectedTableId || t.id === currentOrder?.tableId);
  const tableNameDisplay = selectedTableObj
    ? `${l('Table', 'Masa')} ${selectedTableObj.number || selectedTableObj.tableNumber}`
    : currentOrder?.tableNumber
      ? `${l('Table', 'Masa')} ${currentOrder.tableNumber}`
      : selectedServiceType === ServiceType.Table
        ? l('TableNotSelected', 'Masa Seçilmedi')
        : selectedServiceType === ServiceType.Delivery
          ? (currentOrder?.orderNumber || l('Delivery', 'Paket'))
          : (currentOrder?.orderNumber || l('Takeout', 'Gel-Al'));

  const newLinesCount = (currentOrder?.items || [])
    .filter((i) => i.status === OrderLineStatus.New)
    .reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      data-testid="expanded-cart-panel"
      className="pos-ticket-panel flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs"
    >
      {/* 1. ADİSYON BAŞLIĞI: 42px Segment Kontrolü + Masa & Garson Adı */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0">
        {/* 42px Segment Kontrolü */}
        <div className="grid grid-cols-3 gap-1.5 mb-2.5">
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
                style={{ height: '42px', minHeight: '42px' }}
                className={`rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-2 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-extrabold shadow-2xs'
                    : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                }`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Masa Adı (Kalın) ve Garson Adı */}
        <div className="flex items-center justify-between px-1 mb-2">
          <div className="flex flex-col min-w-0">
            <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {tableNameDisplay}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
              {l('Waitstaff', 'Garson')}: <strong className="text-slate-700 dark:text-slate-200">{staffName}</strong>
            </span>
          </div>
        </div>

        {/* Satış Kanalı Seçicisi */}
        <div className="mb-1">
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
            <span className="block mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {l('SalesChannelImmutable', 'Satış kanalı sipariş açıldıktan sonra değiştirilemez.')}
            </span>
          )}
        </div>

        {/* Masa Seçimi (Yalnız Salon servisinde) */}
        {selectedServiceType === ServiceType.Table && (
          <div className="mt-2">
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

      {/* 2. ADİSYON SATIRLARI (Ürün Adı + Rozet + 44px Stepper + Tutar) */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2 min-h-0">
        {!currentOrder || currentOrder.items.length === 0 ? (
          <div
            data-testid="pos-ticket-empty-notice"
            className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-sm gap-2 p-6 text-center"
          >
            <ShoppingBag size={36} strokeWidth={1.5} />
            <span>{l('EmptyCartTouchNotice', l('CartEmptyNotice', 'Adisyon boş · Ürüne dokunarak ekleyin'))}</span>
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
                className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 p-2.5 flex flex-col gap-1.5 shadow-2xs"
              >
                {/* Ürün Adı, Rozet ve Satır Tutarı */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[11px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {badge.label}
                    </span>
                    <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </span>
                  </div>

                  <span className="font-extrabold text-sm text-slate-900 dark:text-white shrink-0 font-mono">
                    {(item.lineTotal || item.unitPrice * item.quantity).toFixed(2)} ₺
                  </span>
                </div>

                {/* Modifiers / Ek Seçimler */}
                {(item.selectedModifiers?.length || item.modifierChargeAmount || item.campaignId || item.discountAmount || item.taxAmount != null) && (
                  <div className="flex flex-wrap gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{l('GrossAmount', 'Brüt')}: {(item.unitPrice * item.quantity).toFixed(2)} ₺</span>
                    {!!item.modifierChargeAmount && (
                      <span>+{l('ModifierCharge', 'Modifier')}: {(item.modifierChargeAmount * item.quantity).toFixed(2)} ₺</span>
                    )}
                    {item.selectedModifiers?.map((modifier) => (
                      <span key={modifier.modifierOptionId} className="bg-slate-200/70 dark:bg-slate-700 px-1 py-0.5 rounded-sm">
                        {modifier.name}{modifier.extraCharge ? ` +${modifier.extraCharge.toFixed(2)} ₺` : ''}
                      </span>
                    ))}
                    {!!item.campaignId && (
                      <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-1 py-0.5 rounded-sm">
                        {l('CampaignApplied', 'Kampanya uygulandı')}
                      </span>
                    )}
                    {!!item.discountAmount && <span>-{l('Discount', 'İndirim')}: {item.discountAmount.toFixed(2)} ₺</span>}
                  </div>
                )}

                {/* 44px Dokunmatik Stepper Kontrolleri ve Satır Butonları */}
                <div className="flex items-center justify-between mt-1">
                  <div className="flex items-center gap-1.5">
                    {/* 44px - Azalt / Sil Butonu */}
                    <button
                      type="button"
                      onClick={() => handleMinusClick(item)}
                      aria-label="Azalt"
                      data-testid={`cart-line-minus-${item.id || idx}`}
                      style={{ width: '44px', height: '44px', minWidth: '44px', minHeight: '44px' }}
                      className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition-transform"
                    >
                      <Minus size={18} />
                    </button>

                    {/* Adet (Kalın Monospace) */}
                    <span
                      data-testid={`cart-line-qty-${item.id || idx}`}
                      className="font-extrabold text-base min-w-[28px] text-center font-mono text-slate-900 dark:text-white"
                    >
                      {item.quantity}
                    </span>

                    {/* 44px - Artır Butonu */}
                    <button
                      type="button"
                      onClick={() => handlePlusClick(item)}
                      aria-label="Artır"
                      data-testid={`cart-line-plus-${item.id || idx}`}
                      style={{ width: '44px', height: '44px', minWidth: '44px', minHeight: '44px' }}
                      className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition-transform"
                    >
                      <Plus size={18} />
                    </button>

                    {!isNew && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold ml-1 hidden sm:inline">
                        × {item.unitPrice.toFixed(2)} ₺
                      </span>
                    )}
                  </div>

                  {/* Sağ Satır Aksiyonları (Teslim, İkram, Zayi, İptal Çöpü) */}
                  <div className="flex items-center gap-1">
                    {isReady && (
                      <button
                        type="button"
                        onClick={() => onMarkLineDelivered(item)}
                        title={l('MarkDelivered', 'Teslim Et')}
                        data-testid={`mark-delivered-${item.id}`}
                        style={{ height: '36px', minHeight: '36px' }}
                        className="px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={14} />
                        <span>{l('Deliver', 'Teslim')}</span>
                      </button>
                    )}

                    {!currentOrder.isDraft && item.id && canCompOrWaste && (
                      <>
                        {isGranted('Order.Orders.Comp') && (
                          <button
                            type="button"
                            onClick={() => onCompClick(item)}
                            title={l('CompLine', 'İkram')}
                            data-testid={`comp-line-btn-${item.id}`}
                            style={{ width: '36px', height: '36px' }}
                            className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 flex items-center justify-center cursor-pointer"
                          >
                            <Gift size={15} />
                          </button>
                        )}

                        {isGranted('Order.Orders.Waste') && (
                          <button
                            type="button"
                            onClick={() => onWasteClick(item)}
                            title={l('WasteLine', 'Zayi')}
                            data-testid={`waste-line-btn-${item.id}`}
                            style={{ width: '36px', height: '36px' }}
                            className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <AlertOctagon size={15} />
                          </button>
                        )}
                      </>
                    )}

                    {(currentOrder.isDraft || isNew) && canRemoveLine && (
                      <button
                        type="button"
                        onClick={() => onRemoveOrVoidLine(item)}
                        title={l('VoidLine', 'Sil / İptal')}
                        data-testid={`remove-line-btn-${item.id || idx}`}
                        style={{ width: '36px', height: '36px' }}
                        className="btn-pos-trash rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}

                    {canDeliverDirectly && !currentOrder.isDraft && item.id && (
                      <button
                        type="button"
                        onClick={() => onDirectDeliveryClick(item)}
                        title={l('DeliverDirectly', 'Doğrudan Teslim Et')}
                        data-testid={`deliver-directly-${item.id}`}
                        style={{ height: '36px', minHeight: '36px' }}
                        className="btn-pos-deliver px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={14} />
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

      {/* 3. AKSİYON IZGARASI (Tablet ve Telefon modunda toplamın üstünde 4 sütunlu 56px butonlar) */}
      {showActionGrid && (
        <div className="px-3 pt-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 shrink-0">
          <PosActionRail
            variant="grid"
            onNewDraftOrder={onNewDraftOrder}
            onCompClick={() => currentOrder?.items[0] && onCompClick(currentOrder.items[0])}
            onWasteClick={() => currentOrder?.items[0] && onWasteClick(currentOrder.items[0])}
            onCancelOrderClick={onCancelOrderClick}
            onDiscountClick={onDiscountClick}
            onTransferOwnershipClick={onTransferOwnershipClick}
            onSplitOrderClick={onSplitOrderClick}
            onMoveTableClick={onMoveTableClick}
            onRefundClick={onRefundClick}
            onPrintClick={onPrintClick}
          />
        </div>
      )}

      {/* 4. ALT FİNANSAL ÖZET & 64px SABİT AKSİYON BUTONLARI */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 shrink-0">
        {/* Ara Toplam */}
        <div className="flex justify-between items-center text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span>{l('Subtotal', 'Ara Toplam')}</span>
          <span className="font-mono">{(currentOrder?.totalAmount ? currentOrder.totalAmount * 0.909 : 0).toFixed(2)} ₺</span>
        </div>

        {/* 26px Sabit Genişlikli Rakamlarla Genel Toplam */}
        <div
          data-testid="pos-ticket-total"
          className="flex justify-between items-center border-t border-dashed border-slate-300 dark:border-slate-700 pt-1.5 mb-3"
        >
          <span className="font-extrabold text-sm uppercase tracking-wide text-slate-700 dark:text-slate-300">
            {l('Total', 'Genel Toplam')}
          </span>
          <span
            style={{ fontSize: '26px', fontVariantNumeric: 'tabular-nums' }}
            className="font-black font-mono text-slate-900 dark:text-white leading-none"
          >
            {(currentOrder?.totalAmount || 0).toFixed(2)} ₺
          </span>
        </div>

        {/* 64px Dokunmatik Aksiyon Butonları (Mutfağa Gönder & Ödeme Al) */}
        <div className="flex flex-col gap-2">
          {currentOrder?.isDraft ? (
            <TouchButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={onCreateOrderFromDraft}
              disabled={isProcessingAction || currentOrder.items.length === 0}
              data-testid="create-order-from-draft-btn"
              icon={isProcessingAction ? <Loader2 size={24} className="animate-spin" /> : <Check size={24} />}
            >
              {l('CreateOrder', 'Siparişi Aç')}
            </TouchButton>
          ) : (
            <>
              {/* Mutfağa Gönder: İkincil, yeni satır yoksa görünmez, yetkisi yoksa GÖRÜNMEZ */}
              {hasNewLinesToFire && canFireToKitchen && (
                <TouchButton
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={onFireToKitchen}
                  disabled={isProcessingAction}
                  data-testid="pos-fire-kitchen-btn"
                  badgeCount={newLinesCount > 0 ? newLinesCount : undefined}
                  icon={isProcessingAction ? <Loader2 size={24} className="animate-spin" /> : <Flame size={24} className="text-orange-600" />}
                >
                  {l('FireOnlyNewLines', 'Yeni Satırları Mutfağa Gönder')}
                </TouchButton>
              )}

              {/* Ödeme Al: Yeşil (primary), toplam 0 ise pasif, yetkisi yoksa GÖRÜNMEZ */}
              {canTakePayment && (
                <TouchButton
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={onOpenPaymentDrawer}
                  disabled={isProcessingAction || (currentOrder?.totalAmount || 0) <= 0}
                  data-testid="pos-open-payment-btn"
                  icon={<CreditCard size={24} />}
                >
                  {l('TakePayment', 'Ödeme Al')}
                </TouchButton>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PosTicketPanel;
