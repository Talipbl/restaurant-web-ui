import { useState } from 'react';
import { useLocalization } from '../../../context/AbpContext';
import {
  orderService,
  OrderLineStatus,
  ServiceType,
  WasteReason,
  SalesChannel,
} from '../../../api/services';
import {
  type ActiveOrder,
  type OrderItem,
  requiresKitchenPreparation,
  canBeDeliveredWithoutKitchen,
} from '../types';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface UsePosActionsProps {
  currentOrder?: ActiveOrder;
  selectedServiceType: ServiceType;
  selectedTableId: string;
  selectedSalesChannel: SalesChannel;
  fetchPosData: () => Promise<void>;
  showNotification: (message: string, type?: 'success' | 'error' | 'info') => void;
  setSelectedOrderId: (id: string) => void;
}

export function usePosActions({
  currentOrder,
  selectedServiceType,
  selectedTableId,
  selectedSalesChannel,
  fetchPosData,
  showNotification,
  setSelectedOrderId,
}: UsePosActionsProps) {
  const { l } = useLocalization();

  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [isPaymentDrawerOpen, setIsPaymentDrawerOpen] = useState(false);

  // Modal State'leri
  const [compModalItem, setCompModalItem] = useState<OrderItem | null>(null);
  const [compReasonNote, setCompReasonNote] = useState('');

  const [wasteModalItem, setWasteModalItem] = useState<OrderItem | null>(null);
  const [wasteReason, setWasteReason] = useState<WasteReason>(WasteReason.CookingError);
  const [wasteNote, setWasteNote] = useState('');

  const [voidModalItem, setVoidModalItem] = useState<OrderItem | null>(null);
  const [voidReasonNote, setVoidReasonNote] = useState('');

  const [directDeliveryModalItem, setDirectDeliveryModalItem] = useState<OrderItem | null>(null);

  // 1. Siparişi Aç (Taslaktan Backend'e Oluştur)
  const handleCreateOrderFromDraft = async () => {
    if (!currentOrder || !currentOrder.isDraft) return;

    const effectiveTableId = currentOrder.tableId || selectedTableId;

    if (selectedServiceType === ServiceType.Table && !effectiveTableId) {
      showNotification(l('TableSelectionRequired', 'Salon servisi için lütfen masa seçiniz.'), 'error');
      return;
    }

    if (currentOrder.items.length === 0) {
      showNotification(l('CartIsEmpty', 'Lütfen sepete en az bir ürün ekleyiniz.'), 'error');
      return;
    }

    setIsProcessingAction(true);
    try {
      const created = await orderService.create({
        serviceType: selectedServiceType,
        tableId: selectedServiceType === ServiceType.Table ? effectiveTableId : undefined,
        salesChannel: currentOrder.salesChannel ?? selectedSalesChannel,
      });

      for (const item of currentOrder.items) {
        await orderService.addLine(created.id, {
          productVariantId: item.productVariantId,
          quantity: item.quantity,
          selectedModifierOptionIds: item.selectedModifierOptionIds || [],
        });
      }

      showNotification(l('OrderCreatedSuccess', `${created.orderNumber} başarıyla açıldı.`), 'success');
      await fetchPosData();
      setSelectedOrderId(created.id);
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Sipariş açılamadı.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // 2. Mutfağa Gönder
  const handleFireToKitchen = async () => {
    if (!currentOrder || currentOrder.isDraft) return;

    const newLines = currentOrder.items.filter(
      (i) => i.status === OrderLineStatus.New && i.id && requiresKitchenPreparation(i.stockMode)
    );
    if (newLines.length === 0) {
      showNotification(l('NoNewLinesToFire', 'Mutfağa gönderilecek yeni satır yok.'), 'info');
      return;
    }

    setIsProcessingAction(true);
    try {
      await orderService.fireLines(currentOrder.id, {
        lineIds: newLines.map((i) => i.id!),
      });
      await fetchPosData();
      showNotification(l('LinesFiredSuccess', 'Yeni satırlar mutfağa iletildi.'), 'success');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Mutfağa iletim başarısız.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // 3. Hazır Satırı Teslim Et (Mark Lines Delivered)
  const handleMarkLineDelivered = async (item: OrderItem) => {
    if (!currentOrder || !item.id || currentOrder.isDraft) return;

    setIsProcessingAction(true);
    try {
      await orderService.markLinesDelivered(currentOrder.id, { lineIds: [item.id] });
      await fetchPosData();
      showNotification(l('LineDeliveredSuccess', `${item.name} teslim edildi.`), 'success');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Teslim işlemi başarısız.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // 3b. Doğrudan Teslim Et (Doğrudan Stoklu Ürünler)
  const handleDeliverLineDirectly = async (item: OrderItem) => {
    if (!currentOrder || !item.id || currentOrder.isDraft) return;

    if (item.status !== OrderLineStatus.New || !canBeDeliveredWithoutKitchen(item.stockMode)) {
      showNotification(l('ProductRequiresKitchen', 'Bu varyant mutfak hazırlığı gerektirir; mutfağa gönderin.'), 'info');
      setDirectDeliveryModalItem(null);
      return;
    }

    setIsProcessingAction(true);
    try {
      await orderService.deliverLinesDirectly(currentOrder.id, { lineIds: [item.id] });
      await fetchPosData();
      setDirectDeliveryModalItem(null);
      showNotification(l('LineDeliveredSuccess', `${item.name} teslim edildi.`), 'success');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Teslim işlemi başarısız.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // 4. İkram Et Onayı
  const handleConfirmCompLine = async () => {
    if (!currentOrder || !compModalItem || !compModalItem.id || currentOrder.isDraft) {
      setCompModalItem(null);
      return;
    }

    setIsProcessingAction(true);
    try {
      await orderService.compLine(currentOrder.id, compModalItem.id);
      await fetchPosData();
      showNotification(l('LineCompSuccess', `${compModalItem.name} ikram edildi.`), 'success');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'İkram işlemi başarısız.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
      setCompModalItem(null);
      setCompReasonNote('');
    }
  };

  // 5. Zayi Kaydet Onayı
  const handleConfirmWasteLine = async () => {
    if (!currentOrder || !wasteModalItem || !wasteModalItem.id || currentOrder.isDraft) {
      setWasteModalItem(null);
      return;
    }

    setIsProcessingAction(true);
    try {
      await orderService.wasteLine(currentOrder.id, wasteModalItem.id, {
        reason: wasteReason,
        note: wasteNote || undefined,
      });
      await fetchPosData();
      showNotification(l('LineWasteSuccess', `${wasteModalItem.name} zayi olarak kaydedildi.`), 'info');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Zayi işlemi başarısız.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
      setWasteModalItem(null);
      setWasteNote('');
    }
  };

  // 6. Satır İptal Et (Void) Onayı
  const handleConfirmVoidLine = async () => {
    if (!currentOrder || !voidModalItem || !voidModalItem.id || currentOrder.isDraft) {
      setVoidModalItem(null);
      return;
    }

    setIsProcessingAction(true);
    try {
      await orderService.voidLine(currentOrder.id, voidModalItem.id);
      await fetchPosData();
      showNotification(l('LineVoidSuccess', `${voidModalItem.name} iptal edildi.`), 'info');
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'Satır iptal edilemedi.'));
      showNotification(parsed.message, 'error');
    } finally {
      setIsProcessingAction(false);
      setVoidModalItem(null);
      setVoidReasonNote('');
    }
  };

  // 7. Ödeme Başarısı
  const handlePaymentSuccess = async () => {
    setIsPaymentDrawerOpen(false);
    await fetchPosData();
    showNotification(l('PaymentReceivedSuccess', 'Ödeme başarıyla tamamlandı.'), 'success');
  };

  // 8. Adisyon İptali
  const handleCancelOrder = async () => {
    if (!currentOrder || currentOrder.isDraft) return;
    setIsProcessingAction(true);
    try {
      await orderService.cancel(currentOrder.id);
      await fetchPosData();
      showNotification(l('OrderCancelledSuccess', 'Sipariş iptal edildi.'), 'info');
    } catch (err) {
      const parsed = parseApiError(err, l('OrderCancelFailed', 'Sipariş iptal edilemedi.'));
      showNotification(`${parsed.title}: ${parsed.message}`, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Sipariş toplamına tutar olarak indirim uygular; backend indirimi satırlara oranla dağıtır.
  const handleApplyDiscount = async (amount: number) => {
    if (!currentOrder || currentOrder.isDraft) return;
    if (!(amount > 0)) {
      showNotification(l('DiscountAmountRequired', 'İskonto tutarı sıfırdan büyük olmalıdır.'), 'error');
      return;
    }
    setIsProcessingAction(true);
    try {
      await orderService.applyDiscount(currentOrder.id, { amount });
      await fetchPosData();
      showNotification(l('DiscountApplied', 'İskonto uygulandı.'), 'success');
    } catch (err) {
      const parsed = parseApiError(err, l('DiscountApplyFailed', 'İskonto uygulanamadı.'));
      showNotification(`${parsed.title}: ${parsed.message}`, 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  return {
    isProcessingAction,
    setIsProcessingAction,
    isPaymentDrawerOpen,
    setIsPaymentDrawerOpen,
    compModalItem,
    setCompModalItem,
    compReasonNote,
    setCompReasonNote,
    wasteModalItem,
    setWasteModalItem,
    wasteReason,
    setWasteReason,
    wasteNote,
    setWasteNote,
    voidModalItem,
    setVoidModalItem,
    voidReasonNote,
    setVoidReasonNote,
    directDeliveryModalItem,
    setDirectDeliveryModalItem,
    handleCreateOrderFromDraft,
    handleFireToKitchen,
    handleMarkLineDelivered,
    handleDeliverLineDirectly,
    handleConfirmCompLine,
    handleConfirmWasteLine,
    handleConfirmVoidLine,
    handlePaymentSuccess,
    handleCancelOrder,
    handleApplyDiscount,
  };
}

export default usePosActions;
