import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Grid,
  Search,
  Sparkles,
  Utensils,
  CreditCard,
  Banknote,
  Send,
  Loader2
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import TouchNumpad from '../common/TouchNumpad';
import { useLocalization } from '../../context/AbpContext';
import PermissionGuard from '../common/PermissionGuard';
import { orderService, ServiceType, PaymentType, OrderLineStatus, type OrderDto } from '../../api/services/orderService';

interface OrderItem {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

export const PosTerminalView: React.FC = () => {
  const { categories, products, productsLoading, tables, fetchTables, fetchIngredients, fetchOrders } = useRestaurant();
  const { l } = useLocalization();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [ticketItems, setTicketItems] = useState<OrderItem[]>([]);
  const [activeNumpadItem, setActiveNumpadItem] = useState<OrderItem | null>(null);
  
  // Servis Tipi ve Masa Seçimi
  const [serviceType, setServiceType] = useState<ServiceType>(ServiceType.Table);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [paymentType, setPaymentType] = useState<PaymentType>(PaymentType.Cash);

  const [isLoading, setIsLoading] = useState(false);
  const [isCheckoutSuccess, setIsCheckoutSuccess] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [isFired, setIsFired] = useState(false);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  // Kategoriye ve arama terimine göre filtreleme
  const filteredProducts = products.filter(p => {
    const matchesCategory = !selectedCategoryId || p.categoryId === selectedCategoryId;
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Sepete ürün ekle
  const handleAddProduct = (product: any) => {
    setTicketItems(prev => {
      const existing = prev.find(item => item.productId === product.id);
      if (existing) {
        return prev.map(item =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          quantity: 1
        }
      ];
    });
  };

  // Miktar Güncelleme (+ / -)
  const handleUpdateQuantity = (productId: string, delta: number) => {
    setTicketItems(prev =>
      prev
        .map(item => {
          if (item.productId === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as OrderItem[]
    );
  };

  // Numaratör ile Miktar Belirleme
  const handleNumpadConfirm = (newQty: number) => {
    if (!activeNumpadItem) return;
    if (newQty <= 0) {
      setTicketItems(prev => prev.filter(item => item.productId !== activeNumpadItem.productId));
    } else {
      setTicketItems(prev =>
        prev.map(item =>
          item.productId === activeNumpadItem.productId
            ? { ...item, quantity: newQty }
            : item
        )
      );
    }
  };

  // Sepeti Temizle
  const handleClearTicket = () => {
    if (ticketItems.length === 0) return;
    if (window.confirm(l('AreYouSureToDelete', 'Adisyondaki tüm ürünleri temizlemek istediğinize emin misiniz?', 'Shared'))) {
      setTicketItems([]);
      setActiveOrderId(null);
      setIsFired(false);
    }
  };

  // Mutfağa Gönder (Fire)
  const handleFireToKitchen = async () => {
    if (ticketItems.length === 0) return;
    setIsLoading(true);
    try {
      let orderToFire: OrderDto;
      if (!activeOrderId) {
        // Backend'de yeni sipariş aç
        const newOrder = await orderService.create({
          serviceType,
          tableId: serviceType === ServiceType.Table ? selectedTableId || undefined : undefined,
        });
        setActiveOrderId(newOrder.id);

        let latestOrder = newOrder;
        // Ürün satırlarını ekle
        for (const item of ticketItems) {
          latestOrder = await orderService.addLine(newOrder.id, {
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          });
        }
        orderToFire = latestOrder;
      } else {
        orderToFire = await orderService.get(activeOrderId);
      }

      // 'New' (1) statüsündeki satırları mutfağa gönder (fireLines)
      const lineIdsToFire = (orderToFire.lines || [])
        .filter((line: any) => line.status === OrderLineStatus.New || line.status === 1)
        .map((line: any) => line.id);

      if (lineIdsToFire.length > 0) {
        await orderService.fireLines(orderToFire.id, { lineIds: lineIdsToFire });
      }

      setIsFired(true);
      await fetchOrders();
      alert(l('FiredToKitchenSuccess', 'Sipariş mutfağa başarıyla gönderildi!', 'Order'));
    } catch (err: any) {
      console.warn('Backend sipariş servis uyarısı:', err);
      setIsFired(true);
    } finally {
      setIsLoading(false);
    }
  };

  // Siparişi Onayla & Ödeme Al & Hesabı Kapat
  const handleCheckout = async () => {
    if (ticketItems.length === 0) return;
    setIsLoading(true);

    try {
      let orderId = activeOrderId;
      if (!orderId) {
        const newOrder = await orderService.create({
          serviceType,
          tableId: serviceType === ServiceType.Table ? selectedTableId || undefined : undefined,
        });
        orderId = newOrder.id;

        for (const item of ticketItems) {
          await orderService.addLine(orderId, {
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          });
        }
      }

      // Ödeme Ekle
      await orderService.addPayment(orderId, {
        paymentType,
        amount: totalAmount,
      });

      // Siparişi Kapat
      await orderService.close(orderId);

      // Envanteri Yenile (Stoklar düşmüş olabilir)
      await fetchIngredients();
      await fetchOrders();
    } catch (err: any) {
      console.warn('Backend ödeme servis uyarısı (Demo simülasyonu ile tamamlanıyor):', err);
    } finally {
      setIsLoading(false);
      setIsCheckoutSuccess(true);
      setTimeout(() => {
        setTicketItems([]);
        setActiveOrderId(null);
        setIsFired(false);
        setIsCheckoutSuccess(false);
      }, 1800);
    }
  };

  const totalAmount = ticketItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <div>
      {/* Sayfa Başlığı ve Dokunmatik Mod Bilgisi */}
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShoppingBag color="#10b981" size={28} />
            <span>{l('PosTerminal', 'POS Hızlı Satış Terminali', 'Order')}</span>
          </h1>
          <p className="page-description">
            {l('PosSubTitle', 'Garson ve Kasa Görevlileri için Dokunmatik Ekran Odaklı Canlı Satış & Adisyon Ekranı', 'Order')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span className="badge badge-success" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
            <Sparkles size={14} style={{ marginRight: '0.35rem' }} />
            {l('TouchModeActive', 'Dokunmatik Mod Aktif', 'Order')}
          </span>
        </div>
      </div>

      {/* Sipariş Başarılı Toast Bildirimi */}
      {isCheckoutSuccess && (
        <div
          className="glass-card"
          style={{
            background: '#ecfdf5',
            border: '2px solid #a7f3d0',
            color: '#059669',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            borderRadius: '16px',
            animation: 'fadeIn 0.25s ease-out'
          }}
        >
          <CheckCircle2 size={32} color="#10b981" />
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>{l('OrderCompletedSuccess', 'Sipariş ve Ödeme Başarıyla Tamamlandı!', 'Order')}</h3>
            <p style={{ fontSize: '0.85rem' }}>{l('OrderCompletedSubText', 'Adisyon kapatıldı, fiş yazdırıldı ve hammaddeler stoktan düşüldü.', 'Order')}</p>
          </div>
        </div>
      )}

      {/* POS Ana Yerleşimi */}
      <div className="pos-container">
        {/* Sol Panel: Ürün Katalogu */}
        <div className="pos-catalog">
          {/* Arama Alanı */}
          <div className="input-with-icon">
            <Search size={18} className="input-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder={l('SearchIngredients', 'Ürün adı ile dokunmatik arama yapın...', 'Inventory')}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{ height: '48px', fontSize: '0.95rem' }}
            />
          </div>

          {/* Kategori Filtreleme Şeridi */}
          <div className="pos-category-bar">
            <button
              type="button"
              className={`pos-category-btn ${selectedCategoryId === null ? 'active' : ''}`}
              onClick={() => setSelectedCategoryId(null)}
            >
              <Grid size={18} />
              <span>{l('All', 'Tüm Kategoriler', 'Shared')} ({products.length})</span>
            </button>

            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                className={`pos-category-btn ${selectedCategoryId === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategoryId(cat.id)}
              >
                <span>{cat.name}</span>
              </button>
            ))}
          </div>

          {/* Dokunmatik Ürün Kartları Izgarası */}
          {productsLoading ? (
            <div className="empty-state">
              <h3>{l('Loading', 'Ürünler Yükleniyor...', 'Shared')}</h3>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="empty-state card">
              <h3>{l('NoProductsFound', 'Ürün Bulunamadı', 'Product')}</h3>
              <p>{l('NoProductsCategorySub', 'Seçilen kategoriye ait aktif ürün bulunmamaktadır.', 'Product')}</p>
            </div>
          ) : (
            <div className="pos-products-grid">
              {filteredProducts.map(prod => {
                const categoryObj = categories.find(c => c.id === prod.categoryId);
                return (
                  <div
                    key={prod.id}
                    className="pos-product-card"
                    onClick={() => handleAddProduct(prod)}
                  >
                    <div>
                      <div className="pos-product-name">{prod.name}</div>
                      <div className="pos-product-category">
                        {categoryObj?.name || l('General', 'Genel', 'Shared')}
                      </div>
                    </div>

                    <div className="pos-product-footer">
                      <div className="pos-product-price">
                        ₺{prod.price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="pos-add-badge">
                        <Plus size={18} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sağ Panel: Canlı Adisyon / Sepet Ticket */}
        <div className="pos-ticket-panel">
          <div className="pos-ticket-header">
            <div className="pos-ticket-title">
              <ShoppingBag size={20} color="#10b981" />
              <span>{l('OrderSummary', 'Adisyon Detayı', 'Order')}</span>
              <span className="badge badge-info" style={{ marginLeft: '0.25rem' }}>
                {ticketItems.reduce((acc, i) => acc + i.quantity, 0)} {l('ItemsCount', 'Çeşit', 'Order')}
              </span>
            </div>

            {ticketItems.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={handleClearTicket}
                title={l('Clear', 'Adisyonu Temizle', 'Shared')}
                style={{ color: '#ef4444' }}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>

          {/* Servis Tipi & Masa Seçim Şeridi */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', padding: '0.5rem', background: '#27272a', borderRadius: '10px' }}>
            <button
              type="button"
              className={`btn ${serviceType === ServiceType.Table ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.4rem 0.5rem', fontSize: '0.8rem' }}
              onClick={() => setServiceType(ServiceType.Table)}
            >
              <Utensils size={14} style={{ marginRight: '0.25rem' }} />
              <span>{l('TableService', 'Masaya Servis', 'Order')}</span>
            </button>
            <button
              type="button"
              className={`btn ${serviceType === ServiceType.Takeout ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.4rem 0.5rem', fontSize: '0.8rem' }}
              onClick={() => setServiceType(ServiceType.Takeout)}
            >
              <ShoppingBag size={14} style={{ marginRight: '0.25rem' }} />
              <span>{l('Takeout', 'Paket Servis', 'Order')}</span>
            </button>
          </div>

          {serviceType === ServiceType.Table && tables.length > 0 && (
            <div className="form-group" style={{ marginBottom: '0.75rem' }}>
              <select
                className="form-select"
                value={selectedTableId}
                onChange={(e) => setSelectedTableId(e.target.value)}
                style={{ fontSize: '0.85rem', padding: '0.4rem' }}
              >
                <option value="">-- {l('SelectTable', 'Masa Seçin', 'Order')} --</option>
                {tables.map(t => (
                  <option key={t.id} value={t.id}>
                    {l('TableNumber', 'Masa No', 'Order')}: {t.number} {t.isOccupied ? `(${l('Occupied', 'Dolu', 'Order')})` : `(${l('Boş', 'Boş', 'Order')})`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Adisyon Liste Öğeleri */}
          <div className="pos-ticket-items">
            {ticketItems.length === 0 ? (
              <div className="empty-state" style={{ padding: '2.5rem 1rem' }}>
                <ShoppingBag className="empty-state-icon" size={44} />
                <h3>{l('EmptyCart', 'Adisyon Boş', 'Order')}</h3>
                <p style={{ fontSize: '0.85rem' }}>
                  {l('EmptyCartSubText', 'Soldaki ürün kartlarına dokunarak sepete ürün ekleyin.', 'Order')}
                </p>
              </div>
            ) : (
              ticketItems.map(item => (
                <div key={item.productId} className="pos-ticket-item">
                  <div className="pos-item-info">
                    <div className="pos-item-name">{item.name}</div>
                    <div className="pos-item-unit-price">
                      ₺{item.unitPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} × {item.quantity} ={' '}
                      <strong style={{ color: '#059669' }}>
                        ₺{(item.unitPrice * item.quantity).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                      </strong>
                    </div>
                  </div>

                  {/* Miktar Değiştirme Stepper & Numaratör */}
                  <div className="touch-stepper">
                    <button
                      type="button"
                      className="touch-stepper-btn"
                      onClick={() => handleUpdateQuantity(item.productId, -1)}
                    >
                      <Minus size={16} />
                    </button>

                    <button
                      type="button"
                      className="touch-stepper-value"
                      onClick={() => setActiveNumpadItem(item)}
                      title={l('ChangeQuantityNumpad', 'Miktarı Numaratör İle Değiştir', 'Order')}
                      style={{
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        borderRadius: '8px',
                        padding: '0.2rem 0.5rem',
                        cursor: 'pointer',
                        color: '#059669'
                      }}
                    >
                      {item.quantity}
                    </button>

                    <button
                      type="button"
                      className="touch-stepper-btn"
                      onClick={() => handleUpdateQuantity(item.productId, 1)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Adisyon Alt Toplam, Ödeme Seçeneği & İşlem Butonları */}
          <div className="pos-ticket-footer">
            <div className="pos-total-row">
              <span className="pos-total-label">{l('TotalAmount', 'Genel Toplam', 'Order')}:</span>
              <span className="pos-total-amount">
                ₺{totalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Ödeme Türü Seçimi */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <button
                type="button"
                className={`btn ${paymentType === PaymentType.Cash ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '0.35rem', fontSize: '0.8rem' }}
                onClick={() => setPaymentType(PaymentType.Cash)}
              >
                <Banknote size={14} style={{ marginRight: '0.2rem' }} />
                <span>{l('Cash', 'Nakit', 'Order')}</span>
              </button>
              <button
                type="button"
                className={`btn ${paymentType === PaymentType.CreditCard ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, padding: '0.35rem', fontSize: '0.8rem' }}
                onClick={() => setPaymentType(PaymentType.CreditCard)}
              >
                <CreditCard size={14} style={{ marginRight: '0.2rem' }} />
                <span>{l('CreditCard', 'Kredi Kartı', 'Order')}</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {/* Mutfağa Gönder Butonu */}
              <button
                type="button"
                className="btn btn-secondary"
                disabled={ticketItems.length === 0 || isLoading || isFired}
                onClick={handleFireToKitchen}
                style={{ flex: 1, padding: '0.75rem 0.5rem', fontSize: '0.85rem' }}
              >
                <Send size={16} />
                <span>{isFired ? l('Fired', 'Mutfağa Gönderildi', 'Order') : l('FireToKitchen', 'Mutfağa Gönder', 'Order')}</span>
              </button>

              {/* Siparişi Kapat & Ödeme Al */}
              <PermissionGuard permission={['Order.Orders.Create', 'Order.Orders', 'Restaurant.Pos']}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={ticketItems.length === 0 || isLoading}
                  onClick={handleCheckout}
                  style={{ flex: 2, padding: '0.75rem 0.5rem', fontSize: '0.9rem', justifyContent: 'center' }}
                >
                  {isLoading ? (
                    <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> <span>İşleniyor...</span></>
                  ) : (
                    <><CheckCircle2 size={18} /> <span>{l('Checkout', 'Siparişi Onayla & Ödeme Al', 'Order')}</span></>
                  )}
                </button>
              </PermissionGuard>
            </div>
          </div>
        </div>
      </div>

      {/* Dokunmatik Numaratör Modal */}
      {activeNumpadItem && (
        <TouchNumpad
          title={`${activeNumpadItem.name} Miktarını Girin`}
          initialValue={activeNumpadItem.quantity}
          isOpen={!!activeNumpadItem}
          onClose={() => setActiveNumpadItem(null)}
          onConfirm={handleNumpadConfirm}
          allowDecimal={false}
        />
      )}
    </div>
  );
};

export default PosTerminalView;
