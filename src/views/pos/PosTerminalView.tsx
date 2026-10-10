import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import PaymentDrawer from '../../components/pos/PaymentDrawer';
import {
  categoryService,
  productService,
  tableService,
  orderService,
  OrderStatus,
  OrderLineStatus,
  SalesChannel,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  type CategoryDto,
  type ProductLookupDto,
  type TableDto,
  type OrderDto,
  type OrderLineDto,
} from '../../api/services';
import {
  type OrderItem,
  type ActiveOrder,
  DEFAULT_DRAFT_ID,
  requiresKitchenPreparation,
  parseInitialServiceType,
} from './types';
import { usePosCatalog } from './hooks/usePosCatalog';
import { usePosOrder } from './hooks/usePosOrder';
import { usePosActions } from './hooks/usePosActions';
import PosOpenOrders from './components/PosOpenOrders';
import PosTicketPanel from './components/PosTicketPanel';
import PosProductGrid from './components/PosProductGrid';
import PosModals from './components/PosModals';

export { type OrderItem, type ActiveOrder };

export const PosTerminalView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected, currentOuId } = useRestaurant();

  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // 1. Order Hook (state & cart management)
  const [products, setProducts] = useState<ProductLookupDto[]>([]);
  const [tables, setTables] = useState<TableDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const orderHook = usePosOrder({
    currentOuId,
    products,
    tables,
    showNotification,
    onRequestVoidLine: (item) => actionsHook.setVoidModalItem(item),
  });

  // 2. Fetch full POS data
  const fetchPosData = useCallback(async () => {
    if (!currentOuId) return;
    setIsLoading(true);
    try {
      const [catsRes, prodsRes, tblsRes, ordsRes] = await Promise.all([
        categoryService.getList().catch(() => []),
        productService.getAvailableProducts(currentOuId, {
          maxResultCount: 500,
          isActive: true,
          categoryId: catalogHook?.selectedCategoryId || undefined,
          salesChannel: orderHook.selectedSalesChannel,
        }).catch(() => ({ items: [], totalCount: 0 })),
        tableService.getList().catch(() => []),
        orderService.getList({ status: OrderStatus.Open, maxResultCount: 50 }).catch(() => ({ items: [], totalCount: 0 })),
      ]);

      const fetchedCategories = Array.isArray(catsRes) ? catsRes : [];
      const fetchedProducts = prodsRes && Array.isArray(prodsRes.items) ? prodsRes.items : [];
      const fetchedTables = Array.isArray(tblsRes) ? tblsRes : [];

      setCategories(fetchedCategories);
      setProducts(fetchedProducts);
      setTables(fetchedTables);

      // Map backend open orders to ActiveOrder
      const openOrdersMapped: ActiveOrder[] = (ordsRes.items || []).map((o: OrderDto) => {
        const rawLines = o.lines || (o as any).OrderLines || [];
        const items: OrderItem[] = rawLines.map((line: OrderLineDto) => ({
          id: line.id,
          productVariantId: line.productVariantId,
          name: fetchedProducts.find((p) => p.id === line.productVariantId)?.name || l('Product', 'Ürün'),
          unitPrice: line.unitPrice,
          quantity: line.quantity,
          totalPrice: line.lineTotal || line.unitPrice * line.quantity,
          lineTotal: line.lineTotal || line.unitPrice * line.quantity,
          status: line.status,
          modifierChargeAmount: line.modifierChargeAmount,
          selectedModifiers: line.selectedModifiers,
          discountAmount: line.discountAmount,
          campaignId: line.campaignId,
          taxRate: line.taxRate,
          taxAmount: line.taxAmount,
          firedAt: line.firedAt,
          stockMode: fetchedProducts.find((p) => p.id === line.productVariantId)?.stockMode,
          notes: line.wasteReason != null ? String(line.wasteReason) : undefined,
        }));

        return {
          id: o.id,
          isDraft: false,
          orderNumber: o.orderNumber,
          serviceType: o.serviceType,
          tableId: o.tableId,
          tableNumber: o.tableNumber || fetchedTables.find((t) => t.id === o.tableId)?.number,
          totalAmount: o.totalAmount,
          paidAmount: getOrderPaidAmount(o),
          remainingAmount: getOrderRemainingAmount(o),
          payments: o.payments ?? [],
          items,
          status: o.status,
          creationTime: o.creationTime,
          salesChannel: o.salesChannel,
        };
      });

      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const urlOrderId = urlParams?.get('orderId');

      orderHook.setActiveOrders((prev) => {
        const drafts = prev.filter((o) => o.isDraft && (o.items.length > 0 || o.id !== DEFAULT_DRAFT_ID));
        if (drafts.length === 0 && openOrdersMapped.length === 0) {
          return [
            {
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

      orderHook.setSelectedOrderId((prev) => {
        if (urlOrderId && openOrdersMapped.some((o) => o.id === urlOrderId)) return urlOrderId;
        const hasCurrentInBackend = openOrdersMapped.some((o) => o.id === prev);
        const isCurrentDraft = prev.startsWith('draft-');
        if (hasCurrentInBackend) return prev;
        if (isCurrentDraft && (prev !== DEFAULT_DRAFT_ID || openOrdersMapped.length === 0)) return prev;
        if (openOrdersMapped.length > 0) return openOrdersMapped[0].id;
        return DEFAULT_DRAFT_ID;
      });
    } catch {
      showNotification(l('DataLoadFailed', 'POS verileri yüklenemedi.'), 'error');
    } finally {
      setIsLoading(false);
    }
  }, [currentOuId, l, showNotification, orderHook.selectedSalesChannel]);

  useEffect(() => {
    if (isBranchSelected) {
      void fetchPosData();
    }
  }, [isBranchSelected, fetchPosData]);

  // 3. Catalog Hook (search, category drawer, barcode scanner, modifier popups)
  const catalogHook = usePosCatalog({
    currentOuId,
    isBranchSelected,
    selectedSalesChannel: orderHook.selectedSalesChannel,
    showNotification,
    onAddToCart: (prod, optIds, mods, qty) => orderHook.handleAddProductToCart(prod, optIds, mods, qty),
    hasCurrentOrder: Boolean(orderHook.currentOrder),
  });

  // 4. Actions Hook (fire to kitchen, comp, waste, void, create order from draft, direct delivery)
  const actionsHook = usePosActions({
    currentOrder: orderHook.currentOrder,
    selectedServiceType: orderHook.selectedServiceType,
    selectedTableId: orderHook.selectedTableId,
    selectedSalesChannel: orderHook.selectedSalesChannel,
    fetchPosData,
    showNotification,
    setSelectedOrderId: orderHook.setSelectedOrderId,
  });

  // 5. Payment Drawer DTO Memo
  const orderDtoForDrawer: OrderDto | null = useMemo(() => {
    const ord = orderHook.currentOrder;
    if (!ord || ord.isDraft) return null;
    return {
      id: ord.id,
      orderNumber: ord.orderNumber,
      organizationUnitId: currentOuId || '',
      tableId: ord.tableId,
      tableNumber: ord.tableNumber,
      serviceType: ord.serviceType,
      status: ord.status,
      totalAmount: ord.totalAmount,
      totalTaxAmount: 0,
      salesChannel: ord.salesChannel ?? SalesChannel.InStore,
      paidAmount: ord.paidAmount || 0,
      remainingAmount: ord.remainingAmount || 0,
      lines: ord.items.map((i) => ({
        id: i.id || 0,
        productVariantId: i.productVariantId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal || i.unitPrice * i.quantity,
        modifierChargeAmount: i.modifierChargeAmount || 0,
        selectedModifiers: i.selectedModifiers || [],
        unitCost: null,
        discountAmount: i.discountAmount || 0,
        campaignId: i.campaignId || null,
        taxRate: i.taxRate || 0,
        taxAmount: i.taxAmount || 0,
        status: i.status,
      })),
      payments: ord.payments,
      creationTime: ord.creationTime || new Date().toISOString(),
    };
  }, [orderHook.currentOrder, currentOuId]);

  const hasNewLinesToFire = useMemo(() => {
    const ord = orderHook.currentOrder;
    if (!ord || ord.isDraft) return false;
    return ord.items.some((i) => i.status === OrderLineStatus.New && requiresKitchenPreparation(i.stockMode));
  }, [orderHook.currentOrder]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('PosTerminal', 'Hızlı Satış POS')} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: 'calc(100vh - 85px)' }}>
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
            <Sparkles size={18} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Katalog Bayatlığı Uyarısı */}
      {catalogHook.isCatalogStale && (
        <div
          data-testid="pos-catalog-stale-alert"
          style={{
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '12px',
            padding: '0.6rem 1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            color: '#92400e',
            fontSize: '0.8rem',
            fontWeight: 600,
            boxShadow: '0 1px 3px rgba(245, 158, 11, 0.1)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} color="#d97706" style={{ flexShrink: 0 }} />
            <span>
              {l(
                'CatalogStaleWarning',
                'Katalog güncel değil: Fiyat ve ürün bilgileri son indirilen şube kopyasından uygulanmaktadır. Satış kesintisiz devam eder.'
              )}
            </span>
          </div>
          {catalogHook.catalogAgeSeconds !== null && catalogHook.catalogAgeSeconds > 0 && (
            <span style={{ fontSize: '0.72rem', color: '#b45309', whiteSpace: 'nowrap' }}>
              {l('CatalogAge', 'Katalog Yaşı')}: {Math.floor(catalogHook.catalogAgeSeconds / 3600)} sa
            </span>
          )}
        </div>
      )}

      {/* 1. ÜST YATAY ŞERİT (OPEN ORDERS RIBBON) */}
      <PosOpenOrders
        activeOrders={orderHook.activeOrders}
        selectedOrderId={orderHook.selectedOrderId}
        onSelectOrder={orderHook.handleSelectOpenOrder}
        onNewDraftOrder={orderHook.handleAddNewDraftOrder}
      />

      {/* 2. ÜÇ PANELLİ ÇALIŞMA ALANI */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: catalogHook.isCategoryDrawerOpen ? '440px minmax(0, 1fr) 220px' : '440px minmax(0, 1fr)',
          gap: '0.85rem',
          minHeight: 0,
        }}
      >
        {/* SOL: ADİSYON / SEPET PANELİ */}
        <PosTicketPanel
          currentOrder={orderHook.currentOrder}
          selectedServiceType={orderHook.selectedServiceType}
          selectedTableId={orderHook.selectedTableId}
          selectedSalesChannel={orderHook.selectedSalesChannel}
          tables={tables}
          hasNewLinesToFire={hasNewLinesToFire}
          isProcessingAction={actionsHook.isProcessingAction}
          onRequestServiceTypeChange={orderHook.handleRequestServiceTypeChange}
          onRequestTableChange={orderHook.handleRequestTableChange}
          onSalesChannelChange={(channel) => {
            orderHook.setSelectedSalesChannel(channel);
            orderHook.setActiveOrders((prev) =>
              prev.map((o) => (o.id === orderHook.currentOrder?.id ? { ...o, salesChannel: channel } : o))
            );
          }}
          onQuantityChange={orderHook.handleQuantityChange}
          onRemoveOrVoidLine={orderHook.handleRemoveOrVoidLine}
          onMarkLineDelivered={actionsHook.handleMarkLineDelivered}
          onDirectDeliveryClick={(item) => actionsHook.setDirectDeliveryModalItem(item)}
          onCompClick={(item) => actionsHook.setCompModalItem(item)}
          onWasteClick={(item) => actionsHook.setWasteModalItem(item)}
          onCreateOrderFromDraft={actionsHook.handleCreateOrderFromDraft}
          onFireToKitchen={actionsHook.handleFireToKitchen}
          onOpenPaymentDrawer={() => actionsHook.setIsPaymentDrawerOpen(true)}
        />

        {/* ORTA & SAĞ: ÜRÜN GRİDİ VE KATEGORİ ÇEKMECESİ */}
        <PosProductGrid
          products={products}
          categories={categories}
          selectedCategoryId={catalogHook.selectedCategoryId}
          searchTerm={catalogHook.searchTerm}
          isCategoryDrawerOpen={catalogHook.isCategoryDrawerOpen}
          isDesktop={catalogHook.isDesktop}
          isLoading={isLoading}
          scannerStats={catalogHook.scannerStats}
          addingProductIds={orderHook.addingProductIds}
          onSearchChange={catalogHook.setSearchTerm}
          onSelectCategory={(catId) => {
            catalogHook.setSelectedCategoryId(catId);
            if (!catalogHook.isDesktop) catalogHook.setIsCategoryDrawerOpen(false);
          }}
          onToggleCategoryDrawer={() => catalogHook.setIsCategoryDrawerOpen((prev) => !prev)}
          onRefresh={fetchPosData}
          onProductCardClick={catalogHook.handleProductCardClick}
        />
      </div>

      {/* 3. MODALLER VE DİYALOGLAR */}
      <PosModals
        pendingServiceContext={orderHook.pendingServiceContext}
        onConfirmServiceContextChange={orderHook.handleConfirmServiceContextChange}
        onCancelServiceContextChange={() => orderHook.setPendingServiceContext(null)}
        directDeliveryModalItem={actionsHook.directDeliveryModalItem}
        isProcessingAction={actionsHook.isProcessingAction}
        onConfirmDirectDelivery={actionsHook.handleDeliverLineDirectly}
        onCancelDirectDelivery={() => actionsHook.setDirectDeliveryModalItem(null)}
        variantModalData={catalogHook.variantModalData}
        onCloseVariantModal={() => catalogHook.setVariantModalData(null)}
        onSelectVariant={catalogHook.handleProductVariantClick}
        modifierModalData={catalogHook.modifierModalData}
        modifierValidationError={catalogHook.modifierValidationError}
        isModifierModalValid={catalogHook.isModifierModalValid}
        calculatedModifierCharge={catalogHook.calculatedModifierCharge}
        onToggleModifierOption={catalogHook.handleToggleModifierOption}
        onConfirmModifierModal={catalogHook.handleConfirmModifierModal}
        onCloseModifierModal={() => catalogHook.setModifierModalData(null)}
        compModalItem={actionsHook.compModalItem}
        compReasonNote={actionsHook.compReasonNote}
        onCompReasonNoteChange={actionsHook.setCompReasonNote}
        onConfirmCompLine={actionsHook.handleConfirmCompLine}
        onCloseCompModal={() => actionsHook.setCompModalItem(null)}
        wasteModalItem={actionsHook.wasteModalItem}
        wasteReason={actionsHook.wasteReason}
        wasteNote={actionsHook.wasteNote}
        onWasteReasonChange={actionsHook.setWasteReason}
        onWasteNoteChange={actionsHook.setWasteNote}
        onConfirmWasteLine={actionsHook.handleConfirmWasteLine}
        onCloseWasteModal={() => actionsHook.setWasteModalItem(null)}
        voidModalItem={actionsHook.voidModalItem}
        voidReasonNote={actionsHook.voidReasonNote}
        onVoidReasonNoteChange={actionsHook.setVoidReasonNote}
        onConfirmVoidLine={actionsHook.handleConfirmVoidLine}
        onCloseVoidModal={() => actionsHook.setVoidModalItem(null)}
      />

      {/* 4. ÖDEME VE TAHSİLAT DRAWER'I */}
      {actionsHook.isPaymentDrawerOpen && orderDtoForDrawer && (
        <PaymentDrawer
          isOpen={actionsHook.isPaymentDrawerOpen}
          order={orderDtoForDrawer}
          onClose={() => actionsHook.setIsPaymentDrawerOpen(false)}
          onPaymentAdded={async (updatedOrder) => {
            orderHook.setActiveOrders((orders) =>
              orders.map((activeOrder) =>
                activeOrder.id === updatedOrder.id
                  ? {
                      ...activeOrder,
                      totalAmount: updatedOrder.totalAmount,
                      paidAmount: getOrderPaidAmount(updatedOrder),
                      remainingAmount: getOrderRemainingAmount(updatedOrder),
                      payments: updatedOrder.payments ?? [],
                    }
                  : activeOrder
              )
            );
            await fetchPosData();
          }}
          onOrderClosed={async () => {
            await fetchPosData();
            actionsHook.setIsPaymentDrawerOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default PosTerminalView;
