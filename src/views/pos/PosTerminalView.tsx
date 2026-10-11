import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import PaymentDrawer from '../../components/pos/PaymentDrawer';
import { OrderLineStatus, SalesChannel, getOrderPaidAmount, getOrderRemainingAmount } from '../../api/services';
import { type OrderItem, type ActiveOrder, requiresKitchenPreparation, toOrderDtoForDrawer } from './types';
import { usePosCatalog, type UsePosCatalogProps } from './hooks/usePosCatalog';
import { usePosOrder } from './hooks/usePosOrder';
import { usePosActions } from './hooks/usePosActions';
import { usePosOperationalHeader } from './hooks/usePosOperationalHeader';
import { useTouchBreakpoint } from '../../hooks/useTouchBreakpoint';
import PosOpenOrders from './components/PosOpenOrders';
import { type PosTicketPanelProps } from './components/PosTicketPanel';
import PosAlertBanner from './components/PosAlertBanner';
import PosLayoutGrid from './components/PosLayoutGrid';
import TouchNumpad from '../../components/common/TouchNumpad';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PosModals from './components/PosModals';

export { type OrderItem, type ActiveOrder };

export const PosTerminalView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected, currentOuId } = useRestaurant();
  const { isTerminal, isTablet, isPhone } = useTouchBreakpoint();

  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const [isMobileTicketOpen, setIsMobileTicketOpen] = useState(false);
  const [isDiscountPadOpen, setIsDiscountPadOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [selectedSalesChannel, setSelectedSalesChannel] = useState<SalesChannel>(SalesChannel.InStore);

  // Dairesel bağımlılığı önlemek için sepete ekleme ve sipariş kancası referansları
  const addToCartRef = useRef<UsePosCatalogProps['onAddToCart']>(async () => false);
  const orderHookFetchOrdersRef = useRef<(prods?: any[], tbls?: any[]) => Promise<void>>(async () => {});

  // 1. Katalog Kancası: Kategoriler, ürünler ve masalar tek kaynaktan yüklenir (FED-202)
  const catalogHook = usePosCatalog({
    currentOuId: currentOuId || undefined,
    isBranchSelected,
    selectedSalesChannel,
    showNotification,
    onAddToCart: (prod, optIds, mods, qty) => addToCartRef.current(prod, optIds, mods, qty),
    onCatalogLoaded: (prods, tbls) => {
      void orderHookFetchOrdersRef.current(prods, tbls);
    },
    hasCurrentOrder: true,
  });

  // 2. Sipariş Kancası: Aktif adisyon, sepet satırları ve servis tipi yönetimi
  const orderHook = usePosOrder({
    currentOuId: currentOuId || undefined,
    products: catalogHook.products,
    tables: catalogHook.tables,
    showNotification,
    onRequestVoidLine: (item) => actionsHook.setVoidModalItem(item),
  });

  addToCartRef.current = orderHook.handleAddProductToCart;
  orderHookFetchOrdersRef.current = orderHook.fetchOrders;

  // 3. Ortak POS Veri Yenileme (Katalog tek kaynak olarak önce yüklenir, ardından siparişler senkronize edilir)
  const fetchPosData = useCallback(async () => {
    const { products, tables } = await catalogHook.fetchCatalogData();
    await orderHook.fetchOrders(products, tables);
  }, [catalogHook.fetchCatalogData, orderHook.fetchOrders]);

  // 4. Aksiyon Kancası: Mutfağa ilet, ikram, zayi, iptal, doğrudan teslim
  const actionsHook = usePosActions({
    currentOrder: orderHook.currentOrder,
    selectedServiceType: orderHook.selectedServiceType,
    selectedTableId: orderHook.selectedTableId,
    selectedSalesChannel: orderHook.selectedSalesChannel,
    fetchPosData,
    showNotification,
    setSelectedOrderId: orderHook.setSelectedOrderId,
  });

  // 5. Tahsilat Çekmecesi DTO Hesaplaması
  const orderDtoForDrawer = useMemo(
    () => toOrderDtoForDrawer(orderHook.currentOrder, currentOuId || undefined),
    [orderHook.currentOrder, currentOuId]
  );

  const hasNewLinesToFire = useMemo(() => {
    const ord = orderHook.currentOrder;
    if (!ord || ord.isDraft) return false;
    return ord.items.some((i) => i.status === OrderLineStatus.New && requiresKitchenPreparation(i.stockMode));
  }, [orderHook.currentOrder]);

  // Operasyonel Üst Bar Bilgi Senkronizasyonu
  usePosOperationalHeader(orderHook.currentOrder, orderHook.selectedServiceType, catalogHook.tables);

  useEffect(() => {
    if (orderHook.currentOrder?.salesChannel !== undefined) {
      setSelectedSalesChannel(orderHook.currentOrder.salesChannel);
    }
  }, [orderHook.currentOrder?.id, orderHook.currentOrder?.salesChannel]);

  // Ticket Panel Ortak Özellikleri
  const ticketPanelProps: PosTicketPanelProps = {
    currentOrder: orderHook.currentOrder,
    selectedServiceType: orderHook.selectedServiceType,
    selectedTableId: orderHook.selectedTableId,
    selectedSalesChannel: orderHook.selectedSalesChannel,
    tables: catalogHook.tables,
    hasNewLinesToFire,
    isProcessingAction: actionsHook.isProcessingAction,
    showNotification,
    onRequestServiceTypeChange: orderHook.handleRequestServiceTypeChange,
    onRequestTableChange: orderHook.handleRequestTableChange,
    onSalesChannelChange: (channel) => {
      setSelectedSalesChannel(channel);
      orderHook.setSelectedSalesChannel(channel);
      orderHook.setActiveOrders((prev) =>
        prev.map((o) => (o.id === orderHook.currentOrder?.id ? { ...o, salesChannel: channel } : o))
      );
    },
    onQuantityChange: orderHook.handleQuantityChange,
    onRemoveOrVoidLine: orderHook.handleRemoveOrVoidLine,
    onMarkLineDelivered: actionsHook.handleMarkLineDelivered,
    onDirectDeliveryClick: (item) => actionsHook.setDirectDeliveryModalItem(item),
    onCompClick: (item) => actionsHook.setCompModalItem(item),
    onWasteClick: (item) => actionsHook.setWasteModalItem(item),
    onCreateOrderFromDraft: actionsHook.handleCreateOrderFromDraft,
    onFireToKitchen: actionsHook.handleFireToKitchen,
    onOpenPaymentDrawer: () => {
      setIsMobileTicketOpen(false);
      actionsHook.setIsPaymentDrawerOpen(true);
    },
    onCancelOrderClick: () => setIsCancelConfirmOpen(true),
    onDiscountClick: () => setIsDiscountPadOpen(true),
  };

  const totalMobileCount = useMemo(() => {
    return orderHook.currentOrder?.items.reduce((acc, i) => acc + i.quantity, 0) || 0;
  }, [orderHook.currentOrder]);

  const totalMobileAmount = orderHook.currentOrder?.totalAmount || 0;

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('PosTerminal', 'Hızlı Satış POS')} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', height: 'calc(100vh - 85px)' }}>
      <PosAlertBanner
        notification={notification}
        isCatalogStale={catalogHook.isCatalogStale}
        catalogAgeSeconds={catalogHook.catalogAgeSeconds}
      />

      {/* 1. Üst Açık Siparişler Şeridi */}
      {!isPhone && (
        <PosOpenOrders
          activeOrders={orderHook.activeOrders}
          selectedOrderId={orderHook.selectedOrderId}
          onSelectOrder={orderHook.handleSelectOpenOrder}
          onNewDraftOrder={orderHook.handleAddNewDraftOrder}
        />
      )}

      {/* 2. Kırılıma Duyarlı Çalışma Alanları */}
      <PosLayoutGrid
        isTerminal={isTerminal}
        isTablet={isTablet}
        isPhone={isPhone}
        hasPersistedOrder={Boolean(orderHook.currentOrder && !orderHook.currentOrder.isDraft)}
        ticketPanelProps={ticketPanelProps}
        productGridProps={{
          products: catalogHook.products,
          categories: catalogHook.categories,
          selectedCategoryId: catalogHook.selectedCategoryId,
          searchTerm: catalogHook.searchTerm,
          isLoading: catalogHook.isLoading,
          scannerStats: catalogHook.scannerStats,
          addingProductIds: orderHook.addingProductIds,
          cartItems: orderHook.currentOrder?.items,
          onSearchChange: catalogHook.setSearchTerm,
          onSelectCategory: catalogHook.setSelectedCategoryId,
          onRefresh: fetchPosData,
          onProductCardClick: catalogHook.handleProductCardClick,
        }}
        totalMobileCount={totalMobileCount}
        totalMobileAmount={totalMobileAmount}
        isMobileTicketOpen={isMobileTicketOpen}
        onOpenMobileTicket={() => setIsMobileTicketOpen(true)}
        onCloseMobileTicket={() => setIsMobileTicketOpen(false)}
        onCancelOrderClick={() => setIsCancelConfirmOpen(true)}
        onDiscountClick={() => setIsDiscountPadOpen(true)}
      />

      {/* 3. Dokunmatik Modallar ve Diyaloglar */}
      <TouchNumpad
        isOpen={isDiscountPadOpen}
        title={l('DiscountAmount', 'İskonto Tutarı (₺)')}
        allowDecimal
        onClose={() => setIsDiscountPadOpen(false)}
        onConfirm={(amount) => {
          setIsDiscountPadOpen(false);
          void actionsHook.handleApplyDiscount(amount);
        }}
      />

      <ConfirmDialog
        isOpen={isCancelConfirmOpen}
        onClose={() => setIsCancelConfirmOpen(false)}
        onConfirm={async () => {
          setIsCancelConfirmOpen(false);
          await actionsHook.handleCancelOrder();
        }}
        title={l('CancelOrderConfirmTitle', 'Siparişi iptal et')}
        message={l('CancelOrderConfirmMessage', 'Siparişin tamamı iptal edilecek. Bu işlem geri alınamaz.')}
        confirmText={l('CancelOrder', 'Siparişi İptal Et')}
        variant="danger"
      />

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

      {/* 4. Ödeme Çekmecesi */}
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
