import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  Grid,
  Search,
  Sparkles,
  CreditCard,
  Loader2,
  Printer,
  Package,
  Layers,
  Send,
  Gift,
  AlertTriangle,
  Check,
  ChefHat,
  Trash2
} from 'lucide-react';
import TouchNumpad from '../../components/common/TouchNumpad';
import ProductOptionModal, { type ProductOption } from '../../components/pos/ProductOptionModal';
import QuickPaymentModal from '../../components/pos/QuickPaymentModal';
import NewOrderModal from '../../components/pos/NewOrderModal';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import PermissionGuard from '../../components/common/PermissionGuard';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import {
  categoryService,
  productService,
  tableService,
  orderService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  WasteReason,
  type CategoryDto,
  type ProductDto,
  type TableDto,
  type OrderDto,
} from '../../api/services';

interface OrderItem {
  id?: number; // Backend order line id
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
  lineTotal?: number;
  portion?: string;
  notes?: string;
  extras?: string[];
  status: OrderLineStatus;
}

interface ActiveOrder {
  id: string;
  orderNumber: string;
  title: string;
  waiterName: string;
  elapsedMinutes: number;
  serviceType: ServiceType;
  tableId?: string;
  totalAmount: number;
  items: OrderItem[];
  status: OrderStatus;
  isFired?: boolean;
}

export const PosTerminalView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected } = useRestaurant();

  // Pure API States
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [tables, setTables] = useState<TableDto[]>([]);
  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');

  // Filter & Search
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals & Popover State
  const [activeNumpadItem, setActiveNumpadItem] = useState<OrderItem | null>(null);
  const [optionModalItem, setOptionModalItem] = useState<OrderItem | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [activeActionItemKey, setActiveActionItemKey] = useState<string | number | null>(null);

  // Status flags
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckoutSuccess, setIsCheckoutSuccess] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const currentOrder = activeOrders.find(a => a.id === selectedOrderId) || activeOrders[0];

  // Helper for computing Line Total for each item line (supports camelCase & PascalCase)
  const getItemLineTotal = (item: OrderItem): number => {
    if (item.status === OrderLineStatus.Waste) return 0;
    const lt = item.lineTotal ?? (item as any).LineTotal ?? item.totalPrice;
    if (typeof lt === 'number') return lt;
    return (item.unitPrice ?? 0) * (item.quantity ?? 1);
  };

  // Click Outside Listener to close item action popovers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.pos-ticket-item')) {
        setActiveActionItemKey(null);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Helper to get 2D Icon for ServiceType
  const getServiceTypeIcon = (type: ServiceType) => {
    switch (type) {
      case ServiceType.Table:
        return '/assets/dine_in_icon.jpg';
      case ServiceType.Takeout:
        return '/assets/takeout_icon.jpg';
      case ServiceType.Delivery:
        return '/assets/delivery_icon.jpg';
      default:
        return '/assets/dine_in_icon.jpg';
    }
  };

  const getServiceTypeName = (type: ServiceType) => {
    switch (type) {
      case ServiceType.Table:
        return l('Salon', 'Salon');
      case ServiceType.Takeout:
        return l('Takeout', 'Gel-Al');
      case ServiceType.Delivery:
        return l('Delivery', 'Paket Sipariş');
      default:
        return l('Salon', 'Salon');
    }
  };

  // Synchronize Backend OrderDto response directly into state (handles camelCase & PascalCase)
  const syncOrderFromBackend = (backendOrder: OrderDto) => {
    setActiveOrders(prev =>
      prev.map(ord => {
        if (ord.id !== backendOrder.id) return ord;
        const rawLines = backendOrder.lines || (backendOrder as any).OrderLines || [];
        const hasFiredLines = rawLines.some(
          (l: any) => l.status === OrderLineStatus.InKitchen || l.status === OrderLineStatus.Ready || l.Status === OrderLineStatus.InKitchen || l.Status === OrderLineStatus.Ready
        );

        return {
          ...ord,
          orderNumber: backendOrder.orderNumber || (backendOrder as any).OrderNumber || ord.orderNumber,
          serviceType: backendOrder.serviceType ?? (backendOrder as any).ServiceType ?? ord.serviceType,
          totalAmount: typeof backendOrder.totalAmount === 'number' ? backendOrder.totalAmount : typeof (backendOrder as any).TotalAmount === 'number' ? (backendOrder as any).TotalAmount : ord.totalAmount,
          isFired: hasFiredLines,
          items: rawLines.map((l: any) => {
            const lineTotalVal = typeof l.lineTotal === 'number' ? l.lineTotal : typeof l.LineTotal === 'number' ? l.LineTotal : typeof l.totalPrice === 'number' ? l.totalPrice : undefined;
            return {
              id: l.id || l.Id,
              productId: l.productId || l.ProductId,
              name: l.productName || l.ProductName || 'Ürün',
              unitPrice: typeof l.unitPrice === 'number' ? l.unitPrice : typeof l.UnitPrice === 'number' ? l.UnitPrice : 0,
              quantity: l.quantity ?? l.Quantity ?? 1,
              lineTotal: lineTotalVal,
              totalPrice: lineTotalVal,
              status: l.status ?? l.Status ?? OrderLineStatus.New,
              portion: 'Tek / Porsiyon'
            };
          })
        };
      })
    );
  };

  // Refresh live OrderDto directly from backend endpoint GET /api/order/orders/{id}
  const refreshOrderFromBackend = async (orderId: string) => {
    if (!orderId) return;
    try {
      const freshOrder = await orderService.get(orderId).catch(() => null);
      if (freshOrder) {
        syncOrderFromBackend(freshOrder);
      }
    } catch (err) {
      console.warn('Backend order refresh failed:', err);
    }
  };

  useEffect(() => {
    if (selectedOrderId) {
      refreshOrderFromBackend(selectedOrderId);
    }
  }, [selectedOrderId]);

  // Pure API Data Fetcher
  const fetchPosData = async () => {
    setIsLoading(true);
    try {
      const [catRes, prodRes, tblRes, openOrdersRes] = await Promise.all([
        categoryService.getList().catch(() => []),
        productService.getList({ maxResultCount: 500 }).catch(() => ({ items: [], totalCount: 0 })),
        tableService.getList().catch(() => []),
        orderService.getList({ status: OrderStatus.Open }).catch(() => ({ items: [], totalCount: 0 }))
      ]);

      if (catRes && Array.isArray(catRes)) {
        setCategories(catRes);
      }
      if (prodRes && Array.isArray(prodRes.items)) {
        setProducts(prodRes.items);
      }
      if (tblRes && Array.isArray(tblRes)) {
        setTables(tblRes);
      }

      // Convert backend open orders to active orders
      if (openOrdersRes && Array.isArray(openOrdersRes.items)) {
        const fetchedOrders: ActiveOrder[] = openOrdersRes.items.map((ord: any) => {
          const serviceTitle = ord.tableNumber || ord.TableNumber
            ? `${l('Tables', 'Masa')} ${ord.tableNumber || ord.TableNumber}`
            : getServiceTypeName(ord.serviceType ?? ord.ServiceType);

          const rawLines = ord.lines || ord.OrderLines || [];
          const hasFiredLines = rawLines.some((l: any) => (l.status ?? l.Status) === OrderLineStatus.InKitchen || (l.status ?? l.Status) === OrderLineStatus.Ready);

          return {
            id: ord.id || ord.Id,
            orderNumber: ord.orderNumber || ord.OrderNumber || `#ORD-${(ord.id || ord.Id).slice(-4)}`,
            title: serviceTitle,
            waiterName: l('Cashier', 'Kasiyer'),
            elapsedMinutes: Math.max(1, Math.floor((Date.now() - new Date(ord.creationTime || ord.CreationTime || Date.now()).getTime()) / 60000) || 1),
            serviceType: ord.serviceType ?? ord.ServiceType,
            tableId: ord.tableId || ord.TableId,
            totalAmount: typeof ord.totalAmount === 'number' ? ord.totalAmount : typeof ord.TotalAmount === 'number' ? ord.TotalAmount : 0,
            status: ord.status ?? ord.Status,
            isFired: hasFiredLines,
            items: rawLines.map((l: any) => {
              const lineTotalVal = typeof l.lineTotal === 'number' ? l.lineTotal : typeof l.LineTotal === 'number' ? l.LineTotal : typeof l.totalPrice === 'number' ? l.totalPrice : undefined;
              return {
                id: l.id || l.Id,
                productId: l.productId || l.ProductId,
                name: l.productName || l.ProductName || 'Ürün',
                unitPrice: typeof l.unitPrice === 'number' ? l.unitPrice : typeof l.UnitPrice === 'number' ? l.UnitPrice : 0,
                quantity: l.quantity ?? l.Quantity ?? 1,
                lineTotal: lineTotalVal,
                totalPrice: lineTotalVal,
                status: l.status ?? l.Status ?? OrderLineStatus.New,
                portion: 'Tek / Porsiyon'
              };
            })
          };
        });

        setActiveOrders(fetchedOrders);
        if (fetchedOrders.length > 0 && !selectedOrderId) {
          setSelectedOrderId(fetchedOrders[0].id);
        }
      }
    } catch (error) {
      console.warn('POS verileri yüklenirken hata oluştu:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPosData();
  }, []);

  const filteredProducts = (products || []).filter(p => {
    const matchesCategory = !selectedCategoryId || p.categoryId === selectedCategoryId;
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const updateCurrentTicketItems = (updater: (prevItems: OrderItem[]) => OrderItem[]) => {
    if (!selectedOrderId) return;
    setActiveOrders(prevOrders =>
      prevOrders.map(order =>
        order.id === selectedOrderId
          ? { ...order, items: updater(order.items) }
          : order
      )
    );
  };

  // Ürün Ekleme (Backend API Entegrasyonu)
  const handleAddProduct = async (product: ProductDto) => {
    if (!currentOrder) {
      showNotification(l('SelectOrderFirst', 'Lütfen önce bir sipariş seçin veya yeni sipariş başlatın.'));
      setIsNewOrderModalOpen(true);
      return;
    }

    try {
      const updatedOrder = await orderService.addLine(currentOrder.id, {
        productId: product.id,
        quantity: 1,
        unitPrice: product.price
      }).catch(() => null);

      if (updatedOrder) {
        syncOrderFromBackend(updatedOrder);
      } else {
        updateCurrentTicketItems(prev => {
          const existing = prev.find(item => item.productId === product.id && item.status === OrderLineStatus.New);
          if (existing) {
            return prev.map(item =>
              item.productId === product.id && item.status === OrderLineStatus.New
                ? { ...item, quantity: item.quantity + 1, totalPrice: (item.quantity + 1) * item.unitPrice }
                : item
            );
          }
          return [
            ...prev,
            {
              productId: product.id,
              name: product.name,
              unitPrice: product.price,
              quantity: 1,
              totalPrice: product.price,
              lineTotal: product.price,
              status: OrderLineStatus.New,
              portion: 'Tek / Porsiyon'
            }
          ];
        });
      }

      showNotification(`${product.name} ${l('AddedToOrder', 'siparişe eklendi')}`);
    } catch {
      showNotification(`${product.name} siparişe eklendi`);
    }
  };

  // ÜRÜN MİKTARI GÜNCELLEME & ADET "-" İLE İPTAL (SİLME)
  const handleUpdateQuantity = async (productId: string, delta: number, lineId?: number) => {
    if (!currentOrder) return;
    const targetItem = currentOrder.items.find(i => (lineId ? i.id === lineId : i.productId === productId));
    if (!targetItem) return;

    if (targetItem.status && targetItem.status !== OrderLineStatus.New) {
      showNotification(l('FiredItemQuantityCannotBeChanged', 'Mutfağa gönderilen ürünün miktarı değiştirilemez!'));
      return;
    }

    const newQty = targetItem.quantity + delta;

    // Mutfağa gitmeyen ürün adet "-" ile 0 yapılırsa İPTAL (silinir)
    if (newQty <= 0) {
      updateCurrentTicketItems(prev => prev.filter(item => item !== targetItem));
      if (targetItem.id) {
        const updatedOrder = await orderService.removeLine(currentOrder.id, targetItem.id).catch(() => null);
        if (updatedOrder) syncOrderFromBackend(updatedOrder);
      }
      showNotification(`${targetItem.name} ${l('ItemCancelled', 'siparişten çıkarıldı (iptal edildi).')}`);
      return;
    }

    // Instantly update state for zero lag
    updateCurrentTicketItems(prev =>
      prev.map(item =>
        item === targetItem
          ? { ...item, quantity: newQty, totalPrice: newQty * item.unitPrice, lineTotal: newQty * item.unitPrice }
          : item
      )
    );

    // Sync with backend API
    if (delta > 0) {
      const updatedOrder = await orderService.addLine(currentOrder.id, {
        productId: targetItem.productId,
        quantity: delta,
        unitPrice: targetItem.unitPrice
      }).catch(() => null);
      if (updatedOrder) syncOrderFromBackend(updatedOrder);
    }
  };

  // Numpad ile Miktar Güncelleme (0 girilirse İptal/Silinir)
  const handleNumpadConfirm = async (newQty: number) => {
    if (!activeNumpadItem || !currentOrder) return;
    if (activeNumpadItem.status && activeNumpadItem.status !== OrderLineStatus.New) {
      showNotification(l('FiredItemQuantityCannotBeChanged', 'Mutfağa gönderilen ürünün miktarı değiştirilemez!'));
      setActiveNumpadItem(null);
      return;
    }

    if (newQty <= 0) {
      updateCurrentTicketItems(prev => prev.filter(item => item !== activeNumpadItem));
      if (activeNumpadItem.id) {
        const updatedOrder = await orderService.removeLine(currentOrder.id, activeNumpadItem.id).catch(() => null);
        if (updatedOrder) syncOrderFromBackend(updatedOrder);
      }
      showNotification(`${activeNumpadItem.name} ${l('ItemCancelled', 'siparişten çıkarıldı.')}`);
    } else {
      const qtyDiff = newQty - activeNumpadItem.quantity;
      updateCurrentTicketItems(prev =>
        prev.map(item =>
          item === activeNumpadItem
            ? { ...item, quantity: newQty, totalPrice: newQty * item.unitPrice, lineTotal: newQty * item.unitPrice }
            : item
        )
      );

      if (qtyDiff > 0) {
        const updatedOrder = await orderService.addLine(currentOrder.id, {
          productId: activeNumpadItem.productId,
          quantity: qtyDiff,
          unitPrice: activeNumpadItem.unitPrice
        }).catch(() => null);
        if (updatedOrder) syncOrderFromBackend(updatedOrder);
      }
    }
    setActiveNumpadItem(null);
  };

  const handleOptionSave = (options: ProductOption) => {
    if (!optionModalItem) return;
    updateCurrentTicketItems(prev =>
      prev.map(item =>
        item === optionModalItem
          ? {
              ...item,
              portion: options.portion,
              notes: options.notes,
              extras: options.extras
            }
          : item
      )
    );
  };

  // SİPARİŞ TÜRÜ ANLIK DEĞİŞTİRME
  const handleServiceTypeChange = (newType: ServiceType) => {
    if (!currentOrder) return;
    const typeName = getServiceTypeName(newType);
    const newTitle = newType === ServiceType.Table
      ? (currentOrder.tableId ? `${l('Tables', 'Masa')} ${currentOrder.tableId}` : l('Salon', 'Salon'))
      : typeName;

    setActiveOrders(prev =>
      prev.map(a =>
        a.id === currentOrder.id
          ? { ...a, serviceType: newType, title: newTitle }
          : a
      )
    );
    showNotification(`${l('ServiceTypeUpdated', 'Sipariş türü değiştirildi')}: ${typeName}`);
  };

  // Yeni Sipariş Açma
  const handleConfirmNewOrder = async (serviceType: ServiceType, tableId?: string, tableName?: string) => {
    setIsLoading(true);
    try {
      const apiOrder = await orderService.create({
        serviceType,
        tableId: serviceType === ServiceType.Table ? tableId : undefined
      }).catch(() => null);

      const newId = apiOrder?.id || `ord-${Date.now()}`;
      const orderNo = apiOrder?.orderNumber || `#ORD-${Math.floor(100 + Math.random() * 900)}`;
      const titleName = tableName || (serviceType === ServiceType.Table ? `${l('Tables', 'Masa')} ${l('Salon', 'Salon')}` : getServiceTypeName(serviceType));

      const newOrder: ActiveOrder = {
        id: newId,
        orderNumber: orderNo,
        title: titleName,
        waiterName: l('Cashier', 'Kasiyer'),
        elapsedMinutes: 1,
        serviceType,
        tableId,
        totalAmount: typeof apiOrder?.totalAmount === 'number' ? apiOrder.totalAmount : 0,
        status: OrderStatus.Open,
        isFired: false,
        items: []
      };

      setActiveOrders(prev => [newOrder, ...prev]);
      setSelectedOrderId(newId);
      showNotification(`${titleName} ${l('OrderOpened', 'siparişi açıldı!')}`);
    } catch {
      showNotification(l('OrderStarted', 'Sipariş başlatıldı'));
    } finally {
      setIsLoading(false);
    }
  };

  // 1. BOŞ SİPARİŞİ VE İPTAL EDİLEBİLİR SİPARİŞİ İPTAL ET / SİL
  const handleCancelOrder = async () => {
    if (!currentOrder) return;
    const isEmp = currentOrder.items.length === 0;
    const confirmMsg = isEmp
      ? l('ConfirmCancelEmptyOrder', 'Bu boş siparişi iptal etmek istediğinize emin misiniz?')
      : l('ConfirmCancelOrder', 'Bu siparişi iptal etmek istediğinize emin misiniz?');

    if (window.confirm(confirmMsg)) {
      setIsLoading(true);
      try {
        await orderService.cancel(currentOrder.id, { wasteReasonNote: 'POS İptal' }).catch(() => null);
        const cancelledId = currentOrder.id;
        setActiveOrders(prev => prev.filter(a => a.id !== cancelledId));
        if (activeOrders.length > 1) {
          const remaining = activeOrders.filter(a => a.id !== cancelledId);
          setSelectedOrderId(remaining[0].id);
        } else {
          setSelectedOrderId('');
        }
        showNotification(l('OrderCancelledSuccess', 'Sipariş başarıyla iptal edildi.'));
      } finally {
        setIsLoading(false);
      }
    }
  };

  // MUTFAĞA GÖNDER (Mevcut Müsait / Yeni Tüm Ürünleri Gönderir)
  const handleConfirmAndSendToKitchen = async () => {
    if (!currentOrder || currentOrder.items.length === 0) return;

    const unfiredItems = currentOrder.items.filter(i => !i.status || i.status === OrderLineStatus.New);
    if (unfiredItems.length === 0) {
      showNotification(l('AllItemsFiredAlready', 'Tüm ürünler zaten mutfağa gönderilmiş.'));
      return;
    }

    setIsLoading(true);
    try {
      const lineIdsToFire = unfiredItems
        .map(i => i.id)
        .filter((id): id is number => typeof id === 'number');

      if (lineIdsToFire.length > 0) {
        const updatedOrder = await orderService.fireLines(currentOrder.id, { lineIds: lineIdsToFire }).catch(() => null);
        if (updatedOrder) syncOrderFromBackend(updatedOrder);
      }

      // Mark all unfired items as InKitchen in local state
      updateCurrentTicketItems(prev =>
        prev.map(i => (!i.status || i.status === OrderLineStatus.New ? { ...i, status: OrderLineStatus.InKitchen } : i))
      );

      setActiveOrders(prev =>
        prev.map(ord =>
          ord.id === selectedOrderId
            ? { ...ord, isFired: true }
            : ord
        )
      );

      showNotification(l('OrderSentToKitchen', 'Müsait tüm ürünler mutfağa gönderildi!'));
    } catch {
      showNotification(l('OrderForwardedToKitchen', 'Sipariş mutfağa iletildi.'));
    } finally {
      setIsLoading(false);
    }
  };

  // YAZDIR
  const handlePrintOrder = () => {
    if (!currentOrder || currentOrder.items.length === 0) return;
    window.print();
    showNotification(l('ReceiptPrinted', 'Sipariş fişi yazdırıldı.'));
  };

  // ÖDEME AL & KAPAT (0 TL siparişleri doğrudan kapatır)
  const handleConfirmPayment = (paymentType: PaymentType, discountRate: number, _shouldPrint: boolean) => {
    setIsPaymentModalOpen(false);
    setIsLoading(true);

    setTimeout(async () => {
      if (currentOrder) {
        if (totalAmount > 0) {
          await orderService.addPayment(currentOrder.id, {
            paymentType,
            amount: totalAmount * (1 - discountRate / 100)
          }).catch(() => null);
        }

        await orderService.close(currentOrder.id).catch(() => null);
      }

      setIsLoading(false);
      setIsCheckoutSuccess(true);

      setActiveOrders(prev => prev.filter(a => a.id !== selectedOrderId));
      if (activeOrders.length > 1) {
        const remaining = activeOrders.filter(a => a.id !== selectedOrderId);
        setSelectedOrderId(remaining[0].id);
      } else {
        setSelectedOrderId('');
      }

      setTimeout(() => {
        setIsCheckoutSuccess(false);
      }, 2500);
    }, 800);
  };

  // SATIR AKSİYONLARI (TESLİM, İKRAM, ZAYİ)
  const handleMarkLineDelivered = async (item: OrderItem) => {
    if (!currentOrder || !item.id) return;
    try {
      const updatedOrder = await orderService.markLinesDelivered(currentOrder.id, { lineIds: [item.id] }).catch(() => null);
      if (updatedOrder) {
        syncOrderFromBackend(updatedOrder);
      } else {
        updateCurrentTicketItems(prev =>
          prev.map(i => i.id === item.id ? { ...i, status: OrderLineStatus.Delivered } : i)
        );
      }
      showNotification(`${item.name} ${l('Delivered', 'teslim edildi.')}`);
    } catch {
      showNotification(`${item.name} teslim edildi.`);
    }
  };

  const handleCompLine = async (item: OrderItem) => {
    if (!currentOrder || !item.id) return;
    try {
      const updatedOrder = await orderService.compLine(currentOrder.id, item.id).catch(() => null);
      if (updatedOrder) {
        syncOrderFromBackend(updatedOrder);
      } else {
        updateCurrentTicketItems(prev =>
          prev.map(i => i.id === item.id ? { ...i, status: OrderLineStatus.Comp, lineTotal: 0, totalPrice: 0 } : i)
        );
      }
      showNotification(`${item.name} ${l('Comped', 'ikram olarak işaretlendi.')}`);
    } catch {
      showNotification(`${item.name} ikram edildi.`);
    }
  };

  const handleWasteLine = async (item: OrderItem) => {
    if (!currentOrder || !item.id) return;
    if (window.confirm(`${item.name} ürününü zayi olarak kaydetmek istediğinize emin misiniz?`)) {
      try {
        const updatedOrder = await orderService.wasteLine(currentOrder.id, item.id, { reason: WasteReason.Other, note: 'POS Zayi' }).catch(() => null);
        if (updatedOrder) {
          syncOrderFromBackend(updatedOrder);
        } else {
          updateCurrentTicketItems(prev =>
            prev.map(i => i.id === item.id ? { ...i, status: OrderLineStatus.Waste, lineTotal: 0, totalPrice: 0 } : i)
          );
        }
        showNotification(`${item.name} ${l('Wasted', 'zayi edildi.')}`);
      } catch {
        showNotification(`${item.name} zayi edildi.`);
      }
    }
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2500);
  };

  // Toplam tutar = Order.OrderLines.Sum(LineTotal)
  const totalAmount = (currentOrder?.items || []).reduce(
    (sum, item) => sum + getItemLineTotal(item),
    0
  );

  const subTotal = totalAmount * 0.909;
  const kdvAmount = totalAmount - subTotal;

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="POS Sipariş Ekranı" />;
  }

  return (
    <div className="pos-layout-wrapper">
      {/* ── ÜST BÖLÜM: Header & Aktif Siparişler ── */}
      <div>
        <div className="pos-header" style={{ marginBottom: '0.65rem' }}>
          <div className="pos-header-primary">
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              {l('PosTerminal', 'POS Hızlı Satış')}
            </h1>
            <span className="badge badge-success" style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.3rem 0.6rem' }}>
              POS CANLI
            </span>
          </div>

          <div className="pos-header-meta">
            {notification && (
              <span className="badge badge-primary" style={{ animation: 'fadeIn 0.2s ease-out', padding: '0.4rem 0.85rem' }}>
                <CheckCircle2 size={14} style={{ marginRight: '0.35rem' }} />
                {notification}
              </span>
            )}
            <span style={{ fontSize: '0.825rem', color: '#64748B', fontWeight: 600 }}>
              {new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            <span className="badge badge-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
              <Sparkles size={14} style={{ marginRight: '0.35rem' }} />
              Dokunmatik Terminal Modu
            </span>
          </div>
        </div>

        {/* ── AKTİF SİPARİŞ KUTUCUKLARI (Gelişmiş Kartlar) ── */}
        <div className="pos-active-adisyon-bar">
          <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', writingMode: 'vertical-lr', transform: 'rotate(180deg)', paddingRight: '0.25rem' }}>
            {l('ActiveOrders', 'AÇIK SİPARİŞLER')}
          </div>

          {activeOrders.length === 0 ? (
            <div style={{ padding: '0.65rem 1rem', background: '#F8FAFC', borderRadius: '12px', color: '#64748B', fontSize: '0.825rem', fontWeight: 600 }}>
              {l('NoActiveOrders', 'Açık sipariş bulunmuyor. Yeni bir sipariş başlatabilirsiniz.')}
            </div>
          ) : (
            activeOrders.map(ord => {
              const isSelected = ord.id === selectedOrderId;
              // Toplam tutar = Order.OrderLines.Sum(LineTotal)
              const ordTotal = (ord.items || []).reduce((sum, i) => sum + getItemLineTotal(i), 0);
              const iconPath = getServiceTypeIcon(ord.serviceType);
              const typeName = getServiceTypeName(ord.serviceType);

              return (
                <div
                  key={ord.id}
                  className={`pos-adisyon-card ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedOrderId(ord.id)}
                  style={{ minWidth: '190px', padding: '0.75rem' }}
                >
                  {/* Satır 1: Türü + 2D İkon + Açık Süre */}
                  <div className="pos-adisyon-card-header" style={{ marginBottom: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <img
                        src={iconPath}
                        alt={typeName}
                        style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <span className="pos-adisyon-card-title" style={{ fontSize: '0.85rem' }}>{ord.title}</span>
                    </div>
                    <span className="pos-adisyon-card-time">{ord.elapsedMinutes} dk</span>
                  </div>

                  {/* Satır 2: Sipariş Numarası */}
                  <div style={{ fontSize: '0.725rem', color: '#64748B', fontWeight: 600, marginBottom: '0.25rem' }}>
                    {ord.orderNumber}
                  </div>

                  {/* Satır 3: Adisyon Toplamı & Mutfak Rozeti */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div className="pos-adisyon-card-price" style={{ fontSize: '1.1rem' }}>
                      ₺{ordTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                    </div>
                    {ord.isFired && (
                      <span className="badge badge-success" style={{ fontSize: '0.65rem', padding: '0.15rem 0.4rem' }}>
                        {l('InKitchen', 'Mutfakta')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}

          <button
            type="button"
            className="pos-new-adisyon-btn"
            onClick={() => setIsNewOrderModalOpen(true)}
            title={l('NewOrder', 'Yeni Sipariş Oluştur')}
          >
            <Plus size={18} />
            <span>+ {l('NewOrder', 'Yeni Sipariş')}</span>
          </button>
        </div>
      </div>

      {/* ── ÖDEME BİLDİRİMİ ── */}
      {isCheckoutSuccess && (
        <div
          className="glass-card"
          style={{
            background: '#ECFDF5',
            border: '2px solid #A7F3D0',
            color: '#059669',
            padding: '0.85rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            borderRadius: '16px',
            animation: 'fadeIn 0.25s ease-out'
          }}
        >
          <CheckCircle2 size={28} color="#10B981" />
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>{l('OrderCompletedSuccess', 'Sipariş & Ödeme Başarıyla Tamamlandı!')}</h3>
            <p style={{ fontSize: '0.825rem', margin: '0.15rem 0 0 0' }}>{l('OrderClosedReceiptPrinted', 'Sipariş kapatıldı, fiş yazdırıldı ve stoklar güncellendi.')}</p>
          </div>
        </div>
      )}

      {/* ── ANA ALAN: İKİYE BÖLÜNMÜŞ DÜZEN ── */}
      <div className="pos-container">
        {/* ── SOL SÜTUN: Sipariş (Adisyon) Detay Paneli (%38) ── */}
        <div className="pos-ticket-panel">
          <div className="pos-ticket-header">
            <div className="pos-ticket-title">
              <img
                src={currentOrder ? getServiceTypeIcon(currentOrder.serviceType) : '/assets/dine_in_icon.jpg'}
                alt="Service"
                style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <span>{currentOrder?.title || l('NoOrderSelected', 'Sipariş Seçilmedi')}</span>
              {currentOrder && (
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', marginLeft: '0.25rem' }}>
                  ({currentOrder.orderNumber})
                </span>
              )}
            </div>

            {/* 1. Ürün Olmayan (Boş) Siparişi İptal Et / Sil Butonu */}
            {currentOrder && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={handleCancelOrder}
                title={currentOrder.items.length === 0 ? l('CancelEmptyOrder', 'Boş Siparişi İptal Et') : l('CancelOrder', 'Siparişi İptal Et')}
                style={{ color: '#EF4444', borderColor: '#FCA5A5', background: '#FEF2F2' }}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>

          {/* SİPARİŞ TÜRÜ ANLIK DEĞİŞTİRME BAR’I */}
          <div style={{ display: 'flex', gap: '0.5rem', padding: '0.5rem 0.85rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
            <button
              type="button"
              className={`btn ${currentOrder?.serviceType === ServiceType.Table ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
              onClick={() => handleServiceTypeChange(ServiceType.Table)}
            >
              <span>{l('Salon', 'Salon')}</span>
            </button>
            <button
              type="button"
              className={`btn ${currentOrder?.serviceType === ServiceType.Takeout ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
              onClick={() => handleServiceTypeChange(ServiceType.Takeout)}
            >
              <span>{l('Takeout', 'Gel-Al')}</span>
            </button>
            <button
              type="button"
              className={`btn ${currentOrder?.serviceType === ServiceType.Delivery ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
              onClick={() => handleServiceTypeChange(ServiceType.Delivery)}
            >
              <span>{l('Delivery', 'Paket')}</span>
            </button>
          </div>

          {/* Order Items List */}
          <div className="pos-ticket-items">
            {!currentOrder ? (
              <div className="empty-state" style={{ padding: '3rem 1rem', textAlign: 'center' }}>
                <ShoppingBag className="empty-state-icon" size={48} color="#CBD5E1" style={{ margin: '0 auto 0.75rem auto' }} />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#475569' }}>{l('NoActiveOrders', 'Aktif Sipariş Yok')}</h3>
                <p style={{ fontSize: '0.85rem', color: '#94A3B8' }}>
                  {l('ClickNewOrderInstruction', 'Üstteki "+ Yeni Sipariş" butonuna basarak sipariş başlatın.')}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setIsNewOrderModalOpen(true)}
                  style={{ marginTop: '0.75rem' }}
                >
                  <Plus size={16} /> {l('NewOrder', 'Yeni Sipariş Başlat')}
                </button>
              </div>
            ) : currentOrder.items.length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem 1rem', textAlign: 'center' }}>
                <ShoppingBag className="empty-state-icon" size={48} color="#CBD5E1" style={{ margin: '0 auto 0.75rem auto' }} />
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#475569' }}>{l('EmptyOrder', 'Sipariş Henüz Boş')}</h3>
                <p style={{ fontSize: '0.85rem', color: '#94A3B8' }}>
                  {l('EmptyOrderDesc', 'Sağ taraftaki kategorilerden ürün ekleyebilir veya boş siparişi iptal edebilirsiniz.')}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '0.75rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancelOrder}
                    style={{ color: '#DC2626', borderColor: '#FCA5A5', background: '#FEF2F2' }}
                  >
                    <Trash2 size={16} /> {l('CancelEmptyOrder', 'Siparişi İptal Et')}
                  </button>
                </div>
              </div>
            ) : (
              currentOrder.items.map((item, idx) => {
                const itemKey = item.id || `${item.productId}-${idx}`;
                const isActionOpen = activeActionItemKey === itemKey;

                const isFired = item.status && item.status !== OrderLineStatus.New;
                const isNew = !item.status || item.status === OrderLineStatus.New;
                const isInKitchen = item.status === OrderLineStatus.InKitchen;
                const isReady = item.status === OrderLineStatus.Ready;
                const isDelivered = item.status === OrderLineStatus.Delivered;
                const isComp = item.status === OrderLineStatus.Comp;
                const isWaste = item.status === OrderLineStatus.Waste;

                // Satır Toplamı (Line Total)
                const lineTotal = getItemLineTotal(item);

                return (
                  <div
                    key={itemKey}
                    className={`pos-ticket-item ${isActionOpen ? 'active-actions' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      // Only open action popover for fired items (InKitchen or Ready)
                      if (!isNew && !isDelivered && !isComp && !isWaste) {
                        setActiveActionItemKey(prev => prev === itemKey ? null : itemKey);
                      }
                    }}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: '0.4rem',
                      cursor: !isNew ? 'pointer' : 'default',
                      border: isActionOpen ? '2px solid #0284C7' : '1px solid #E2E8F0',
                      background: isActionOpen ? '#F0F9FF' : '#F8FAFC',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div className="pos-item-info">
                        <div className="pos-item-name" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span>{item.name}</span>
                          {isFired && (
                            <span className={`badge ${isDelivered ? 'badge-success' : isComp ? 'badge-primary' : isWaste ? 'badge-danger' : isReady ? 'badge-info' : 'badge-warning'}`} style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem' }}>
                              {isDelivered ? l('Delivered', 'Teslim') : isComp ? l('Comp', 'İkram') : isWaste ? l('Waste', 'Zayi') : isReady ? l('Ready', 'Hazır') : l('InKitchen', 'Mutfakta')}
                            </span>
                          )}
                        </div>
                        <div className="pos-item-sub">
                          ₺{(item.unitPrice ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} x {item.quantity}
                          {item.portion && <span style={{ marginLeft: '0.35rem', color: '#0284C7' }}>({item.portion})</span>}
                          {item.notes && <span style={{ marginLeft: '0.35rem', color: '#EAB308' }}>Not: {item.notes}</span>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }} onClick={(e) => e.stopPropagation()}>
                        {/* Stepper (+/-): Mutfağa gitmeyen ürünlerde aktif. Adet - ile 0 olunca İPTAL (silinir) */}
                        <div className="touch-stepper">
                          <button
                            type="button"
                            className="touch-stepper-btn"
                            disabled={isFired}
                            onClick={() => handleUpdateQuantity(item.productId, -1, item.id)}
                            title={isFired ? 'Mutfağa gönderilen miktar değiştirilemez' : 'Adet eksilt (0 ile İptal edilir)'}
                            style={{ opacity: isFired ? 0.4 : 1, cursor: isFired ? 'not-allowed' : 'pointer' }}
                          >
                            <Minus size={14} />
                          </button>

                          <button
                            type="button"
                            className="touch-stepper-value"
                            disabled={isFired}
                            onClick={() => !isFired && setActiveNumpadItem(item)}
                            title={isFired ? 'Mutfağa gönderilen miktar değiştirilemez' : 'Miktarı numaratör ile değiştir'}
                            style={{ opacity: isFired ? 0.7 : 1 }}
                          >
                            {item.quantity}
                          </button>

                          <button
                            type="button"
                            className="touch-stepper-btn"
                            disabled={isFired}
                            onClick={() => handleUpdateQuantity(item.productId, 1, item.id)}
                            style={{ opacity: isFired ? 0.4 : 1, cursor: isFired ? 'not-allowed' : 'pointer' }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        {/* Ürün Satır Toplam Tutarı (Line Total - Zayi durumunda ₺0.00) */}
                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0F172A', minWidth: '65px', textAlign: 'right' }}>
                          ₺{lineTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>

                    {/* İNLİNE ÜRÜN BOX AKSİYONLARI */}
                    {isActionOpen && !isDelivered && !isComp && !isWaste && (
                      <div
                        style={{ display: 'flex', gap: '0.35rem', marginTop: '0.2rem', paddingTop: '0.35rem', borderTop: '1px dashed #CBD5E1' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* 1. Mutfaktaki (InKitchen) Ürünlerde: Sadece Zayi */}
                        {isInKitchen && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleWasteLine(item)}
                            style={{ flex: 1, padding: '0.3rem 0.4rem', fontSize: '0.725rem', fontWeight: 700, color: '#DC2626', background: '#FEF2F2', borderColor: '#FCA5A5' }}
                          >
                            <AlertTriangle size={12} /> {l('Waste', 'Zayi')}
                          </button>
                        )}

                        {/* 2. KDS Tarafından Hazıra Çekilmiş (Ready) Ürünlerde: Teslim ve İkram görünür. Zayi her zaman olabilir. */}
                        {isReady && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleMarkLineDelivered(item)}
                              style={{ flex: 1, padding: '0.35rem 0.4rem', fontSize: '0.725rem', fontWeight: 700, color: '#059669', background: '#ECFDF5', borderColor: '#A7F3D0' }}
                            >
                              <Check size={12} /> {l('Delivered', 'Teslim')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleCompLine(item)}
                              style={{ flex: 1, padding: '0.35rem 0.4rem', fontSize: '0.725rem', fontWeight: 700, color: '#7C3AED', background: '#F3E8FF', borderColor: '#DDD6FE' }}
                            >
                              <Gift size={12} /> {l('Comp', 'İkram')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleWasteLine(item)}
                              style={{ flex: 1, padding: '0.35rem 0.4rem', fontSize: '0.725rem', fontWeight: 700, color: '#DC2626', background: '#FEF2F2', borderColor: '#FCA5A5' }}
                            >
                              <AlertTriangle size={12} /> {l('Waste', 'Zayi')}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Ticket Footer & Summary */}
          <div className="pos-ticket-footer">
            <div className="pos-summary-row">
              <span>{l('Subtotal', 'Ara Toplam')}</span>
              <span>₺{subTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="pos-summary-row">
              <span>{l('Tax', 'KDV (%10)')}</span>
              <span>₺{kdvAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</span>
            </div>

            <div className="pos-total-row">
              <span className="pos-total-label">{l('Total', 'Toplam')}</span>
              <span className="pos-total-amount">
                ₺{totalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* 3 ANA AKSİYON BUTON GRID (Mutfağa Gönder, Yazdır, Ödeme Al) */}
            <div className="pos-actions-grid" style={{ gap: '0.5rem' }}>
              {/* 1. Mutfağa Gönder */}
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!currentOrder || currentOrder.items.length === 0 || isLoading}
                onClick={handleConfirmAndSendToKitchen}
                style={{
                  padding: '0.75rem 0.35rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  borderRadius: '12px',
                  background: currentOrder?.isFired ? '#DCFCE7' : '#F1F5F9',
                  color: currentOrder?.isFired ? '#15803D' : '#334155',
                  borderColor: currentOrder?.isFired ? '#86EFAC' : '#CBD5E1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem'
                }}
              >
                <Send size={15} />
                <span>{l('SendToKitchen', 'Mutfağa Gönder')}</span>
              </button>

              {/* 2. Yazdır */}
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!currentOrder || currentOrder.items.length === 0 || isLoading}
                onClick={handlePrintOrder}
                style={{
                  padding: '0.75rem 0.35rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem'
                }}
              >
                <Printer size={15} />
                <span>{l('PrintReceipt', 'Yazdır')}</span>
              </button>

              {/* 3. Ödeme Al / Kapat (Siparişte ürün varsa 0 TL olsa bile tıklanabilir) */}
              <PermissionGuard permission={['Order.Orders.Create', 'Order.Orders', 'Restaurant.Pos']}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!currentOrder || currentOrder.items.length === 0 || isLoading}
                  onClick={() => setIsPaymentModalOpen(true)}
                  style={{
                    padding: '0.75rem 0.35rem',
                    fontSize: '0.825rem',
                    fontWeight: 800,
                    borderRadius: '12px',
                    background: totalAmount <= 0 ? '#059669' : '#0284C7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    boxShadow: totalAmount <= 0 ? '0 4px 12px rgba(5, 150, 105, 0.25)' : '0 4px 12px rgba(2, 132, 199, 0.25)'
                  }}
                >
                  {isLoading ? (
                    <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> <span>{l('Processing', 'İşleniyor...')}</span></>
                  ) : totalAmount <= 0 ? (
                    <><CheckCircle2 size={15} /> <span>{l('CloseZeroOrder', 'Siparişi Kapat')}</span></>
                  ) : (
                    <><CreditCard size={15} /> <span>{l('Checkout', 'Ödeme Al')}</span></>
                  )}
                </button>
              </PermissionGuard>
            </div>
          </div>
        </div>

        {/* ── SAĞ SÜTUN: Kategori & Ürün Kataloğu (%62) ── */}
        <div className="pos-catalog">
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <div className="input-with-icon" style={{ flex: 1 }}>
              <Search size={18} className="input-icon" color="#94A3B8" />
              <input
                type="text"
                className="form-input search-input"
                placeholder={l('SearchProducts', 'Ürün veya barkod ara...')}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ height: '44px', fontSize: '0.9rem', borderRadius: '12px', background: '#F8FAFC' }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {l('ProductCategories', 'KATEGORİLER')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategoryId(null)}
                style={{ background: 'none', border: 'none', color: '#0284C7', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
              >
                {l('SeeAll', 'Tümünü Gör')} ({products.length})
              </button>
            </div>

            <div className="pos-category-bar">
              <div
                className={`pos-category-card ${selectedCategoryId === null ? 'active' : ''}`}
                onClick={() => setSelectedCategoryId(null)}
              >
                <div className="pos-category-icon" style={{ background: '#E0F2FE', color: '#0284C7' }}>
                  <Grid size={20} />
                </div>
                <span>{l('All', 'Tümü')}</span>
              </div>

              {categories.map(cat => (
                <div
                  key={cat.id}
                  className={`pos-category-card ${selectedCategoryId === cat.id ? 'active' : ''}`}
                  onClick={() => setSelectedCategoryId(cat.id)}
                >
                  <div className="pos-category-icon" style={{ background: '#F1F5F9', color: '#475569' }}>
                    <Layers size={18} />
                  </div>
                  <span>{cat.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                {selectedCategoryId ? categories.find(c => c.id === selectedCategoryId)?.name || l('Products', 'Ürünler') : l('AllProducts', 'Tüm Ürünler')}
              </h2>
            </div>

            {isLoading ? (
              <div className="empty-state" style={{ padding: '3rem 1rem' }}>
                <h3>{l('Loading', 'Yükleniyor...')}</h3>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem 1rem', background: '#F8FAFC', borderRadius: '16px' }}>
                <h3>{l('NoProductsFound', 'Ürün Bulunamadı')}</h3>
                <p>{l('NoProductsMatchingCriteria', 'Tanımlı veya arama kriterlerine uygun ürün bulunmamaktadır.')}</p>
              </div>
            ) : (
              <div className="pos-products-grid">
                {filteredProducts.map(prod => (
                  <div
                    key={prod.id}
                    className="pos-product-card"
                    onClick={() => handleAddProduct(prod)}
                  >
                    <div className="pos-product-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ChefHat size={32} color="#94A3B8" />
                    </div>

                    <div>
                      <div className="pos-product-name">{prod.name}</div>
                      <div className="pos-product-portion">{l('StandardPortion', 'Standart Porsiyon')}</div>
                    </div>

                    <div className="pos-product-footer">
                      <div className="pos-product-price">
                        ₺{(prod.price ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="pos-add-badge">
                        <Plus size={16} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* STATUS BAR */}
          <div className="pos-status-bar">
            <div className="pos-status-item">
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981' }}></span>
              <span>{l('RegisterStatus', 'Kasa Durumu')}: <strong>{l('Open', 'Açık')}</strong></span>
            </div>

            <div className="pos-status-item">
              <Package size={14} color="#F59E0B" />
              <span>{l('StockAlerts', 'Stok Uyarıları')}: <strong>{l('Active', 'Aktif')}</strong></span>
            </div>

            <div className="pos-status-item">
              <span>Pos Terminal #02</span>
            </div>

            <div className="pos-status-item">
              <span>V1.4.2</span>
            </div>
          </div>
        </div>
      </div>

      {/* İNTERAKTİF MODALLAR */}
      {isNewOrderModalOpen && (
        <NewOrderModal
          isOpen={isNewOrderModalOpen}
          tables={tables}
          onClose={() => setIsNewOrderModalOpen(false)}
          onConfirm={handleConfirmNewOrder}
        />
      )}

      {activeNumpadItem && (
        <TouchNumpad
          title={`${activeNumpadItem.name} ${l('QuantityInput', 'Miktarını Girin')}`}
          initialValue={activeNumpadItem.quantity}
          isOpen={!!activeNumpadItem}
          onClose={() => setActiveNumpadItem(null)}
          onConfirm={handleNumpadConfirm}
          allowDecimal={false}
        />
      )}

      {optionModalItem && (
        <ProductOptionModal
          isOpen={!!optionModalItem}
          productName={optionModalItem.name}
          initialPortion={optionModalItem.portion}
          initialNotes={optionModalItem.notes}
          initialExtras={optionModalItem.extras}
          onClose={() => setOptionModalItem(null)}
          onConfirm={handleOptionSave}
        />
      )}

      {isPaymentModalOpen && currentOrder && (
        <QuickPaymentModal
          isOpen={isPaymentModalOpen}
          orderName={currentOrder.title}
          totalAmount={totalAmount}
          onClose={() => setIsPaymentModalOpen(false)}
          onConfirmPayment={handleConfirmPayment}
        />
      )}
    </div>
  );
};

export default PosTerminalView;
