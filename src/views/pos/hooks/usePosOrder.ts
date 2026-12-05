import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocalization } from '../../../context/AbpContext';
import {
  orderService,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  SalesChannel,
  type ProductLookupDto,
  type TableDto,
  type OrderDto,
  type OrderLineDto,
  type OrderLineModifierSelectionDto,
} from '../../../api/services';
import {
  type ActiveOrder,
  type OrderItem,
  DEFAULT_DRAFT_ID,
  parseInitialServiceType,
} from '../types';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface UsePosOrderProps {
  currentOuId?: string;
  products: ProductLookupDto[];
  tables: TableDto[];
  showNotification: (message: string, type?: 'success' | 'error' | 'info') => void;
  onRequestVoidLine?: (item: OrderItem) => void;
}

export function usePosOrder({
  currentOuId,
  products,
  tables,
  showNotification,
  onRequestVoidLine,
}: UsePosOrderProps) {
  const { l } = useLocalization();
  const localize = l;

  // Active / Draft Orders State
  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>(() => {
    const initialType = parseInitialServiceType();
    return [
      {
        id: DEFAULT_DRAFT_ID,
        isDraft: true,
        orderNumber: '#TASLAK-1',
        serviceType: initialType,
        tableId: undefined,
        totalAmount: 0,
        paidAmount: 0,
        remainingAmount: 0,
        payments: [],
        items: [],
        status: OrderStatus.Open,
        creationTime: new Date().toISOString(),
      },
    ];
  });
  const [selectedOrderId, setSelectedOrderId] = useState<string>(DEFAULT_DRAFT_ID);

  // Filter & Service States
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceType>(() => parseInitialServiceType());
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [selectedSalesChannel, setSelectedSalesChannel] = useState<SalesChannel>(SalesChannel.InStore);

  // Row-level addition debounce/loading state
  const [addingProductIds, setAddingProductIds] = useState<Set<string>>(new Set());
  const addingProductIdsRef = useRef<Set<string>>(new Set());
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Service Context Change Confirmation State
  const [pendingServiceContext, setPendingServiceContext] = useState<{
    serviceType: ServiceType;
    tableId?: string;
  } | null>(null);

  // Active Order Helper
  const currentOrder = useMemo(() => {
    return activeOrders.find((a) => a.id === selectedOrderId) || activeOrders[0];
  }, [activeOrders, selectedOrderId]);

  // Synchronize local serviceType and tableId when active order changes
  useEffect(() => {
    if (currentOrder) {
      setSelectedServiceType(currentOrder.serviceType);
      setSelectedTableId(currentOrder.tableId || '');
      setSelectedSalesChannel(currentOrder.salesChannel ?? SalesChannel.InStore);
    }
  }, [currentOrder?.id]);

  // Fetch Open Orders from Backend and sync with ActiveOrders
  const fetchOrders = useCallback(async (currentProducts?: ProductLookupDto[], currentTables?: TableDto[]) => {
    if (!currentOuId) return;
    try {
      const ordsRes = await orderService.getList({ status: OrderStatus.Open, maxResultCount: 50 });
      const prodsList = currentProducts || products;
      const tablesList = currentTables || tables;

      const openOrdersMapped: ActiveOrder[] = (ordsRes.items || []).map((o: OrderDto) => {
        const rawLines = o.lines || (o as any).OrderLines || [];
        const items: OrderItem[] = rawLines.map((l: OrderLineDto) => ({
          id: l.id,
          productVariantId: l.productVariantId,
          name: prodsList.find((product) => product.id === l.productVariantId)?.name || localize('Product', 'Ürün'),
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          totalPrice: l.lineTotal || l.unitPrice * l.quantity,
          lineTotal: l.lineTotal || l.unitPrice * l.quantity,
          status: l.status,
          modifierChargeAmount: l.modifierChargeAmount,
          selectedModifiers: l.selectedModifiers,
          discountAmount: l.discountAmount,
          campaignId: l.campaignId,
          taxRate: l.taxRate,
          taxAmount: l.taxAmount,
          firedAt: l.firedAt,
          stockMode: prodsList.find((product) => product.id === l.productVariantId)?.stockMode,
          notes: l.wasteReason != null ? String(l.wasteReason) : undefined,
        }));

        const paid = getOrderPaidAmount(o);
        const remaining = getOrderRemainingAmount(o);

        return {
          id: o.id,
          isDraft: false,
          orderNumber: o.orderNumber,
          serviceType: o.serviceType,
          tableId: o.tableId,
          tableNumber: o.tableNumber || tablesList.find((t: TableDto) => t.id === o.tableId)?.number,
          totalAmount: o.totalAmount,
          paidAmount: paid,
          remainingAmount: remaining,
          payments: o.payments ?? [],
          items,
          status: o.status,
          creationTime: o.creationTime,
          salesChannel: o.salesChannel,
        };
      });

      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const urlOrderId = urlParams?.get('orderId');

      setActiveOrders((prev) => {
        const drafts = prev.filter((o) => o.isDraft && (o.items.length > 0 || o.id !== DEFAULT_DRAFT_ID));

        if (drafts.length === 0 && openOrdersMapped.length === 0) {
          const defaultDraft = prev.find((o) => o.id === DEFAULT_DRAFT_ID);
          return [
            defaultDraft || {
              id: DEFAULT_DRAFT_ID,
              isDraft: true,
              orderNumber: '#TASLAK-1',
              serviceType: parseInitialServiceType(),
              tableId: undefined,
              totalAmount: 0,
              paidAmount: 0,
              remainingAmount: 0,
              payments: [],
              items: [],
              status: OrderStatus.Open,
              creationTime: new Date().toISOString(),
            },
          ];
        }
        return [...drafts, ...openOrdersMapped];
      });

      setSelectedOrderId((prev) => {
        if (urlOrderId && openOrdersMapped.some((o) => o.id === urlOrderId)) {
          return urlOrderId;
        }

        const hasCurrentInBackend = openOrdersMapped.some((o) => o.id === prev);
        const isCurrentDraft = prev.startsWith('draft-');

        if (hasCurrentInBackend) {
          return prev;
        }

        if (isCurrentDraft) {
          if (prev !== DEFAULT_DRAFT_ID || openOrdersMapped.length === 0) {
            return prev;
          }
        }

        if (openOrdersMapped.length > 0) {
          return openOrdersMapped[0].id;
        }
        return DEFAULT_DRAFT_ID;
      });
    } catch (err) {
      const parsed = parseApiError(err, localize('OrdersLoadFailed', 'Açık siparişler yüklenemedi.'));
      showNotification(parsed.message, 'error');
    }
  }, [currentOuId, products, tables, localize, showNotification]);

  // Yeni Taslak Adisyon Açma
  const handleAddNewDraftOrder = () => {
    const draftId = `draft-${Date.now()}`;
    const newDraft: ActiveOrder = {
      id: draftId,
      isDraft: true,
      orderNumber: `#TASLAK-${Math.floor(1000 + Math.random() * 9000)}`,
      serviceType: ServiceType.Table,
      tableId: undefined,
      totalAmount: 0,
      paidAmount: 0,
      remainingAmount: 0,
      payments: [],
      items: [],
      status: OrderStatus.Open,
      creationTime: new Date().toISOString(),
      salesChannel: SalesChannel.InStore,
    };

    setActiveOrders((prev) => [newDraft, ...prev]);
    setSelectedOrderId(draftId);
    setSelectedServiceType(ServiceType.Table);
    setSelectedTableId('');
    setSelectedSalesChannel(SalesChannel.InStore);
    showNotification(l('NewDraftOpened', 'Yeni taslak sipariş açıldı.'), 'info');
  };

  const handleSelectOpenOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    const target = activeOrders.find((o) => o.id === orderId);
    if (target) {
      setSelectedServiceType(target.serviceType);
      setSelectedTableId(target.tableId || '');
    }
  };

  // Servis Türü Değiştirme
  const handleRequestServiceTypeChange = (newType: ServiceType) => {
    if (!currentOrder) return;
    if (selectedServiceType === newType) return;

    const newTblId = newType === ServiceType.Table ? selectedTableId : undefined;

    if (!currentOrder.isDraft) {
      setPendingServiceContext({ serviceType: newType, tableId: newTblId });
    } else {
      setSelectedServiceType(newType);
      if (newType !== ServiceType.Table) setSelectedTableId('');
      setActiveOrders((prev) =>
        prev.map((o) =>
          o.id === currentOrder.id
            ? { ...o, serviceType: newType, tableId: newType === ServiceType.Table ? o.tableId : undefined }
            : o
        )
      );
    }
  };

  // Masa Değiştirme
  const handleRequestTableChange = (newTblId: string) => {
    if (!currentOrder) return;
    if (selectedTableId === newTblId) return;

    if (!currentOrder.isDraft) {
      setPendingServiceContext({ serviceType: ServiceType.Table, tableId: newTblId });
    } else {
      setSelectedTableId(newTblId);
      const tblObj = tables.find((t) => t.id === newTblId);
      setActiveOrders((prev) =>
        prev.map((o) =>
          o.id === currentOrder.id
            ? { ...o, tableId: newTblId, tableNumber: tblObj ? tblObj.number : undefined }
            : o
        )
      );
    }
  };

  // Servis Bağlamı Değişimini Onayla (PUT /api/order/orders/{id}/service-context)
  const handleConfirmServiceContextChange = async () => {
    if (!currentOrder || !pendingServiceContext || currentOrder.isDraft) {
      setPendingServiceContext(null);
      return;
    }

    setIsProcessingAction(true);
    try {
      const updated = await orderService.updateServiceContext(currentOrder.id, {
        serviceType: pendingServiceContext.serviceType,
        tableId: pendingServiceContext.serviceType === ServiceType.Table ? pendingServiceContext.tableId : undefined,
      });

      setSelectedServiceType(updated.serviceType);
      setSelectedTableId(updated.tableId || '');

      await fetchOrders();
      showNotification(l('ServiceContextUpdatedSucc', 'Servis bağlamı başarıyla güncellendi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Servis bağlamı değiştirilemedi.'), 'error');
    } finally {
      setIsProcessingAction(false);
      setPendingServiceContext(null);
    }
  };

  // Sepete Ürün Ekleme (Taslak ise lokale, backend siparişi ise API'ye)
  const handleAddProductToCart = async (
    product: ProductLookupDto,
    selectedModifierOptionIds: string[] = [],
    selectedModifiers: OrderLineModifierSelectionDto[] = [],
    qtyToAdd: number = 1
  ): Promise<boolean> => {
    if (!currentOrder || addingProductIdsRef.current.has(product.id)) return false;

    addingProductIdsRef.current.add(product.id);
    setAddingProductIds((prev) => new Set(prev).add(product.id));

    try {
      const extraCharge = selectedModifiers.reduce((s, m) => s + (m.extraCharge || 0), 0);
      const unitPrice = product.price + extraCharge;

      if (currentOrder.isDraft) {
        setActiveOrders((prev) =>
          prev.map((o) => {
            if (o.id !== currentOrder.id) return o;
            const modKey = [...selectedModifierOptionIds].sort().join(',');
            const existingIdx = o.items.findIndex(
              (i) =>
                i.productVariantId === product.id &&
                i.status === OrderLineStatus.New &&
                (i.selectedModifierOptionIds || []).sort().join(',') === modKey
            );
            let updatedItems: OrderItem[];
            if (existingIdx > -1) {
              updatedItems = [...o.items];
              const item = updatedItems[existingIdx];
              const newQty = item.quantity + qtyToAdd;
              updatedItems[existingIdx] = {
                ...item,
                quantity: newQty,
                lineTotal: item.unitPrice * newQty,
                totalPrice: item.unitPrice * newQty,
              };
            } else {
              const newItem: OrderItem = {
                productVariantId: product.id,
                name: product.name,
                unitPrice: unitPrice,
                quantity: qtyToAdd,
                lineTotal: unitPrice * qtyToAdd,
                totalPrice: unitPrice * qtyToAdd,
                status: OrderLineStatus.New,
                modifierChargeAmount: extraCharge,
                selectedModifiers,
                selectedModifierOptionIds,
              };
              updatedItems = [...o.items, newItem];
            }
            const newTotal = updatedItems.reduce((s, i) => s + (i.lineTotal || 0), 0);
            return {
              ...o,
              items: updatedItems,
              totalAmount: newTotal,
              remainingAmount: newTotal - (o.paidAmount || 0),
            };
          })
        );
        return true;
      } else {
        const updated = await orderService.addLine(currentOrder.id, {
          productVariantId: product.id,
          quantity: qtyToAdd,
          selectedModifierOptionIds,
        });

        const rawLines = updated.lines || (updated as any).OrderLines || [];
        const items: OrderItem[] = rawLines.map((l: OrderLineDto) => ({
          id: l.id,
          productVariantId: l.productVariantId,
          name: products.find((p) => p.id === l.productVariantId)?.name || localize('Product', 'Ürün'),
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          totalPrice: l.lineTotal || l.unitPrice * l.quantity,
          lineTotal: l.lineTotal || l.unitPrice * l.quantity,
          status: l.status,
          modifierChargeAmount: l.modifierChargeAmount,
          selectedModifiers: l.selectedModifiers,
          discountAmount: l.discountAmount,
          campaignId: l.campaignId,
          taxRate: l.taxRate,
          taxAmount: l.taxAmount,
          firedAt: l.firedAt,
          stockMode: products.find((prod) => prod.id === l.productVariantId)?.stockMode,
        }));

        setActiveOrders((prev) =>
          prev.map((o) =>
            o.id === currentOrder.id
              ? {
                  ...o,
                  items,
                  totalAmount: updated.totalAmount,
                  paidAmount: getOrderPaidAmount(updated),
                  remainingAmount: getOrderRemainingAmount(updated),
                }
              : o
          )
        );
        return true;
      }
    } catch (err: any) {
      const code = err?.response?.data?.error?.code || err?.response?.data?.code || err?.code;
      const modifierErrorMessages: Record<string, string> = {
        ProductNotAvailableOnActiveMenu: l('ProductNotAvailableOnActiveMenu', 'Ürün aktif menüde satışa açık değil.'),
        RequiredModifierGroupNotSelected: l('SelectFromRequiredModifierGroup', 'Zorunlu modifier grubundan seçim yapın.'),
        MultipleOptionsSelectedForSingleSelectGroup: l('OnlyOneOptionSelectableInSingleChoiceGroup', 'Tek seçimli modifier grubunda yalnız bir seçenek seçilebilir.'),
        ModifierOptionInactive: l('ModifierOptionInactive', 'Seçilen modifier seçeneği artık aktif değil.'),
        ModifierOptionNotApplicableToProduct: l('SelectedModifierDoesNot', 'Seçilen modifier bu ürüne ait değil.'),
      };
      const message = modifierErrorMessages[code] || err?.message || l('OperationFailed', 'Ürün eklenemedi.');
      showNotification(message, 'error');
      return false;
    } finally {
      addingProductIdsRef.current.delete(product.id);
      setAddingProductIds((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }
  };

  // Miktar Değiştirme
  const handleQuantityChange = async (item: OrderItem, newQty: number) => {
    if (!currentOrder) return;
    if (newQty <= 0) {
      handleRemoveOrVoidLine(item);
      return;
    }

    if (currentOrder.isDraft || !item.id) {
      setActiveOrders((prev) =>
        prev.map((o) => {
          if (o.id !== currentOrder.id) return o;
          const updatedItems = o.items.map((i) =>
            i === item || (i.productVariantId === item.productVariantId && i.status === OrderLineStatus.New)
              ? { ...i, quantity: newQty, lineTotal: i.unitPrice * newQty, totalPrice: i.unitPrice * newQty }
              : i
          );
          const newTotal = updatedItems.reduce((s, i) => s + (i.lineTotal || 0), 0);
          return { ...o, items: updatedItems, totalAmount: newTotal, remainingAmount: newTotal - (o.paidAmount || 0) };
        })
      );
    }
  };

  // Taslaktan Sil veya Açık Sipariş Satırını İptale Yönlendir
  const handleRemoveOrVoidLine = async (item: OrderItem) => {
    if (!currentOrder) return;

    if (currentOrder.isDraft || !item.id) {
      setActiveOrders((prev) =>
        prev.map((o) => {
          if (o.id !== currentOrder.id) return o;
          const updatedItems = o.items.filter((i) => i !== item);
          const newTotal = updatedItems.reduce((s, i) => s + (i.lineTotal || 0), 0);
          return { ...o, items: updatedItems, totalAmount: newTotal, remainingAmount: newTotal - (o.paidAmount || 0) };
        })
      );
      showNotification(l('LineRemoved', 'Ürün sepetten çıkarıldı.'), 'info');
    } else {
      onRequestVoidLine?.(item);
    }
  };

  return {
    activeOrders,
    setActiveOrders,
    selectedOrderId,
    setSelectedOrderId,
    currentOrder,
    selectedServiceType,
    setSelectedServiceType,
    selectedTableId,
    setSelectedTableId,
    selectedSalesChannel,
    setSelectedSalesChannel,
    addingProductIds,
    isProcessingAction,
    setIsProcessingAction,
    pendingServiceContext,
    setPendingServiceContext,
    fetchOrders,
    handleAddNewDraftOrder,
    handleSelectOpenOrder,
    handleRequestServiceTypeChange,
    handleRequestTableChange,
    handleConfirmServiceContextChange,
    handleAddProductToCart,
    handleQuantityChange,
    handleRemoveOrVoidLine,
  };
}

export default usePosOrder;
