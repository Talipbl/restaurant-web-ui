import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  Search,
  Sparkles,
  CreditCard,
  Loader2,
  Package,
  Layers,
  AlertTriangle,
  Check,
  Trash2,
  UtensilsCrossed,
  Bike,
  Lock,
  RefreshCw,
  Flame,
  X,
  Gift,
  AlertOctagon,
  Tag,
  ChevronRight,
  Barcode,
} from 'lucide-react';
import useBarcodeScanner from '../../hooks/useBarcodeScanner';
import TouchNumpad from '../../components/common/TouchNumpad';
import PaymentDrawer from '../../components/pos/PaymentDrawer';
import { Select } from '../../components/common/Select';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { useBranchConnection } from '../../context/BranchConnectionContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import {
  categoryService,
  productService,
  productBarcodeService,
  tableService,
  orderService,
  modifierGroupService,
  ModifierSelectionType,
  ProductStockMode,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  WasteReason,
  SalesChannel,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  type CategoryDto,
  type ProductLookupDto,
  type TableDto,
  type OrderDto,
  type OrderLineDto,
  type PaymentDto,
  type ModifierGroupDto,
  type ModifierOptionDto,
  type OrderLineModifierSelectionDto,
} from '../../api/services';

export interface OrderItem {
  id?: number; // Backend order line id
  productVariantId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
  lineTotal?: number;
  portion?: string;
  notes?: string;
  extras?: string[];
  status: OrderLineStatus;
  modifierChargeAmount?: number;
  selectedModifiers?: OrderLineModifierSelectionDto[];
  selectedModifierOptionIds?: string[];
  discountAmount?: number;
  campaignId?: string | null;
  taxRate?: number;
  taxAmount?: number;
  firedAt?: string;
  stockMode?: ProductStockMode;
}

export interface ActiveOrder {
  id: string;
  isDraft?: boolean;
  orderNumber: string;
  serviceType: ServiceType;
  tableId?: string;
  tableNumber?: string;
  totalAmount: number;
  paidAmount?: number;
  remainingAmount?: number;
  payments: PaymentDto[];
  items: OrderItem[];
  status: OrderStatus;
  creationTime?: string;
  salesChannel?: SalesChannel;
}

const DEFAULT_DRAFT_ID = 'draft-default';

/** Mutfak ekranına yalnız hazırlık gerektiren reçeteli veya kombo ürünler düşer. */
function requiresKitchenPreparation(stockMode?: ProductStockMode): boolean {
  return stockMode === ProductStockMode.Recipe || stockMode === ProductStockMode.Composite;
}

function canBeDeliveredWithoutKitchen(stockMode?: ProductStockMode): boolean {
  return stockMode === ProductStockMode.DirectStockLink || stockMode === ProductStockMode.None;
}

function parseInitialServiceType(): ServiceType {
  if (typeof window === 'undefined') return ServiceType.Table;
  const params = new URLSearchParams(window.location.search);
  const st = params.get('serviceType')?.toLowerCase();
  if (st === 'takeaway' || st === 'takeout') return ServiceType.Takeout;
  if (st === 'delivery') return ServiceType.Delivery;
  if (st === 'table') return ServiceType.Table;
  return ServiceType.Table;
}

export const PosTerminalView: React.FC = () => {
  const { l } = useLocalization();
  const localize = l;
  const { isGranted } = usePermission();
  const { isBranchSelected, currentOuId, currentOu } = useRestaurant();
  const { isCatalogStale, catalogAgeSeconds } = useBranchConnection();

  // Screen Width state for 1280px drawer requirement
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1280;
    }
    return true;
  });

  // Data States
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductLookupDto[]>([]);
  const [tables, setTables] = useState<TableDto[]>([]);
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

  // Filter & Navigation States
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceType>(() => parseInitialServiceType());
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [selectedSalesChannel, setSelectedSalesChannel] = useState<SalesChannel>(SalesChannel.InStore);

  // Category Drawer Open State (Desktop starts open >= 1280px, narrow starts closed)
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1280;
    }
    return true;
  });

  // Debouncing / Row-level loading states
  const [addingProductIds, setAddingProductIds] = useState<Set<string>>(new Set());
  const addingProductIdsRef = useRef<Set<string>>(new Set());

  // Barkod okuyucu telemetri ve istek koruma durumu (FED-178)
  const [scannerStats, setScannerStats] = useState({ success: 0, notFound: 0 });
  const isBarcodeScanningRef = useRef(false);
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Payment Drawer State
  const [isPaymentDrawerOpen, setIsPaymentDrawerOpen] = useState(false);

  // Service Context Change Confirmation
  const [pendingServiceContext, setPendingServiceContext] = useState<{
    serviceType: ServiceType;
    tableId?: string;
  } | null>(null);

  // Line Action Modals (Comp, Waste, Void)
  const [compModalItem, setCompModalItem] = useState<OrderItem | null>(null);
  const [compReasonNote, setCompReasonNote] = useState('');

  const [wasteModalItem, setWasteModalItem] = useState<OrderItem | null>(null);
  const [wasteReason, setWasteReason] = useState<WasteReason>(WasteReason.CookingError);
  const [wasteNote, setWasteNote] = useState('');

  const [voidModalItem, setVoidModalItem] = useState<OrderItem | null>(null);
  const [voidReasonNote, setVoidReasonNote] = useState('');
  const [directDeliveryModalItem, setDirectDeliveryModalItem] = useState<OrderItem | null>(null);

  // Modifier Selection Modal State
  const [modifierModalData, setModifierModalData] = useState<{
    product: ProductLookupDto;
    groups: ModifierGroupDto[];
    selectedOptionIds: string[];
    quantity: number;
  } | null>(null);
  const [modifierValidationError, setModifierValidationError] = useState<string | null>(null);
  const [variantModalData, setVariantModalData] = useState<{
    productName: string;
    variants: ProductLookupDto[];
  } | null>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  // Modifier Modal Validation & Calculation
  const isModifierModalValid = useMemo(() => {
    if (!modifierModalData) return true;
    for (const group of modifierModalData.groups) {
      if (group.isRequired) {
        const groupOptionIds = group.options.map((o) => o.id);
        const hasSelection = modifierModalData.selectedOptionIds.some((id) => groupOptionIds.includes(id));
        if (!hasSelection) return false;
      }
    }
    return true;
  }, [modifierModalData]);

  const calculatedModifierCharge = useMemo(() => {
    if (!modifierModalData) return 0;
    let charge = 0;
    for (const group of modifierModalData.groups) {
      for (const opt of group.options) {
        if (modifierModalData.selectedOptionIds.includes(opt.id)) {
          charge += opt.extraCharge || 0;
        }
      }
    }
    return charge;
  }, [modifierModalData]);

  // Window Resize Listener for 1280px drawer layout
  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth >= 1280;
      setIsDesktop(desktop);
      if (desktop) {
        setIsCategoryDrawerOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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

  // Fetch Auxiliary & POS Data
  const fetchPosData = useCallback(async () => {
    if (!currentOuId) return;
    setIsLoading(true);
    try {
      const [catsRes, prodsRes, tblsRes, ordsRes] = await Promise.all([
        categoryService.getList().catch(() => []),
        productService.getAvailableProducts(currentOuId, {
          maxResultCount: 500,
          isActive: true,
          categoryId: selectedCategoryId || undefined,
          salesChannel: selectedSalesChannel,
        }).catch(() => ({ items: [], totalCount: 0 })),
        tableService.getList().catch(() => []),
        orderService.getList({ status: OrderStatus.Open, maxResultCount: 50 }).catch(() => ({ items: [], totalCount: 0 })),
      ]);

      if (Array.isArray(catsRes)) setCategories(catsRes);
      if (prodsRes && Array.isArray(prodsRes.items)) setProducts(prodsRes.items);
      if (tblsRes && Array.isArray(tblsRes)) setTables(tblsRes);

      // Map backend open orders to ActiveOrder format
      const openOrdersMapped: ActiveOrder[] = (ordsRes.items || []).map((o: OrderDto) => {
        const rawLines = o.lines || (o as any).OrderLines || [];
        const items: OrderItem[] = rawLines.map((l: OrderLineDto) => ({
          id: l.id,
          productVariantId: l.productVariantId,
          name: prodsRes.items.find((product) => product.id === l.productVariantId)?.name || localize('Product', 'Ürün'),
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
          stockMode: prodsRes.items.find((product) => product.id === l.productVariantId)?.stockMode,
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
          tableNumber: o.tableNumber || tblsRes.find((t: TableDto) => t.id === o.tableId)?.number,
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

      // Check URL query orderId or preserve selected
      const urlParams = new URLSearchParams(window.location.search);
      const urlOrderId = urlParams.get('orderId');

      setActiveOrders((prev) => {
        // Only keep drafts that actually have items, OR user-created drafts (not the default one)
        // This ensures on initial load we discard the empty default draft if there are open orders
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

      setSelectedOrderId((prev) => {
        if (urlOrderId && openOrdersMapped.some((o) => o.id === urlOrderId)) {
          return urlOrderId;
        }
        
        // Let's use a functional approach to get the updated state to see if 'prev' is still there.
        // However, setState callbacks don't have access to the newly evaluated activeOrders array.
        // We replicate the logic:
        const hasCurrentInBackend = openOrdersMapped.some(o => o.id === prev);
        const isCurrentDraft = prev.startsWith('draft-');
        
        // If it's the default draft and it was empty (meaning we'd drop it when backend orders exist),
        // we shouldn't keep it as selected. 
        if (hasCurrentInBackend) {
          return prev;
        }
        
        if (isCurrentDraft) {
          // Keep it selected if it's a user created draft, OR if there are no backend orders (so default is kept)
          if (prev !== DEFAULT_DRAFT_ID || openOrdersMapped.length === 0) {
            return prev;
          }
        }
        
        // Fallback to the first open order if available
        if (openOrdersMapped.length > 0) {
          return openOrdersMapped[0].id;
        }
        return DEFAULT_DRAFT_ID;
      });

    } catch {
      showNotification(l('DataLoadFailed', 'POS verileri yüklenemedi.'), 'error');
    } finally {
      setIsLoading(false);
    }
  }, [currentOuId, l, selectedCategoryId, selectedSalesChannel]);

  useEffect(() => {
    if (isBranchSelected) {
      fetchPosData();
    }
  }, [isBranchSelected, fetchPosData]);

  // ── 1. ÜST ŞERİT: YENİ SİPARİŞ / SİPARİŞ DEĞİŞTİRME ──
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

  // ── 2. SERVİS BAĞLAMI VE MASA DEĞİŞİKLİĞİ ONAY AKIŞI ──
  const handleRequestServiceTypeChange = (newType: ServiceType) => {
    if (!currentOrder) return;
    if (selectedServiceType === newType) return;

    const newTblId = newType === ServiceType.Table ? selectedTableId : undefined;

    if (!currentOrder.isDraft) {
      // Open confirmation dialog for existing active order
      setPendingServiceContext({ serviceType: newType, tableId: newTblId });
    } else {
      // Local draft, change immediately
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

  // Confirm Service Context Change (PUT /api/order/orders/{id}/service-context)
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

      // Refresh orders and tables
      await fetchPosData();
      showNotification(l('ServiceContextUpdatedSucc', 'Servis bağlamı başarıyla güncellendi.'), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Servis bağlamı değiştirilemedi.'), 'error');
    } finally {
      setIsProcessingAction(false);
      setPendingServiceContext(null);
    }
  };

  // ── 3. ÜRÜN VE MODIFIER YÖNETİMİ ──
  const handleProductVariantClick = async (product: ProductLookupDto) => {
    if (!currentOrder || addingProductIdsRef.current.has(product.id)) return;
    if (currentOuId) {
      try {
        const groups = await modifierGroupService.getProductGroupsForBranch(product.productId, currentOuId);
        if (groups && groups.length > 0) {
          setModifierValidationError(null);
          setModifierModalData({
            product,
            groups,
            selectedOptionIds: [],
            quantity: 1,
          });
          return;
        }
      } catch {
        // Direct addition fallback
      }
    }
    await handleAddProductToCart(product, [], []);
  };

  const handleProductCardClick = (productName: string, variants: ProductLookupDto[]) => {
    if (variants.length === 1) {
      void handleProductVariantClick(variants[0]);
      return;
    }
    setVariantModalData({ productName, variants });
  };

  const handleConfirmModifierModal = async () => {
    if (!modifierModalData || !isModifierModalValid) return;
    const { product, selectedOptionIds, groups, quantity } = modifierModalData;
    const selectedModifiers: OrderLineModifierSelectionDto[] = [];
    for (const g of groups) {
      for (const opt of g.options) {
        if (selectedOptionIds.includes(opt.id)) {
          selectedModifiers.push({
            modifierGroupId: g.id,
            modifierOptionId: opt.id,
            name: opt.name,
            extraCharge: opt.extraCharge || 0,
          });
        }
      }
    }
    const didAdd = await handleAddProductToCart(product, selectedOptionIds, selectedModifiers, quantity);
    if (didAdd) {
      setModifierModalData(null);
      setModifierValidationError(null);
    }
  };

  const handleToggleModifierOption = (group: ModifierGroupDto, option: ModifierOptionDto) => {
    setModifierModalData((prev) => {
      if (!prev) return prev;

      const groupOptionIds = new Set(group.options.map((item) => item.id));
      const isSelected = prev.selectedOptionIds.includes(option.id);
      let selectedOptionIds: string[];

      if (group.selectionType === ModifierSelectionType.Single) {
        selectedOptionIds = isSelected
          ? prev.selectedOptionIds.filter((id) => id !== option.id)
          : [...prev.selectedOptionIds.filter((id) => !groupOptionIds.has(id)), option.id];
      } else {
        selectedOptionIds = isSelected
          ? prev.selectedOptionIds.filter((id) => id !== option.id)
          : [...prev.selectedOptionIds, option.id];
      }

      return { ...prev, selectedOptionIds };
    });
    setModifierValidationError(null);
  };

  const handleAddProductToCart = async (
    product: ProductLookupDto,
    selectedModifierOptionIds: string[] = [],
    selectedModifiers: OrderLineModifierSelectionDto[] = [],
    qtyToAdd: number = 1
  ): Promise<boolean> => {
    if (!currentOrder || addingProductIdsRef.current.has(product.id)) return false;

    // State alone is asynchronous; the ref makes rapid double taps and retries idempotent client-side.
    addingProductIdsRef.current.add(product.id);
    setAddingProductIds((prev) => new Set(prev).add(product.id));

    try {
      // Lookup prices are indicative only until the order line snapshot arrives from the server.
      const extraCharge = selectedModifiers.reduce((s, m) => s + (m.extraCharge || 0), 0);
      const unitPrice = product.price + extraCharge;

      if (currentOrder.isDraft) {
        // Local Draft Order: Append or increase quantity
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
        // Backend Open Order: Call POST /api/order/orders/{id}/lines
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
          stockMode: products.find((product) => product.id === l.productVariantId)?.stockMode,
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
      if (modifierModalData) setModifierValidationError(message);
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

  // ── BARKOD OKUYUCU DİNLEYİCİSİ (USB KLAVYE MODU - FED-178) ──
  const handleBarcodeScan = useCallback(
    async (scannedCode: string) => {
      if (isBarcodeScanningRef.current) return;
      isBarcodeScanningRef.current = true;

      try {
        if (!currentOrder) {
          showNotification(l('CartIsEmpty', 'Lütfen önce bir sipariş seçiniz veya açınız.'), 'info');
          return;
        }

        const result = await productBarcodeService.lookup(scannedCode);

        if (!result) {
          // 204 No Content: eşleşme yok. Bu bir hata değildir.
          setScannerStats((prev) => ({ ...prev, notFound: prev.notFound + 1 }));
          showNotification(
            l('BarcodeNotFound', 'Barkod bulunamadı: {0}').replace('{0}', scannedCode),
            'info'
          );
          return;
        }

        // Telemetri: yalnızca sonuç sayacı (ham barkod asla loglanmaz)
        setScannerStats((prev) => ({ ...prev, success: prev.success + 1 }));

        const productLookup: ProductLookupDto = {
          id: result.productVariantId,
          productId: result.productId,
          name: result.name,
          code: result.code,
          price: result.price,
          stockMode: result.stockMode,
        };

        // Modifier grubu zorunlu olan üründe modifier seçim akışını aç
        let groups: ModifierGroupDto[] = [];
        if (currentOuId) {
          try {
            groups = await modifierGroupService.getProductGroupsForBranch(result.productId, currentOuId);
          } catch {
            // Fallback
          }
        }

        const hasRequiredModifiers = groups.some((g) => g.isRequired && g.isActive);

        if (hasRequiredModifiers) {
          setModifierValidationError(null);
          setModifierModalData({
            product: productLookup,
            groups,
            selectedOptionIds: [],
            quantity: result.quantity || 1,
          });
        } else {
          const qty = result.quantity || 1;
          const didAdd = await handleAddProductToCart(productLookup, [], [], qty);
          if (didAdd) {
            showNotification(
              l('BarcodeAddedToCart', '{0} sepete eklendi (x{1}).')
                .replace('{0}', result.name)
                .replace('{1}', String(qty)),
              'success'
            );
          }
        }
      } catch (err: any) {
        const message =
          err?.response?.data?.error?.message || err?.message || l('OperationFailed', 'Barkod okuma işlemi başarısız.');
        showNotification(message, 'error');
      } finally {
        isBarcodeScanningRef.current = false;
      }
    },
    [currentOrder, currentOuId, handleAddProductToCart, l, showNotification]
  );

  useBarcodeScanner({
    onScan: handleBarcodeScan,
    enabled: Boolean(currentOrder),
  });

  // Quantity Change Handlers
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
  // ── 4. SATIR BAZLI OPERASYONEL AKSİYONLAR (TESLİM, İKRAM, ZAYİ, İPTAL) ──

  // Teslim Et (Mark Delivered)
  const handleMarkLineDelivered = async (item: OrderItem) => {
    if (!currentOrder || !item.id || currentOrder.isDraft) return;

    setIsProcessingAction(true);
    try {
      await orderService.markLinesDelivered(currentOrder.id, { lineIds: [item.id] });
      await fetchPosData();
      showNotification(l('LineDeliveredSuccess', `${item.name} teslim edildi.`), 'success');
    } catch (err: any) {
      showNotification(err?.message || l('OperationFailed', 'Teslim işlemi başarısız.'), 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // İkram Et (Comp Line)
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
      showNotification(err?.message || l('OperationFailed', 'İkram işlemi başarısız.'), 'error');
    } finally {
      setIsProcessingAction(false);
      setCompModalItem(null);
      setCompReasonNote('');
    }
  };

  // Zayi Kaydet (Waste Line)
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
      showNotification(err?.message || l('OperationFailed', 'Zayi işlemi başarısız.'), 'error');
    } finally {
      setIsProcessingAction(false);
      setWasteModalItem(null);
      setWasteNote('');
    }
  };

  // İptal / Satırdan Çıkar (Void / Remove Line)
  const handleRemoveOrVoidLine = async (item: OrderItem) => {
    if (!currentOrder) return;

    if (currentOrder.isDraft || !item.id) {
      // Local Draft: Remove instantly
      setActiveOrders((prev) =>
        prev.map((o) => {
          if (o.id !== currentOrder.id) return o;
          const updatedItems = o.items.filter((i) => i !== item);
          const newTotal = updatedItems.reduce((s, i) => s + (i.lineTotal || 0), 0);
          return { ...o, items: updatedItems, totalAmount: newTotal, remainingAmount: newTotal - (o.paidAmount || 0) };
        })

      );
      return;
    }

    // Kalıcı siparişte New satır void endpoint'i ile, kısa bir onaydan sonra
    // iptal edilir. Taslak satırlar ise yalnızca yerelden çıkarılır.
    if (item.status === OrderLineStatus.New) {
      setVoidModalItem(item);
    } else {
      showNotification(l('OnlyNewLinesCan', 'Yalnızca yeni satırlar iptal edilebilir.'), 'info');
    }
  };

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
      showNotification(err?.message || l('OperationFailed', 'Teslim işlemi başarısız.'), 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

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
      showNotification(err?.message || l('OperationFailed', 'Satır iptal edilemedi.'), 'error');
    } finally {
      setIsProcessingAction(false);
      setVoidModalItem(null);
      setVoidReasonNote('');
    }
  };

  // ── 5. SEPET AKSİYONLARI (SİPARİŞİ AÇ & MUTFAĞA GÖNDER) ──

  // Siparişi Aç (Create Order from Draft)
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

      // Add each item in draft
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
      showNotification(err?.message || l('OperationFailed', 'Sipariş açılamadı.'), 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Mutfağa Gönder (Fire New Lines)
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
      showNotification(err?.message || l('OperationFailed', 'Mutfağa iletim başarısız.'), 'error');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // ── 6. KATEGORİ VE ÜRÜN FİLTRELEME ──
  const handleSelectCategory = (catId: string | null) => {
    setSelectedCategoryId(catId);
    // On narrow screens (< 1280px), automatically close category drawer
    if (!isDesktop) {
      setIsCategoryDrawerOpen(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !searchTerm.trim() ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.code && p.code.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchSearch;
    });
  }, [products, selectedCategoryId, searchTerm]);

  const productCards = useMemo(() => {
    const groups = new Map<string, ProductLookupDto[]>();
    for (const product of filteredProducts) {
      const variants = groups.get(product.productId) || [];
      variants.push(product);
      groups.set(product.productId, variants);
    }
    return Array.from(groups.values()).map((variants) => {
      const first = variants[0];
      const productName = variants.length > 1 ? first.name.split(' - ')[0] : first.name;
      return { productId: first.productId, productName, variants };
    });
  }, [filteredProducts]);

  // Status Badge Helper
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

  // Convert current ActiveOrder to OrderDto for PaymentDrawer
  const orderDtoForDrawer: OrderDto | null = useMemo(() => {
    if (!currentOrder || currentOrder.isDraft) return null;
    return {
      id: currentOrder.id,
      orderNumber: currentOrder.orderNumber,
      organizationUnitId: currentOuId || '',
      tableId: currentOrder.tableId,
      tableNumber: currentOrder.tableNumber,
      serviceType: currentOrder.serviceType,
      status: currentOrder.status,
      totalAmount: currentOrder.totalAmount,
      totalTaxAmount: 0,
      salesChannel: currentOrder.salesChannel ?? SalesChannel.InStore,
      paidAmount: currentOrder.paidAmount || 0,
      remainingAmount: currentOrder.remainingAmount || 0,
      lines: currentOrder.items.map((i) => ({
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
      payments: currentOrder.payments,
      creationTime: currentOrder.creationTime || new Date().toISOString(),
    };
  }, [currentOrder, currentOuId]);

  const hasNewLinesToFire = useMemo(() => {
    if (!currentOrder || currentOrder.isDraft) return false;
    return currentOrder.items.some(
      (i) => i.status === OrderLineStatus.New && requiresKitchenPreparation(i.stockMode)
    );
  }, [currentOrder]);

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

      {/* Katalog Bayatlığı Uyarısı (bkz. FED-180 & REST-296) */}
      {isCatalogStale && (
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
          {catalogAgeSeconds !== null && catalogAgeSeconds > 0 && (
            <span style={{ fontSize: '0.72rem', color: '#b45309', whiteSpace: 'nowrap' }}>
              {l('CatalogAge', 'Katalog Yaşı')}: {Math.floor(catalogAgeSeconds / 3600)} sa
            </span>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          1. ÜST YATAY AÇIK SİPARİŞ ŞERİDİ (HORIZONTAL RIBBON)
         ══════════════════════════════════════════════════════ */}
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
          onClick={handleAddNewDraftOrder}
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
              onClick={() => handleSelectOpenOrder(ord.id)}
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

      {/* ══════════════════════════════════════════════════════
          2. ÜÇ PANELLİ ANA ÇALIŞMA ALANI
         ══════════════════════════════════════════════════════ */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: isCategoryDrawerOpen ? '440px minmax(0, 1fr) 220px' : '440px minmax(0, 1fr)',
          gap: '0.85rem',
          minHeight: 0,
        }}
      >
        {/* ── SOL PANEL: GENİŞLETİLMİŞ SİPARİŞ & ADİSYON ALANI (440px) ── */}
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
                    onClick={() => handleRequestServiceTypeChange(item.type)}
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
                  const salesChannel = Number(val) as SalesChannel;
                  setSelectedSalesChannel(salesChannel);
                  setActiveOrders((previous) => previous.map((order) =>
                    order.id === currentOrder?.id ? { ...order, salesChannel } : order
                  ));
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
                  onChange={(val) => handleRequestTableChange(val)}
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
                const isDelivered = item.status === OrderLineStatus.Delivered;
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
                              onClick={() => handleQuantityChange(item, item.quantity - 1)}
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
                              onClick={() => handleQuantityChange(item, item.quantity + 1)}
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
                            onClick={() => handleMarkLineDelivered(item)}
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
                              onClick={() => setCompModalItem(item)}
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
                              onClick={() => setWasteModalItem(item)}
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
                            onClick={() => handleRemoveOrVoidLine(item)}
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
                            onClick={() => setDirectDeliveryModalItem(item)}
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
                  onClick={handleCreateOrderFromDraft}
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
                      onClick={handleFireToKitchen}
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
                    onClick={() => setIsPaymentDrawerOpen(true)}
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

        {/* ── ORTA PANEL: ÜRÜN GRİDİ & ARAMA ── */}
        <div
          data-testid="product-grid-panel"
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
          {/* Arama ve Kategori Toggle Barı */}
          <div
            style={{
              padding: '0.75rem 1rem',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              backgroundColor: '#f8fafc',
            }}
          >
            {/* Arama Inputu */}
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder={l('SearchProductOrCode', 'Ürün adı veya kodu ile hızlı ara...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                data-testid="pos-product-search-input"
                style={{
                  minHeight: '38px',
                  width: '100%',
                  borderRadius: '8px',
                  paddingLeft: '36px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.82rem',
                }}
              />
            </div>

            {/* Barkod Okuyucu Durum Göstergesi (FED-178) */}
            <div
              title={l('BarcodeScannerReady', 'Barkod okuyucu aktif')}
              data-testid="pos-barcode-scanner-indicator"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0 0.6rem',
                minHeight: '38px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                color: '#64748b',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'default',
              }}
            >
              <Barcode size={16} style={{ color: '#059669' }} />
              <span className="hidden md:inline">{l('BarcodeScannerReady', 'Barkod Okuyucu Aktif')}</span>
              {scannerStats.success + scannerStats.notFound > 0 && (
                <span
                  style={{
                    marginLeft: '0.2rem',
                    fontSize: '0.68rem',
                    padding: '0.1rem 0.35rem',
                    borderRadius: '9999px',
                    backgroundColor: '#f1f5f9',
                    color: '#334155',
                  }}
                  title={`Başarılı: ${scannerStats.success}, Bulunamadı: ${scannerStats.notFound}`}
                >
                  {scannerStats.success}
                </span>
              )}
            </div>

            {/* Kategoriler Butonu (Dar ekranda aç/kapat, geniş ekranda durum gösterir) */}
            <button
              type="button"
              onClick={() => setIsCategoryDrawerOpen((prev) => !prev)}
              data-testid="toggle-category-drawer-btn"
              style={{
                minHeight: '38px',
                padding: '0 0.85rem',
                borderRadius: '8px',
                border: isCategoryDrawerOpen ? '2px solid #059669' : '1px solid #cbd5e1',
                backgroundColor: isCategoryDrawerOpen ? '#ecfdf5' : '#ffffff',
                color: isCategoryDrawerOpen ? '#047857' : '#475569',
                fontSize: '0.8rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Tag size={15} />
              <span>{l('Categories', 'CategoriesNavHeader')}</span>
              {selectedCategoryId && (
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#059669' }} />
              )}
            </button>

            {/* Yenile Butonu */}
            <button
              type="button"
              onClick={fetchPosData}
              disabled={isLoading}
              title={l('Refresh', 'Yenile')}
              style={{
                minHeight: '38px',
                padding: '0 0.65rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#64748b',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* Ürün Kartları Grid */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '1rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
              gap: '0.75rem',
              alignContent: 'start',
            }}
          >
            {productCards.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#94a3b8', padding: '3rem 0', fontSize: '0.9rem' }}>
                {l('NoProductsFound', 'Aramaya uygun ürün bulunamadı.')}
              </div>
            ) : (
              productCards.map((card) => {
                const hasMultipleVariants = card.variants.length > 1;
                const isAdding = card.variants.some((variant) => addingProductIds.has(variant.id));
                const lowestPrice = Math.min(...card.variants.map((variant) => variant.price));
                return (
                  <button
                    key={card.productId}
                    type="button"
                    onClick={() => handleProductCardClick(card.productName, card.variants)}
                    disabled={isAdding}
                    data-testid={`product-card-${hasMultipleVariants ? card.productId : card.variants[0].id}`}
                    style={{
                      height: '110px',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      padding: '0.75rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      cursor: isAdding ? 'not-allowed' : 'pointer',
                      transition: 'all 0.15s ease',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.85rem',
                          fontWeight: 800,
                          color: '#0f172a',
                          lineHeight: '1.2',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {card.productName}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#059669' }}>
                        {hasMultipleVariants
                          ? `${l('From', 'Liste fiyatı başlangıç')} ${lowestPrice.toFixed(2)} ₺`
                          : `${l('ListedPrice', 'Liste fiyatı')} ${lowestPrice.toFixed(2)} ₺`}
                      </span>
                      {isAdding ? (
                        <Loader2 size={16} className="animate-spin" color="#059669" />
                      ) : (
                        <div
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '6px',
                            backgroundColor: '#ecfdf5',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#059669',
                          }}
                        >
                          {hasMultipleVariants ? <ChevronRight size={14} /> : <Plus size={14} />}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ── SAĞ PANEL: KATEGORİ ÇEKMECESİ (>=1280px açık, <1280px toggle) ── */}
        {isCategoryDrawerOpen && (
          <div
            data-testid="category-drawer-panel"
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
            <div
              style={{
                padding: '0.75rem 1rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#f8fafc',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
                {l('Categories', 'CategoriesNavHeader')}
              </h3>
              {!isDesktop && (
                <button
                  type="button"
                  onClick={() => setIsCategoryDrawerOpen(false)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <button
                type="button"
                onClick={() => handleSelectCategory(null)}
                data-testid="category-btn-all"
                style={{
                  minHeight: '38px',
                  padding: '0 0.75rem',
                  borderRadius: '8px',
                  border: selectedCategoryId === null ? '2px solid #059669' : '1px solid #e2e8f0',
                  backgroundColor: selectedCategoryId === null ? '#ecfdf5' : '#ffffff',
                  color: selectedCategoryId === null ? '#047857' : '#334155',
                  fontWeight: selectedCategoryId === null ? 800 : 600,
                  fontSize: '0.8rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span>{l('AllCategories', 'Tüm Kategoriler')}</span>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{products.length}</span>
              </button>

              {categories.map((c) => {
                const isSelected = selectedCategoryId === c.id;
                const count = isSelected ? products.length : 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCategory(c.id)}
                    data-testid={`category-btn-${c.id}`}
                    style={{
                      minHeight: '38px',
                      padding: '0 0.75rem',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #059669' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#ecfdf5' : '#ffffff',
                      color: isSelected ? '#047857' : '#334155',
                      fontWeight: isSelected ? 800 : 600,
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span>{c.name}</span>
                    <span style={{ fontSize: '0.7rem', color: isSelected ? '#047857' : '#94a3b8' }}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════
          CONFIRMATION DIALOG: Servis Bağlamı Değişikliği
         ══════════════════════════════════════════════════════ */}
      {pendingServiceContext && (
        <ConfirmDialog
          isOpen={true}
          title={l('ServiceContextChange', 'Servis Bağlamı Değişikliği')}
          message={l('YouAreAboutChange',
            'Siparişin servis türünü veya masasını değiştirmek üzeresiniz. Bu işlem mevcut masa ve yeni masa durumlarını güncelleyecektir. Onaylıyor musunuz?'
          )}
          confirmText={l('Confirm', 'Onayla')}
          cancelText={l('Cancel', 'Vazgeç')}
          onConfirm={handleConfirmServiceContextChange}
          onClose={() => setPendingServiceContext(null)}
        />
      )}

      {directDeliveryModalItem && (
        <ConfirmDialog
          isOpen={true}
          title={l('DirectDeliveryConfirmation', 'Doğrudan Teslim Onayı')}
          message={
            <span>
              <strong>{directDeliveryModalItem.name}</strong>{' '}
              {l('WillBeMarkedDeliveredWithoutKitchenConfirm', 'mutfağa gönderilmeden Teslim Edildi durumuna alınacak. Onaylıyor musunuz?')}
            </span>
          }
          confirmText={l('DeliverDirectly', 'Doğrudan Teslim')}
          cancelText={l('Cancel', 'Vazgeç')}
          variant="warning"
          loading={isProcessingAction}
          onConfirm={() => handleDeliverLineDirectly(directDeliveryModalItem)}
          onClose={() => setDirectDeliveryModalItem(null)}
        />
      )}

      {variantModalData && (
        <div
          className="modal-backdrop"
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '500px', maxWidth: '92vw', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.4rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{variantModalData.productName}</h3>
              <button type="button" onClick={() => setVariantModalData(null)} aria-label={l('Close', 'Kapat')} style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.85rem' }}>{l('SelectVariantContinue', 'Devam etmek için bir varyant seçin.')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.65rem' }}>
              {variantModalData.variants.map((variant) => {
                const suffix = variant.name.startsWith(`${variantModalData.productName} - `)
                  ? variant.name.slice(variantModalData.productName.length + 3)
                  : variant.name;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    data-testid={`variant-card-${variant.id}`}
                    onClick={() => {
                      setVariantModalData(null);
                      void handleProductVariantClick(variant);
                    }}
                    style={{ minHeight: '74px', borderRadius: '10px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', padding: '0.7rem', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.35rem' }}
                  >
                    <span style={{ color: '#0f172a', fontSize: '0.86rem', fontWeight: 800 }}>{suffix}</span>
                    <span style={{ color: '#059669', fontSize: '0.9rem', fontWeight: 800 }}>{l('ListedPrice', 'Liste fiyatı')} {variant.price.toFixed(2)} ₺</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modifierModalData && (
        <div
          className="modal-backdrop"
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}
        >
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', width: '520px', maxWidth: '92vw', maxHeight: '85vh', overflowY: 'auto', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
              {modifierModalData.product.name}
            </h3>
            <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.85rem' }}>
              {l('ChooseModifiers', 'Ürün seçeneklerini belirleyin. Zorunlu gruplar tamamlanmadan ürün eklenemez.')}
            </p>
            {modifierValidationError && (
              <div role="alert" style={{ margin: '0 0 1rem', padding: '0.7rem 0.8rem', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontSize: '0.8rem', fontWeight: 700 }}>
                {modifierValidationError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {modifierModalData.groups.map((group) => (
                <section key={group.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.4rem', fontSize: '0.82rem', fontWeight: 800, color: '#334155' }}>
                    <span>{group.name}{group.isRequired ? ' *' : ''}</span>
                    <span style={{ color: '#94a3b8', fontWeight: 600 }}>{group.selectionType === ModifierSelectionType.Single ? l('SingleChoice', 'Tek seçim') : l('MultipleChoice', 'Çoklu seçim')}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {group.options.map((option) => {
                      const selected = modifierModalData.selectedOptionIds.includes(option.id);
                      const unavailable = option.isAvailableForSale === false || option.isActive === false;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => handleToggleModifierOption(group, option)}
                          disabled={unavailable}
                          aria-pressed={selected}
                          title={unavailable ? l('ThisOptionUnavailableActi', 'Bu seçenek aktif şubede satışa kapalıdır.') : undefined}
                          style={{ minHeight: '36px', borderRadius: '8px', border: selected ? '2px solid #059669' : '1px solid #cbd5e1', backgroundColor: selected ? '#ecfdf5' : '#ffffff', color: unavailable ? '#94a3b8' : selected ? '#047857' : '#334155', opacity: unavailable ? 0.6 : 1, padding: '0.35rem 0.65rem', fontSize: '0.8rem', fontWeight: 700, cursor: unavailable ? 'not-allowed' : 'pointer' }}
                        >
                          {option.name}{option.extraCharge ? ` (+${option.extraCharge.toFixed(2)} ₺)` : ''}{unavailable ? ` — ${l('Unavailable', 'Satışa kapalı')}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
              <strong style={{ color: '#0f172a' }}>{l('ExtraCharge', 'Ek ücret')}: {calculatedModifierCharge.toFixed(2)} ₺</strong>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModifierModalData(null)}>{l('Cancel', 'Vazgeç')}</button>
                <button type="button" disabled={!isModifierModalValid || isProcessingAction} onClick={handleConfirmModifierModal} data-testid="confirm-modifiers-btn" className="btn btn-primary">
                  {l('AddToCart', 'Sepete Ekle')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: İkram (Comp Line)
         ══════════════════════════════════════════════════════ */}
      {compModalItem && (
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
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#6d28d9', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Gift size={18} />
              <span>{l('CompLine', 'İkram İşlemi')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{compModalItem.name}</strong>{' '}{l('AreYouSureYou', 'satırını ikram olarak işaretlemek istediğinize emin misiniz?')}
            </p>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                {l('Notes', 'İkram Notu (İsteğe Bağlı)')}
              </label>
              <textarea
                className="form-input"
                rows={2}
                value={compReasonNote}
                onChange={(e) => setCompReasonNote(e.target.value)}
                placeholder={l('CompNotePlaceholder', 'Örn: Müessese ikramı...')}
                style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCompModalItem(null)}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleConfirmCompLine}
                data-testid="submit-comp-line-btn"
                style={{
                  minHeight: '38px',
                  padding: '0 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#6d28d9',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'İkram Yap')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: Zayi (Waste Line)
         ══════════════════════════════════════════════════════ */}
      {wasteModalItem && (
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
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertOctagon size={18} />
              <span>{l('WasteLine', 'Zayi Kaydet')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{wasteModalItem.name}</strong>{' '}{l('WillBeRecordedAs', 'satırı için zayi kaydı oluşturulacaktır.')}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  {l('WasteReason', 'Zayi Nedeni')}
                </label>
                <Select
                  value={String(wasteReason)}
                  onChange={(val) => setWasteReason(Number(val) as WasteReason)}
                  options={[
                    { value: String(WasteReason.Dropped), label: l('WasteReasonDropped', 'Düşürüldü') },
                    { value: String(WasteReason.WrongOrder), label: l('WasteReasonWrongOrder', 'Yanlış Sipariş') },
                    { value: String(WasteReason.CustomerReturn), label: l('CustomerReturn', 'Müşteri İadesi') },
                    { value: String(WasteReason.CookingError), label: l('CookingError', 'Pişirme Hatası') },
                    { value: String(WasteReason.ExpiredOrSpoiled), label: 'Son Kullanma / Bozulma' },
                    { value: String(WasteReason.Other), label: l('WasteReasonOther', 'Diğer') },
                  ]}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                  {l('Notes', 'Açıklama Notu')}
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={wasteNote}
                  onChange={(e) => setWasteNote(e.target.value)}
                  placeholder={l('DetailedNote', 'Detaylı not...')}
                  style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setWasteModalItem(null)}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleConfirmWasteLine}
                data-testid="submit-waste-line-btn"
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
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'Zayi Kaydet')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          MODAL: İptal (Void Line)
         ══════════════════════════════════════════════════════ */}
      {voidModalItem && (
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
              width: '420px',
              maxWidth: '90vw',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem', fontWeight: 800, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Trash2 size={18} />
              <span>{l('VoidLine', 'Satırı İptal Et')}</span>
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem' }}>
              <strong>{voidModalItem.name}</strong>{' '}{l('CancelLineConfirmation', 'satırını iptal etmek istediğinize emin misiniz?')}
            </p>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '0.35rem' }}>
                {l('Reason', 'İptal Nedeni')}
              </label>
              <textarea
                className="form-input"
                rows={2}
                value={voidReasonNote}
                onChange={(e) => setVoidReasonNote(e.target.value)}
                placeholder={l('CancellationReason', 'İptal gerekçesi...')}
                style={{ width: '100%', borderRadius: '8px', padding: '0.5rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVoidModalItem(null)}
                style={{ minHeight: '38px' }}
              >
                {l('Cancel', 'Vazgeç')}
              </button>
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={handleConfirmVoidLine}
                data-testid="submit-void-line-btn"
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
                {isProcessingAction ? <Loader2 size={16} className="animate-spin" /> : l('Confirm', 'İptal Et')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          DRAWER: Ödeme ve Tahsilat
         ══════════════════════════════════════════════════════ */}
      {isPaymentDrawerOpen && orderDtoForDrawer && (
        <PaymentDrawer
          isOpen={isPaymentDrawerOpen}
          order={orderDtoForDrawer}
          onClose={() => setIsPaymentDrawerOpen(false)}
          onPaymentAdded={async (updatedOrder) => {
            setActiveOrders((orders) => orders.map((activeOrder) =>
              activeOrder.id === updatedOrder.id
                ? {
                    ...activeOrder,
                    totalAmount: updatedOrder.totalAmount,
                    paidAmount: getOrderPaidAmount(updatedOrder),
                    remainingAmount: getOrderRemainingAmount(updatedOrder),
                    payments: updatedOrder.payments ?? [],
                  }
                : activeOrder
            ));
            await fetchPosData();
          }}
          onOrderClosed={async () => {
            await fetchPosData();
            setIsPaymentDrawerOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default PosTerminalView;
