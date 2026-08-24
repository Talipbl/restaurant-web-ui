import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Check,
  CreditCard,
  Plus,
  Trash2,
  Gift,
  AlertOctagon,
  Lock,
  Layers,
  Search,
  Loader2,
  Calendar,
  X,
  Info,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import Drawer from '../../components/common/Drawer';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PaymentDrawer from '../../components/pos/PaymentDrawer';
import { RecipeDetailsModal } from '../kds/KdsRecipeDetailsModal';
import {
  orderService,
  tableService,
  productService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  WasteReason,
  ProductStockMode,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  getOrderTotalTip,
  getOrderClosureEligibility,
  type OrderDto,
  type OrderLineDto,
  type TableDto,
  type ProductLookupDto,
} from '../../api/services';

interface OrderDetailViewProps {
  orderId?: string;
  onBack?: () => void;
}

export const OrderDetailView: React.FC<OrderDetailViewProps> = ({ orderId: propOrderId, onBack }) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { isBranchSelected, currentOuId } = useRestaurant();
  const navigate = useNavigate();
  const routerParams = useParams({ strict: false }) as { id?: string; orderId?: string };

  // Determine effective orderId from prop, router params, or URL search
  const urlSearchOrderId = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('orderId') : null;
  const effectiveOrderId = propOrderId || routerParams?.id || routerParams?.orderId || urlSearchOrderId || '';

  // Data States
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderDto[]>([]);
  const [tables, setTables] = useState<TableDto[]>([]);
  const [products, setProducts] = useState<ProductLookupDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Modals & Action States
  const [isServiceContextModalOpen, setIsServiceContextModalOpen] = useState(false);
  const [isServiceContextConfirmOpen, setIsServiceContextConfirmOpen] = useState(false);
  const [newServiceType, setNewServiceType] = useState<ServiceType>(ServiceType.Table);
  const [newTableId, setNewTableId] = useState<string>('');

  const [isAddLineModalOpen, setIsAddLineModalOpen] = useState(false);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [selectedProductToAdd, setSelectedProductToAdd] = useState<ProductLookupDto | null>(null);
  const [addLineQuantity, setAddLineQuantity] = useState(1);

  const [isPaymentDrawerOpen, setIsPaymentDrawerOpen] = useState(false);

  const [wasteModalLine, setWasteModalLine] = useState<OrderLineDto | null>(null);
  const [wasteReason, setWasteReason] = useState<WasteReason>(WasteReason.CookingError);
  const [wasteNote, setWasteNote] = useState('');
  const [directDeliveryLine, setDirectDeliveryLine] = useState<OrderLineDto | null>(null);
  const [recipeDetailsLine, setRecipeDetailsLine] = useState<OrderLineDto | null>(null);

  const [isCancelOrderModalOpen, setIsCancelOrderModalOpen] = useState(false);
  const [cancelOrderNote, setCancelOrderNote] = useState('');
  const [cancelWasteReason, setCancelWasteReason] = useState<WasteReason | ''>('');

  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  // Fetch Order Details
  const fetchOrderDetail = useCallback(async (id: string) => {
    if (!id) return;
    setIsLoading(true);
    try {
      const orderData = await orderService.get(id);
      setOrder(orderData);
      setNewServiceType(orderData.serviceType);
      setNewTableId(orderData.tableId || '');
    } catch (err: any) {
      showNotification(err?.message || l('OrderNotFound', 'Sipariş bulunamadı.'), 'error');
    } finally {
      setIsLoading(false);
    }
  }, [l]);

  // Fetch Supporting Data (Tables, Products, Orders List)
  const fetchAuxiliaryData = useCallback(async () => {
    try {
      const [tblRes, ordRes] = await Promise.all([
        tableService.getList().catch(() => []),
        orderService.getList({ maxResultCount: 50 }).catch(() => ({ items: [], totalCount: 0 })),
      ]);

      if (tblRes && Array.isArray(tblRes)) setTables(tblRes);
      if (ordRes && Array.isArray(ordRes.items)) setRecentOrders(ordRes.items);

      if (currentOuId) {
        const prodRes = await productService
          .getAvailableProducts(currentOuId, { maxResultCount: 500, isActive: true })
          .catch(() => null);
        if (prodRes && Array.isArray(prodRes.items)) {
          setProducts(prodRes.items);
        }
      }
    } catch {
      // aux data fallback
    }
  }, [currentOuId]);

  useEffect(() => {
    if (isBranchSelected) {
      fetchAuxiliaryData();
    }
  }, [fetchAuxiliaryData, isBranchSelected]);

  useEffect(() => {
    if (effectiveOrderId) {
      void fetchOrderDetail(effectiveOrderId);
    }
    // `fetchOrderDetail` yerelleştirme fonksiyonunu da kullandığından referansı
    // her render'da değişebilir. Detay isteği yalnız URL/prop sipariş kimliği
    // değiştiğinde başlatılmalıdır; aksi halde yanıtın setOrder'ı istek döngüsü
    // oluşturur ve açık form bağlamını sıfırlar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOrderId]);

  useEffect(() => {
    if (!effectiveOrderId && recentOrders.length > 0) {
      void fetchOrderDetail(recentOrders[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOrderId, recentOrders]);

  // Read-Only check
  const isReadOnly = useMemo(() => {
    if (!order) return true;
    return order.status === OrderStatus.Closed || order.status === OrderStatus.Cancelled;
  }, [order]);

  // Line Grouping
  const linesByGroup = useMemo(() => {
    const rawLines = order?.lines || [];

    const newLines: OrderLineDto[] = [];
    const kitchenLines: OrderLineDto[] = [];
    const readyLines: OrderLineDto[] = [];
    const deliveredLines: OrderLineDto[] = [];
    const archivedLines: OrderLineDto[] = []; // Comp, Waste, Voided

    rawLines.forEach((line) => {
      const status = line.status;
      const normalizedLine = line;

      if (status === OrderLineStatus.New) {
        newLines.push(normalizedLine);
      } else if (status === OrderLineStatus.InKitchen) {
        kitchenLines.push(normalizedLine);
      } else if (status === OrderLineStatus.Ready) {
        readyLines.push(normalizedLine);
      } else if (status === OrderLineStatus.Delivered) {
        deliveredLines.push(normalizedLine);
      } else {
        archivedLines.push(normalizedLine);
      }
    });

    return {
      newLines,
      kitchenLines,
      readyLines,
      deliveredLines,
      archivedLines,
      totalCount: rawLines.length,
    };
  }, [order]);

  // Financial Computations & Closure Eligibility
  const totalAmount = order?.totalAmount ?? 0;
  const paidAmount = order ? getOrderPaidAmount(order) : 0;
  const remainingAmount = order ? getOrderRemainingAmount(order) : 0;
  const totalTip = order ? getOrderTotalTip(order) : 0;

  const closureEligibility = useMemo(() => {
    if (!order) {
      return { isEligible: false, remainingAmount: 0, hasUnpaidBalance: true, hasNonTerminalLines: false, pendingLinesCount: 0 };
    }
    return getOrderClosureEligibility(order);
  }, [order]);

  const isReadyToClose = closureEligibility.isEligible;
  const financialSummary = useMemo(() => {
    const lines = order?.lines || [];
    const grossAmount = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
    const modifierAmount = lines.reduce((sum, line) => sum + (line.modifierChargeAmount || 0) * line.quantity, 0);
    const campaignDiscountAmount = lines.reduce((sum, line) => sum + (line.campaignId ? line.discountAmount || 0 : 0), 0);
    const manualDiscountAmount = lines.reduce((sum, line) => sum + (!line.campaignId ? line.discountAmount || 0 : 0), 0);
    return {
      grossAmount,
      modifierAmount,
      campaignDiscountAmount,
      manualDiscountAmount,
      taxAmount: order?.totalTaxAmount ?? 0,
    };
  }, [order]);

  const getProductName = useCallback(
    (line: OrderLineDto) =>
      line.productVariantName ||
      line.productName ||
      products.find((product) => product.id === line.productVariantId)?.name ||
      l('SelectedProduct', 'Seçili ürün'),
    [l, products]
  );

  const renderLineFinancialSnapshot = (line: OrderLineDto) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.25rem', color: '#64748b', fontSize: '0.68rem' }}>
      <span>{l('GrossAmount', 'Brüt')}: {(line.unitPrice * line.quantity).toFixed(2)} ₺</span>
      {!!line.modifierChargeAmount && <span>{l('ModifierCharge', 'Modifier farkı')}: +{(line.modifierChargeAmount * line.quantity).toFixed(2)} ₺</span>}
      {!!line.campaignId && <span style={{ color: '#047857', fontWeight: 700 }}>{l('CampaignApplied', 'Kampanya')}</span>}
      {!!line.discountAmount && <span>{l('Discount', 'İndirim')}: -{line.discountAmount.toFixed(2)} ₺</span>}
      {line.taxAmount != null && <span>{l('Tax', 'KDV')} %{line.taxRate ?? 0}: {line.taxAmount.toFixed(2)} ₺</span>}
    </div>
  );

  const renderRecipeDetailsButton = (line: OrderLineDto) => (
    <button
      type="button"
      onClick={() => setRecipeDetailsLine(line)}
      className="mt-2 inline-flex min-h-8 items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
      data-testid={`recipe-details-line-${line.id}`}
    >
      <BookOpen size={13} />
      {l('RecipeDetails', 'Reçete Detayı')}
    </button>
  );

  const isDirectDeliveryEligible = useCallback(
    (line: OrderLineDto): boolean => {
      const stockMode = products.find((product) => product.id === line.productVariantId)?.stockMode;
      // Lookup yoksa varyantın stok modelini bilemeyiz; güvenli varsayım olarak
      // doğrudan teslim aksiyonunu göstermeyip mutfak akışını koruruz.
      return stockMode != null && stockMode !== ProductStockMode.Recipe;
    },
    [products]
  );

  // ── OPERATIONAL ACTIONS ──

  // 1. Update Service Context (PUT /api/order/orders/{id}/service-context)
  const handleUpdateServiceContext = async () => {
    if (!order || isReadOnly) return;
    if (newServiceType === ServiceType.Table && !newTableId) {
      showNotification(l('TableSelectionRequired', 'Salon servisi için lütfen bir masa seçiniz.'), 'error');
      return;
    }

    setIsActionLoading(true);
    try {
      const updated = await orderService.updateServiceContext(order.id, {
        serviceType: newServiceType,
        tableId: newServiceType === ServiceType.Table ? newTableId : undefined,
      });
      setOrder(updated);
      setIsServiceContextModalOpen(false);
      showNotification(l('ServiceContextUpdatedSuccess', 'Servis bağlamı başarıyla güncellendi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Servis bağlamı güncellenemedi.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 2. Add Line to Order (POST /api/order/orders/{id}/lines)
  const handleAddLineToOrder = async () => {
    if (!order || !selectedProductToAdd || isReadOnly) return;
    if (addLineQuantity <= 0) return;

    setIsActionLoading(true);
    try {
      const updated = await orderService.addLine(order.id, {
        productVariantId: selectedProductToAdd.id,
        quantity: addLineQuantity,
        selectedModifierOptionIds: [],
      });
      setOrder(updated);
      setIsAddLineModalOpen(false);
      setSelectedProductToAdd(null);
      setAddLineQuantity(1);
      showNotification(`${selectedProductToAdd.name} ${l('AddedToOrder', 'siparişe eklendi.')}`, 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Satır eklenemedi.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 3. Void New Line (POST /api/order/orders/{id}/lines/{lineId}/void)
  const handleRemoveLine = async (lineId: number, productName?: string) => {
    if (!order || isReadOnly) return;
    if (!window.confirm(l('ConfirmVoidLine', 'Bu satırı iptal etmek istediğinize emin misiniz?'))) return;

    setIsActionLoading(true);
    try {
      const updated = await orderService.voidLine(order.id, lineId);
      setOrder(updated);
      showNotification(`${productName || 'Satır'} ${l('ItemCancelled', 'siparişten çıkarıldı.')}`, 'info');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Satır çıkarılamadı.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 4. Fire Lines to Kitchen (POST /api/order/orders/{id}/lines/fire)
  const handleFireLines = async (lineIds?: number[]) => {
    if (!order || isReadOnly) return;
    const targetIds = lineIds || linesByGroup.newLines.map((item) => item.id);
    if (targetIds.length === 0) {
      showNotification(l('NoNewLinesToFire', 'Mutfağa gönderilecek yeni satır bulunmuyor.'), 'info');
      return;
    }

    setIsActionLoading(true);
    try {
      const updated = await orderService.fireLines(order.id, { lineIds: targetIds });
      setOrder(updated);
      showNotification(l('LinesFiredSuccess', 'Satırlar mutfağa iletildi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Mutfağa iletim başarısız.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 5. Mark Ready (POST /api/order/orders/{id}/lines/ready)
  const handleMarkLinesReady = async (lineIds: number[]) => {
    if (!order || isReadOnly) return;
    setIsActionLoading(true);
    try {
      const updated = await orderService.markLinesReady(order.id, { lineIds });
      setOrder(updated);
      showNotification(l('OperationSuccess', 'Satırlar hazır olarak işaretlendi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'İşlem başarısız.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 6. Mark Delivered (POST /api/order/orders/{id}/lines/delivered)
  const handleMarkLinesDelivered = async (lineIds: number[]) => {
    if (!order || isReadOnly) return;
    setIsActionLoading(true);
    try {
      const updated = await orderService.markLinesDelivered(order.id, { lineIds });
      setOrder(updated);
      showNotification(l('OperationSuccess', 'Satırlar masaya teslim edildi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'İşlem başarısız.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // New + Recipe olmayan varyantlar için mutfağı atlayarak teslim. Backend
  // başarılı yanıtı kaynak gerçektir; hata halinde mevcut satır state'i ve
  // onay diyaloğu korunur, kullanıcı aynı işlemi yeniden deneyebilir.
  const handleConfirmDirectDelivery = async () => {
    if (!order || !directDeliveryLine || isReadOnly) return;

    const currentLine = order.lines.find((line) => line.id === directDeliveryLine.id);
    if (!currentLine || currentLine.status !== OrderLineStatus.New) {
      setDirectDeliveryLine(null);
      return;
    }

    if (!isDirectDeliveryEligible(currentLine)) {
      showNotification(l('ProductRequiresKitchen', 'Bu varyant mutfak hazırlığı gerektirir; mutfağa gönderin.'), 'info');
      setDirectDeliveryLine(null);
      return;
    }

    setIsActionLoading(true);
    try {
      const updated = await orderService.deliverLinesDirectly(order.id, { lineIds: [currentLine.id] });
      setOrder(updated);
      setDirectDeliveryLine(null);
      showNotification(l('LineDeliveredSuccess', 'Satır mutfağa gönderilmeden teslim edildi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Doğrudan teslim işlemi başarısız. Tekrar deneyin.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 7. Comp Line (POST /api/order/orders/{id}/lines/{lineId}/comp)
  const handleCompLine = async (lineId: number) => {
    if (!order || isReadOnly) return;
    if (!window.confirm(l('ConfirmCompLine', 'Bu satırı ikram olarak işaretlemek istiyor musunuz?'))) return;

    setIsActionLoading(true);
    try {
      const updated = await orderService.compLine(order.id, lineId);
      setOrder(updated);
      showNotification(l('OperationSuccess', 'Satır ikram olarak işaretlendi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'İşlem başarısız.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 8. Waste Line (POST /api/order/orders/{id}/lines/{lineId}/waste)
  const handleWasteLine = async () => {
    if (!order || !wasteModalLine || isReadOnly) return;
    if (wasteReason === WasteReason.Other && !wasteNote.trim()) {
      showNotification(l('WasteReasonNoteRequired', 'Diğer zayi nedeni için açıklama giriniz.'), 'error');
      return;
    }
    setIsActionLoading(true);
    try {
      const updated = await orderService.wasteLine(order.id, wasteModalLine.id, {
        reason: wasteReason,
        note: wasteNote || undefined,
      });
      setOrder(updated);
      setWasteModalLine(null);
      setWasteNote('');
      showNotification(l('OperationSuccess', 'Satır zayi olarak kaydedildi.'), 'info');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Zayi kaydı başarısız.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 9. Close Order (POST /api/order/orders/{id}/close)
  const handleCloseOrder = async () => {
    if (!order || isReadOnly) return;

    if (!closureEligibility.isEligible) {
      if (closureEligibility.hasUnpaidBalance) {
        showNotification(l('PaymentRequiredToClose', 'Kapatmak için kalan bakiye tahsil edilmelidir.'), 'error');
      } else if (closureEligibility.hasNonTerminalLines) {
        showNotification(
          l(
            'CannotCloseOrderNonTerminalLines',
            `Siparişi kapatmak için mutfaktaki/hazır bekleyen ${closureEligibility.pendingLinesCount} satırın teslim edilmesi gerekir.`
          ),
          'error'
        );
      }
      return;
    }

    setIsActionLoading(true);
    try {
      const closed = await orderService.close(order.id);
      setOrder(closed);
      showNotification(l('OrderClosedSuccess', 'Sipariş başarıyla kapatıldı.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Sipariş kapatılamadı.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // 10. Cancel Order (POST /api/order/orders/{id}/cancel)
  const handleCancelOrder = async () => {
    if (!order || isReadOnly) return;
    const hasFiredLines = linesByGroup.kitchenLines.length + linesByGroup.readyLines.length + linesByGroup.deliveredLines.length > 0;
    if (hasFiredLines && cancelWasteReason === '') {
      showNotification(l('CancelOrderWasteReasonRequired', 'Mutfağa gönderilmiş satırlar için zayi nedeni seçilmelidir.'), 'error');
      return;
    }
    if (cancelWasteReason === WasteReason.Other && !cancelOrderNote.trim()) {
      showNotification(l('WasteReasonNoteRequired', 'Diğer zayi nedeni için açıklama giriniz.'), 'error');
      return;
    }
    setIsActionLoading(true);
    try {
      const cancelled = await orderService.cancel(order.id, {
        wasteReason: cancelWasteReason === '' ? undefined : String(cancelWasteReason),
        wasteReasonNote: cancelOrderNote || undefined,
      });
      setOrder(cancelled);
      setIsCancelOrderModalOpen(false);
      setCancelOrderNote('');
      setCancelWasteReason('');
      showNotification(l('OrderCancelledSuccess', 'Sipariş başarıyla iptal edildi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Sipariş iptal edilemedi.'), 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  const getServiceTypeName = (type: ServiceType) => {
    switch (type) {
      case ServiceType.Table:
        return l('DiningRoom', 'DiningRoom');
      case ServiceType.Takeout:
        return l('Takeout', 'Gel-Al');
      case ServiceType.Delivery:
        return l('Delivery', 'Paket');
      default:
        return l('DiningRoom', 'DiningRoom');
    }
  };

  const getOrderStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.Open:
        return {
          label: l('OrderStatusOpen', 'Açık'),
          bgColor: '#ecfdf5',
          color: '#047857',
          borderColor: '#a7f3d0',
        };
      case OrderStatus.Closed:
        return {
          label: l('OrderStatusClosed', 'Kapalı'),
          bgColor: '#f1f5f9',
          color: '#475569',
          borderColor: '#cbd5e1',
        };
      case OrderStatus.Cancelled:
        return {
          label: l('OrderStatusCancelled', 'İptal Edildi'),
          bgColor: '#fee2e2',
          color: '#991b1b',
          borderColor: '#fca5a5',
        };
      default:
        return {
          label: 'Bilinmiyor',
          bgColor: '#f1f5f9',
          color: '#475569',
          borderColor: '#cbd5e1',
        };
    }
  };

  const getPaymentTypeName = (type: PaymentType) => {
    switch (type) {
      case PaymentType.Cash:
        return l('Cash', 'Nakit');
      case PaymentType.CreditCard:
        return l('CreditCard', 'Kredi Kartı');
      case PaymentType.MealCard:
        return l('MealCard', 'Yemek Kartı');
      default:
        return l('Other', 'Diğer');
    }
  };

  const filteredProductsToAdd = useMemo(() => {
    if (!productSearchTerm.trim()) return products.slice(0, 30);
    const s = productSearchTerm.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(s) || (p.code && p.code.toLowerCase().includes(s)));
  }, [products, productSearchTerm]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('OrderDetail', 'Sipariş Detayı')} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: 'calc(100vh - 90px)' }}>
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '0.85rem 1.25rem',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
            backgroundColor:
              notification.type === 'success' ? '#065f46' : notification.type === 'error' ? '#991b1b' : '#0f172a',
            color: '#ffffff',
            fontSize: '0.875rem',
            fontWeight: 600,
          }}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 size={18} />
          ) : notification.type === 'error' ? (
            <AlertTriangle size={18} />
          ) : (
            <Info size={18} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          1. BAŞLIK VE OPERASYONEL AKSİYON BARI
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '1.25rem 1.5rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          {/* Sol: Sipariş No, Durum ve Servis Bağlamı */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (onBack) onBack();
                else navigate({ to: '/orders' });
              }}
              style={{ minHeight: '38px', padding: '0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <ArrowLeft size={16} />
              <span>{l('OrdersList', 'Siparişler')}</span>
            </button>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                  {order ? order.orderNumber : l('OrderDetail', 'Sipariş Detayı')}
                </h1>

                {order && (
                  <>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.65rem',
                        borderRadius: '9999px',
                        backgroundColor: getOrderStatusBadge(order.status).bgColor,
                        color: getOrderStatusBadge(order.status).color,
                        border: `1px solid ${getOrderStatusBadge(order.status).borderColor}`,
                      }}
                    >
                      {getOrderStatusBadge(order.status).label}
                    </span>

                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.65rem',
                        borderRadius: '9999px',
                        backgroundColor: '#f0f9ff',
                        color: '#0369a1',
                        border: '1px solid #bae6fd',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      {order.serviceType === ServiceType.Table ? (
                        <UtensilsCrossed size={13} />
                      ) : order.serviceType === ServiceType.Takeout ? (
                        <ShoppingBag size={13} />
                      ) : (
                        <Bike size={13} />
                      )}
                      <span>
                        {getServiceTypeName(order.serviceType)}
                        {order.serviceType === ServiceType.Table &&
                          (order.tableNumber || order.tableId
                            ? ` (Masa ${order.tableNumber || tables.find((t) => t.id === order.tableId)?.number || order.tableId})`
                            : '')}
                      </span>
                    </span>
                  </>
                )}
              </div>

              {order && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.35rem', fontSize: '0.8rem', color: '#64748b' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Calendar size={14} />
                    {new Date(order.creationTime).toLocaleString('tr-TR')}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={14} />
                    {l('ElapsedTime', 'Açık Kalma')}: {Math.max(1, Math.floor((Date.now() - new Date(order.creationTime).getTime()) / 60000))} dk
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Sağ: Hızlı Aksiyon Butonları */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => order && fetchOrderDetail(order.id)}
              disabled={isLoading || isActionLoading}
              title={l('Refresh', 'Yenile')}
              style={{ minHeight: '38px', padding: '0 0.75rem' }}
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            </button>

            {!isReadOnly && order && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsServiceContextModalOpen(true)}
                style={{ minHeight: '38px', fontWeight: 600, fontSize: '0.85rem' }}
              >
                {l('ChangeServiceContext', 'Servis Bağlamını Değiştir')}
              </button>
            )}

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate({ to: '/pos' })}
              style={{ minHeight: '38px', fontWeight: 600, fontSize: '0.85rem' }}
            >
              {l('BackToPos', 'POS Ekranı')}
            </button>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          2. SALT-OKUNUR UYARI BANDI (Kapalı/İptal Siparişler İçin)
         ══════════════════════════════════════════════════════ */}
      {isReadOnly && order && (
        <div
          style={{
            backgroundColor: order.status === OrderStatus.Closed ? '#f8fafc' : '#fef2f2',
            borderRadius: '12px',
            border: `1px solid ${order.status === OrderStatus.Closed ? '#e2e8f0' : '#fecaca'}`,
            padding: '0.85rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            color: order.status === OrderStatus.Closed ? '#475569' : '#991b1b',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <Lock size={18} />
          <span>{l('ReadOnlyOrderNotice', 'Bu sipariş kapalı veya iptal durumundadır. Tüm operasyon aksiyonları salt-okunur moddadır.')}</span>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          3. İKİ SÜTUNLU OPERASYONEL GÖVDE
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 380px',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* ── SOL SÜTUN: SATIR DURUM GRUPLARI & YENİ SATIR EKLEME ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Satır Listesi Başlık & Hızlı Ekle Butonu */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Layers size={18} color="#059669" />
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                {l('OrderLines', 'Sipariş Satırları')}
              </h2>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  backgroundColor: '#e2e8f0',
                  color: '#475569',
                  padding: '0.15rem 0.5rem',
                  borderRadius: '9999px',
                }}
              >
                {linesByGroup.totalCount}
              </span>
            </div>

            {!isReadOnly && order && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {linesByGroup.newLines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleFireLines()}
                    disabled={isActionLoading}
                    data-testid="fire-all-lines-btn"
                    style={{
                      minHeight: '36px',
                      padding: '0 0.85rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#ea580c',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      cursor: 'pointer',
                    }}
                  >
                    <Flame size={15} />
                    <span>{l('FireToKitchen', 'Tümünü Mutfağa Gönder')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsAddLineModalOpen(true)}
                  data-testid="open-add-line-modal-btn"
                  style={{
                    minHeight: '36px',
                    padding: '0 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#059669',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={15} />
                  <span>{l('AddLine', 'Ürün Ekle')}</span>
                </button>
              </div>
            )}
          </div>

          {/* 1. GRUP: YENİ (NEW) SATIRLAR */}
          {linesByGroup.newLines.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #bfdbfe',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  padding: '0.75rem 1.25rem',
                  borderBottom: '1px solid #bfdbfe',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e40af' }}>
                    {l('LineStatusNew', 'Yeni (Mutfağa Gönderilmedi)')} ({linesByGroup.newLines.length})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {linesByGroup.newLines.map((line) => {
                  const canDeliverDirectly = isDirectDeliveryEligible(line);
                  return (
                  <div
                    key={line.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                        {getProductName(line)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {line.quantity} adet × {line.unitPrice.toFixed(2)} ₺ ={' '}
                        <strong style={{ color: '#0f172a' }}>{(line.lineTotal || 0).toFixed(2)} ₺</strong>
                      </div>
                      {renderLineFinancialSnapshot(line)}
                      {renderRecipeDetailsButton(line)}
                    </div>

                    {!isReadOnly && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleFireLines([line.id])}
                          disabled={isActionLoading}
                          title={l('FireToKitchen', 'Mutfağa Gönder')}
                          data-testid={`fire-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '6px',
                            border: '1px solid #fed7aa',
                            backgroundColor: '#fff7ed',
                            color: '#ea580c',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Flame size={13} />
                          <span>{l('FireToKitchen', 'Gönder')}</span>
                        </button>

                        {canDeliverDirectly && (
                          <button
                            type="button"
                            onClick={() => setDirectDeliveryLine(line)}
                            disabled={isActionLoading}
                            title={l('DeliverDirectly', 'Mutfağa gönderilmeden teslim et')}
                            data-testid={`deliver-directly-line-${line.id}`}
                            style={{ padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', color: '#15803d', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer' }}
                          >
                            <Check size={13} />
                            <span>{l('DeliverDirectly', 'Doğrudan Teslim')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveLine(line.id, getProductName(line))}
                          disabled={isActionLoading}
                          title={l('VoidLine', 'Satırı İptal Et')}
                          data-testid={`void-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '6px',
                            border: '1px solid #fecaca',
                            backgroundColor: '#fee2e2',
                            color: '#991b1b',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={13} />
                          <span>{l('VoidLine', 'İptal')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. GRUP: MUTFAKTA (IN KITCHEN) SATIRLAR */}
          {linesByGroup.kitchenLines.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #fed7aa',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  backgroundColor: '#fff7ed',
                  padding: '0.75rem 1.25rem',
                  borderBottom: '1px solid #fed7aa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ea580c' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#9a3412' }}>
                    {l('LineStatusInKitchen', 'Mutfakta Hazırlanıyor')} ({linesByGroup.kitchenLines.length})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {linesByGroup.kitchenLines.map((line) => (
                  <div
                    key={line.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                        {getProductName(line)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {line.quantity} adet × {line.unitPrice.toFixed(2)} ₺ ={' '}
                        <strong style={{ color: '#0f172a' }}>{(line.lineTotal || 0).toFixed(2)} ₺</strong>
                      </div>
                      {renderLineFinancialSnapshot(line)}
                      {renderRecipeDetailsButton(line)}
                    </div>

                    {!isReadOnly && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleMarkLinesReady([line.id])}
                          disabled={isActionLoading}
                          data-testid={`mark-ready-${line.id}`}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '6px',
                            border: '1px solid #bbf7d0',
                            backgroundColor: '#f0fdf4',
                            color: '#166534',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Check size={13} />
                          <span>{l('MarkReady', 'Hazır')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCompLine(line.id)}
                          disabled={isActionLoading}
                          title={l('CompLine', 'İkram Yap')}
                          data-testid={`comp-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#475569',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Gift size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setWasteModalLine(line)}
                          disabled={isActionLoading}
                          title={l('WasteLine', 'Zayi Kaydet')}
                          data-testid={`waste-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#dc2626',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <AlertOctagon size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. GRUP: HAZIR (READY) SATIRLAR */}
          {linesByGroup.readyLines.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1.5px solid #bbf7d0',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  padding: '0.75rem 1.25rem',
                  borderBottom: '1px solid #bbf7d0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#166534' }}>
                    {l('LineStatusReady', 'Hazır (Servis Bekliyor)')} ({linesByGroup.readyLines.length})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {linesByGroup.readyLines.map((line) => (
                  <div
                    key={line.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                        {getProductName(line)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {line.quantity} adet × {line.unitPrice.toFixed(2)} ₺ ={' '}
                        <strong style={{ color: '#0f172a' }}>{(line.lineTotal || 0).toFixed(2)} ₺</strong>
                      </div>
                      {renderLineFinancialSnapshot(line)}
                      {renderRecipeDetailsButton(line)}
                    </div>

                    {!isReadOnly && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleMarkLinesDelivered([line.id])}
                          disabled={isActionLoading}
                          data-testid={`mark-delivered-${line.id}`}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#0f172a',
                            color: '#ffffff',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            cursor: 'pointer',
                          }}
                        >
                          <CheckCircle2 size={13} />
                          <span>{l('MarkDelivered', 'Teslim Edildi')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCompLine(line.id)}
                          disabled={isActionLoading}
                          title={l('CompLine', 'İkram Yap')}
                          data-testid={`comp-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#475569',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Gift size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setWasteModalLine(line)}
                          disabled={isActionLoading}
                          title={l('WasteLine', 'Zayi Kaydet')}
                          data-testid={`waste-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#dc2626',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <AlertOctagon size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. GRUP: TESLİM EDİLDİ (DELIVERED) SATIRLAR */}
          {linesByGroup.deliveredLines.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  padding: '0.75rem 1.25rem',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#64748b' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#334155' }}>
                    {l('LineStatusDelivered', 'Teslim Edildi')} ({linesByGroup.deliveredLines.length})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {linesByGroup.deliveredLines.map((line) => (
                  <div
                    key={line.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '10px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                        {getProductName(line)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {line.quantity} adet × {line.unitPrice.toFixed(2)} ₺ ={' '}
                        <strong style={{ color: '#0f172a' }}>{(line.lineTotal || 0).toFixed(2)} ₺</strong>
                      </div>
                      {renderLineFinancialSnapshot(line)}
                      {renderRecipeDetailsButton(line)}
                    </div>

                    {!isReadOnly && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => handleCompLine(line.id)}
                          disabled={isActionLoading}
                          title={l('CompLine', 'İkram Yap')}
                          data-testid={`comp-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#475569',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Gift size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setWasteModalLine(line)}
                          disabled={isActionLoading}
                          title={l('WasteLine', 'Zayi Kaydet')}
                          data-testid={`waste-line-${line.id}`}
                          style={{
                            padding: '0.35rem 0.5rem',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#dc2626',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <AlertOctagon size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. GRUP: İKRAM / ZAYİ / İPTAL (ARCHIVED) SATIRLAR */}
          {linesByGroup.archivedLines.length > 0 && (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1',
                overflow: 'hidden',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  padding: '0.75rem 1.25rem',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#94a3b8' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#64748b' }}>
                    {l('ArchivedLines', 'İkram / Zayi / İptal Geçmişi')} ({linesByGroup.archivedLines.length})
                  </span>
                </div>
              </div>

              <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {linesByGroup.archivedLines.map((line) => {
                  const isComp = line.status === OrderLineStatus.Comp;
                  const isWaste = line.status === OrderLineStatus.Waste;
                  const isVoid = line.status === OrderLineStatus.Voided;

                  return (
                    <div
                      key={line.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '10px',
                        backgroundColor: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        opacity: 0.85,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                          {getProductName(line)}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {line.quantity} adet × {line.unitPrice.toFixed(2)} ₺
                          {line.wasteReason && <span style={{ marginLeft: '0.5rem', color: '#dc2626' }}>({line.wasteReason})</span>}
                        </div>
                        {renderLineFinancialSnapshot(line)}
                        {renderRecipeDetailsButton(line)}
                      </div>

                      <div>
                        {isComp && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', backgroundColor: '#e0e7ff', color: '#3730a3' }}>
                            {l('LineStatusComp', 'İkram')}
                          </span>
                        )}
                        {isWaste && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', backgroundColor: '#fee2e2', color: '#991b1b' }}>
                            {l('LineStatusWaste', 'Zayi')}
                          </span>
                        )}
                        {isVoid && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#475569' }}>
                            {l('LineStatusVoid', 'İptal')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── SAĞ SÜTUN: ÖDEME VE BAKİYE ÖZETİ & KAPAMA ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Finansal & Bakiye Özeti Kartı */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: '0 0 1rem 0', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <CreditCard size={18} color="#059669" />
              <span>{l('PaymentSummary', 'Ödeme ve Bakiye Özeti')}</span>
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                <span>{l('Subtotal', 'Ara Toplam')}</span>
                <span>{financialSummary.grossAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                <span>{l('ModifierCharge', 'Modifier farkı')}</span>
                <span>{financialSummary.modifierAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                <span>{l('CampaignDiscount', 'Kampanya indirimi')}</span>
                <span>-{financialSummary.campaignDiscountAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                <span>{l('ManualDiscount', 'Manuel indirim')}</span>
                <span>-{financialSummary.manualDiscountAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                <span>{l('Tax', 'KDV (%10)')}</span>
                <span>{financialSummary.taxAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#0f172a', paddingTop: '0.5rem', borderTop: '1px solid #e2e8f0' }}>
                <span>{l('Total', 'Genel Toplam')}</span>
                <span>{totalAmount.toFixed(2)} ₺</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, color: '#047857' }}>
                <span>{l('PaidAmount', 'Ödenen Tutar')}</span>
                <span>{paidAmount.toFixed(2)} ₺</span>
              </div>

              {totalTip > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#7c3aed' }}>
                  <span>{l('TotalTipCollected', 'Toplam Bahşiş')}</span>
                  <strong>+{totalTip.toFixed(2)} ₺</strong>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  color: isReadyToClose ? '#059669' : '#dc2626',
                  paddingTop: '0.5rem',
                  borderTop: '1.5px dashed #cbd5e1',
                }}
              >
                <span>{l('RemainingBalance', 'Kalan Bakiye')}</span>
                <span>{remainingAmount.toFixed(2)} ₺</span>
              </div>
            </div>

            {/* Kapama Durum Bildirimi */}
            <div
              style={{
                marginTop: '1rem',
                padding: '0.75rem',
                borderRadius: '8px',
                backgroundColor: isReadyToClose ? '#ecfdf5' : '#fff7ed',
                border: `1px solid ${isReadyToClose ? '#a7f3d0' : '#fed7aa'}`,
                fontSize: '0.75rem',
                fontWeight: 600,
                color: isReadyToClose ? '#047857' : '#c2410c',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              {isReadyToClose ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>{l('ReadyToClose', 'Kapatmaya Hazır (Bakiye 0)')}</span>
                </>
              ) : closureEligibility.hasUnpaidBalance ? (
                <>
                  <AlertTriangle size={16} />
                  <span>{l('PaymentRequiredToClose', 'Kapatmak için kalan bakiye tahsil edilmelidir')}</span>
                </>
              ) : (
                <>
                  <Clock size={16} />
                  <span>
                    {l(
                      'CannotCloseOrderNonTerminalLines',
                      `Mutfakta/hazır bekleyen ${closureEligibility.pendingLinesCount} satır var`
                    )}
                  </span>
                </>
              )}
            </div>

            {/* Operasyonel Aksiyonlar (Ödeme Al / Tahsilat Drawer, Siparişi Kapat, İptal Et) */}
            {!isReadOnly && order && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setIsPaymentDrawerOpen(true)}
                  data-testid="add-payment-btn"
                  style={{
                    minHeight: '44px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(2, 132, 199, 0.2)',
                  }}
                >
                  <CreditCard size={16} />
                  <span>{l('AddPayment', 'Ödeme Al')}</span>
                </button>

                <button
                  type="button"
                  disabled={!isReadyToClose || isActionLoading}
                  onClick={handleCloseOrder}
                  data-testid="close-order-btn"
                  style={{
                    minHeight: '44px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: isReadyToClose ? '#059669' : '#cbd5e1',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    cursor: isReadyToClose ? 'pointer' : 'not-allowed',
                    boxShadow: isReadyToClose ? '0 2px 6px rgba(5, 150, 105, 0.25)' : 'none',
                  }}
                >
                  {isActionLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  <span>{l('CloseOrder', 'Siparişi Kapat')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCancelOrderModalOpen(true)}
                  data-testid="cancel-order-btn"
                  style={{
                    minHeight: '34px',
                    borderRadius: '8px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#ffffff',
                    color: '#dc2626',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Trash2 size={13} />
                  <span>{l('CancelOrder', 'Siparişi İptal Et')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Alınan Ödemeler Listesi */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            <h4 style={{ fontSize: '0.9rem', fontWeight: 800, margin: '0 0 0.75rem 0', color: '#0f172a' }}>
              {l('PaymentsList', 'Alınan Ödemeler')}
            </h4>

            {(!order?.payments || order.payments.length === 0) ? (
              <div style={{ fontSize: '0.8rem', color: '#94a3b8', textAlign: 'center', padding: '1rem 0' }}>
                {l('NoPaymentsYet', 'Henüz ödeme alınmadı.')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {order.payments.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        {getPaymentTypeName(p.type ?? p.paymentType ?? PaymentType.Cash)}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                        {p.paidAt ? new Date(p.paidAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''}
                        {p.tip && p.tip > 0 ? ` • Bahşiş: +${p.tip.toFixed(2)} ₺` : ''}
                      </div>
                    </div>

                    <span style={{ fontWeight: 800, color: '#047857' }}>
                      {p.amount.toFixed(2)} ₺
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          MODAL 1: Servis Bağlamını Değiştir (Service Context)
         ══════════════════════════════════════════════════════ */}
      {isServiceContextModalOpen && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '440px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                {l('ChangeServiceContext', 'Servis Bağlamını Değiştir')}
              </h3>
              <button
                type="button"
                onClick={() => setIsServiceContextModalOpen(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.4rem' }}>
                  {l('ServiceType', 'Servis Türü')}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.35rem' }}>
                  <button
                    type="button"
                    onClick={() => setNewServiceType(ServiceType.Table)}
                    style={{
                      minHeight: '44px',
                      borderRadius: '8px',
                      border: newServiceType === ServiceType.Table ? '2px solid #059669' : '1px solid #cbd5e1',
                      backgroundColor: newServiceType === ServiceType.Table ? '#ecfdf5' : '#ffffff',
                      color: newServiceType === ServiceType.Table ? '#047857' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {l('DiningRoom', 'DiningRoom')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewServiceType(ServiceType.Takeout);
                      setNewTableId('');
                    }}
                    style={{
                      minHeight: '44px',
                      borderRadius: '8px',
                      border: newServiceType === ServiceType.Takeout ? '2px solid #0284c7' : '1px solid #cbd5e1',
                      backgroundColor: newServiceType === ServiceType.Takeout ? '#f0f9ff' : '#ffffff',
                      color: newServiceType === ServiceType.Takeout ? '#0369a1' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {l('Takeout', 'Gel-Al')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewServiceType(ServiceType.Delivery);
                      setNewTableId('');
                    }}
                    style={{
                      minHeight: '44px',
                      borderRadius: '8px',
                      border: newServiceType === ServiceType.Delivery ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                      backgroundColor: newServiceType === ServiceType.Delivery ? '#f5f3ff' : '#ffffff',
                      color: newServiceType === ServiceType.Delivery ? '#6d28d9' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {l('Delivery', 'Paket')}
                  </button>
                </div>
              </div>

              {newServiceType === ServiceType.Table && (
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.4rem' }}>
                    {l('SelectTable', 'Masa Seçimi')} <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <select
                    className="form-input"
                    value={newTableId}
                    onChange={(e) => setNewTableId(e.target.value)}
                    style={{ minHeight: '44px', width: '100%', borderRadius: '8px' }}
                  >
                    <option value="">{l('SelectEmptyTable', '-- Bir Masa Seçin --')}</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        Masa {t.number || t.tableNumber} {t.isOccupied ? '(Dolu)' : '(Boş)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsServiceContextModalOpen(false)}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isActionLoading || (newServiceType === ServiceType.Table && !newTableId)}
                onClick={() => setIsServiceContextConfirmOpen(true)}
                data-testid="save-service-context-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isActionLoading ? <Loader2 size={16} className="animate-spin" /> : l('Save', 'Kaydet')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isServiceContextConfirmOpen}
        title={l('ConfirmServiceContextChangeTitle', 'Servis Bağlamı Değişikliği')}
        message={l(
          'ConfirmServiceContextChangeMessage',
          'Servis türü veya masa değişikliği, masa doluluk durumunu da güncelleyecektir. Onaylıyor musunuz?'
        )}
        confirmText={l('Confirm', 'Onayla')}
        cancelText={l('Cancel', 'Vazgeç')}
        loading={isActionLoading}
        onConfirm={async () => {
          setIsServiceContextConfirmOpen(false);
          await handleUpdateServiceContext();
        }}
        onClose={() => setIsServiceContextConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(directDeliveryLine)}
        title={l('ConfirmDirectDeliveryTitle', 'Doğrudan Teslim Onayı')}
        message={
          <span>
            <strong>{directDeliveryLine ? getProductName(directDeliveryLine) : ''}</strong>{' '}
            {l('ConfirmDirectDeliveryMessage', 'mutfağa gönderilmeden Teslim Edildi durumuna alınacak. Onaylıyor musunuz?')}
          </span>
        }
        confirmText={l('DeliverDirectly', 'Doğrudan Teslim')}
        cancelText={l('Cancel', 'Vazgeç')}
        variant="warning"
        loading={isActionLoading}
        onConfirm={handleConfirmDirectDelivery}
        onClose={() => setDirectDeliveryLine(null)}
      />

      {/* ══════════════════════════════════════════════════════
          MODAL 2: Ürün Satırı Ekle (Add Order Line)
         ══════════════════════════════════════════════════════ */}
      {isAddLineModalOpen && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '560px',
              maxWidth: '90vw',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                {l('AddLine', 'Siparişe Ürün Satırı Ekle')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsAddLineModalOpen(false);
                  setSelectedProductToAdd(null);
                }}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Arama Kutusu */}
            <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                placeholder={l('SearchProduct', 'Ürün adı veya kodu ile ara...')}
                value={productSearchTerm}
                onChange={(e) => setProductSearchTerm(e.target.value)}
                style={{ minHeight: '40px', paddingLeft: '34px', width: '100%', borderRadius: '8px' }}
              />
            </div>

            {/* Ürün Listesi */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1rem' }}>
              {filteredProductsToAdd.map((p) => {
                const isSelected = selectedProductToAdd?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductToAdd(p)}
                    data-testid={`product-option-${p.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #059669' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#ecfdf5' : '#ffffff',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>{p.name}</div>
                    </div>
                    <span style={{ fontWeight: 800, color: '#059669', fontSize: '0.9rem' }}>
                      {typeof p.price === 'number' ? `${p.price.toFixed(2)} ₺` : '0.00 ₺'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Seçili Ürün ve Miktar */}
            {selectedProductToAdd && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: '8px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>{selectedProductToAdd.name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {selectedProductToAdd.price.toFixed(2)} ₺ × {addLineQuantity} ={' '}
                    <strong style={{ color: '#059669' }}>{(selectedProductToAdd.price * addLineQuantity).toFixed(2)} ₺</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={() => setAddLineQuantity((q) => Math.max(1, q - 1))}
                    style={{ width: '32px', height: '32px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff', cursor: 'pointer' }}
                  >
                    -
                  </button>
                  <span style={{ fontWeight: 800, minWidth: '24px', textAlign: 'center' }}>{addLineQuantity}</span>
                  <button
                    type="button"
                    onClick={() => setAddLineQuantity((q) => q + 1)}
                    style={{ width: '32px', height: '32px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff', cursor: 'pointer' }}
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsAddLineModalOpen(false);
                  setSelectedProductToAdd(null);
                }}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={!selectedProductToAdd || isActionLoading}
                onClick={handleAddLineToOrder}
                data-testid="submit-add-line-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: selectedProductToAdd ? 'pointer' : 'not-allowed',
                }}
              >
                {isActionLoading ? <Loader2 size={16} className="animate-spin" /> : l('Add', 'Ekle')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL 3: Zayi Kaydet (Waste Order Line)
         ══════════════════════════════════════════════════════ */}
      {wasteModalLine && (
        <Drawer
          isOpen
          onClose={() => setWasteModalLine(null)}
          title={l('WasteLine', 'Zayi Kaydet')}
          subtitle={getProductName(wasteModalLine)}
          icon={AlertOctagon}
          widthClass="max-w-md"
          footer={(
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary min-h-11" onClick={() => setWasteModalLine(null)}>
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isActionLoading}
                onClick={handleWasteLine}
                data-testid="submit-waste-line-btn"
                className="btn min-h-11 bg-rose-600 text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isActionLoading ? <Loader2 size={16} className="animate-spin" /> : l('Save', 'Zayi Kaydet')}
              </button>
            </div>
          )}
        >
          <div className="space-y-5">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div className="flex gap-2 font-semibold"><AlertTriangle size={17} className="mt-0.5 shrink-0" />{l('WasteImpactTitle', 'Stok ve maliyet etkisi')}</div>
              <p className="mt-1 text-xs leading-5 text-amber-800">{l('WasteImpactDetail', 'Bu işlem ilgili stok ve maliyet kayıtlarını etkileyebilir.')}</p>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{l('WasteReason', 'Zayi Nedeni')}</label>
              <select className="form-input min-h-11 w-full rounded-lg" value={wasteReason} onChange={(e) => setWasteReason(Number(e.target.value) as WasteReason)}>
                <option value={WasteReason.Dropped}>{l('WasteReasonDropped', 'Düşürüldü')}</option>
                <option value={WasteReason.WrongOrder}>{l('WasteReasonWrongOrder', 'Yanlış Sipariş')}</option>
                <option value={WasteReason.CustomerReturn}>{l('WasteReasonCustomerReturn', 'Müşteri İadesi')}</option>
                <option value={WasteReason.CookingError}>{l('WasteReasonCookingError', 'Pişirme Hatası')}</option>
                <option value={WasteReason.ExpiredOrSpoiled}>{l('WasteReasonExpiredOrSpoiled', 'Son Kullanma / Bozulma')}</option>
                <option value={WasteReason.Other}>{l('WasteReasonOther', 'Diğer')}</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">{l('Notes', 'Açıklama Notu')}</label>
              <textarea className="form-input w-full rounded-lg p-3" rows={3} value={wasteNote} onChange={(e) => setWasteNote(e.target.value)} placeholder={l('WasteNotePlaceholder', 'Detaylı not ekleyin...')} />
            </div>
          </div>
        </Drawer>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL 4: Siparişi İptal Et (Cancel Order)
         ══════════════════════════════════════════════════════ */}
      {isCancelOrderModalOpen && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '440px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#991b1b' }}>
              {l('CancelOrder', 'Siparişi İptal Et')}
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              {l('ConfirmCancelOrder', 'Bu siparişi iptal etmek istediğinize emin misiniz?')}
            </p>

            {linesByGroup.kitchenLines.length + linesByGroup.readyLines.length + linesByGroup.deliveredLines.length > 0 && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={17} />{l('CancelOrderImpactTitle', 'İptal etkisi')}</div>
                <p className="mt-1 text-xs leading-5 text-amber-800">{l('CancelOrderImpactDetail', 'Mutfağa gönderilmiş satırlar zayi olarak kaydedilecek; yeni satırlar iptal edilecektir.')}</p>
              </div>
            )}

            {linesByGroup.kitchenLines.length + linesByGroup.readyLines.length + linesByGroup.deliveredLines.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  {l('WasteReason', 'Zayi Nedeni')}
                </label>
                <select
                  className="form-input"
                  value={cancelWasteReason}
                  onChange={(event) => setCancelWasteReason(event.target.value === '' ? '' : Number(event.target.value) as WasteReason)}
                  style={{ minHeight: '40px', width: '100%', borderRadius: '8px' }}
                >
                  <option value="">{l('SelectWasteReason', 'Zayi nedeni seçin')}</option>
                  <option value={WasteReason.Dropped}>{l('WasteReasonDropped', 'Düşürüldü')}</option>
                  <option value={WasteReason.WrongOrder}>{l('WasteReasonWrongOrder', 'Yanlış Sipariş')}</option>
                  <option value={WasteReason.CustomerReturn}>{l('WasteReasonCustomerReturn', 'Müşteri İadesi')}</option>
                  <option value={WasteReason.CookingError}>{l('WasteReasonCookingError', 'Pişirme Hatası')}</option>
                  <option value={WasteReason.ExpiredOrSpoiled}>{l('WasteReasonExpiredOrSpoiled', 'Son Kullanma / Bozulma')}</option>
                  <option value={WasteReason.Other}>{l('WasteReasonOther', 'Diğer')}</option>
                </select>
              </div>
            )}

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                {l('Reason', 'İptal Nedeni')}
              </label>
              <textarea
                className="form-input"
                rows={2}
                value={cancelOrderNote}
                onChange={(e) => setCancelOrderNote(e.target.value)}
                placeholder="İptal gerekçesi..."
                style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsCancelOrderModalOpen(false)}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isActionLoading}
                onClick={handleCancelOrder}
                data-testid="submit-cancel-order-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isActionLoading ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'İptal Et')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          DRAWER: Ödeme & Tahsilat (Payment Drawer)
         ══════════════════════════════════════════════════════ */}
      {isPaymentDrawerOpen && order && (
        <PaymentDrawer
          isOpen={isPaymentDrawerOpen}
          order={order}
          onClose={() => setIsPaymentDrawerOpen(false)}
          onPaymentAdded={(updatedOrder) => {
            setOrder(updatedOrder);
          }}
          onOrderClosed={(closedOrder) => {
            setOrder(closedOrder);
            setIsPaymentDrawerOpen(false);
          }}
        />
      )}

      {recipeDetailsLine && (
        <RecipeDetailsModal
          open
          onOpenChange={(open) => !open && setRecipeDetailsLine(null)}
          productVariantId={recipeDetailsLine.productVariantId}
          productName={getProductName(recipeDetailsLine)}
          lineQuantity={recipeDetailsLine.quantity}
          organizationUnitId={order?.organizationUnitId}
          stockMode={recipeDetailsLine.stockMode}
        />
      )}
    </div>
  );
};

export default OrderDetailView;
