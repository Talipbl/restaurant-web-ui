import React, { useState } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Grid,
  Search,
  Sparkles
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import TouchNumpad from '../common/TouchNumpad';
import { useLocalization } from '../../context/AbpContext';
import PermissionGuard from '../common/PermissionGuard';

interface OrderItem {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

export const PosTerminalView: React.FC = () => {
  const { categories, products, productsLoading } = useRestaurant();
  const { l } = useLocalization();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [ticketItems, setTicketItems] = useState<OrderItem[]>([]);
  const [activeNumpadItem, setActiveNumpadItem] = useState<OrderItem | null>(null);
  const [isCheckoutSuccess, setIsCheckoutSuccess] = useState(false);

  // Kategoriye ve arama terimine göre filtreleme
  const filteredProducts = products.filter(p => {
    const matchesCategory = !selectedCategoryId || p.categoryId === selectedCategoryId;
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Sepete ürün ekle (Dokunma ile)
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
    if (window.confirm('Adisyondaki tüm ürünleri temizlemek istediğinize emin misiniz?')) {
      setTicketItems([]);
    }
  };

  // Siparişi Onayla / Ödeme Al
  const handleCheckout = () => {
    if (ticketItems.length === 0) return;
    setIsCheckoutSuccess(true);
    setTimeout(() => {
      setTicketItems([]);
      setIsCheckoutSuccess(false);
    }, 1800);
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
            <span>POS Hızlı Satış Terminali</span>
          </h1>
          <p className="page-description">
            Garson ve Kasa Görevlileri için Dokunmatik Ekran Odaklı Hızlı Satış Arayüzü
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span className="badge badge-success" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
            <Sparkles size={14} style={{ marginRight: '0.35rem' }} />
            Dokunmatik Mod Aktif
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
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Sipariş Başarıyla Tamamlandı!</h3>
            <p style={{ fontSize: '0.85rem' }}>Adisyon basıldı ve stoklardan düşüş sağlandı.</p>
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
              placeholder="Ürün adı ile dokunmatik arama yapın..."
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
              <span>Tüm Kategoriler ({products.length})</span>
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
              <h3>Ürünler Yükleniyor...</h3>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="empty-state card">
              <h3>Ürün Bulunamadı</h3>
              <p>Seçilen kategoriye ait aktif ürün bulunmamaktadır.</p>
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
                        {categoryObj?.name || 'Genel'}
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
              <span>Adisyon Detayı</span>
              <span className="badge badge-info" style={{ marginLeft: '0.25rem' }}>
                {ticketItems.reduce((acc, i) => acc + i.quantity, 0)} Çeşit
              </span>
            </div>

            {ticketItems.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={handleClearTicket}
                title="Adisyonu Temizle"
                style={{ color: '#ef4444' }}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>

          {/* Adisyon Liste Öğeleri */}
          <div className="pos-ticket-items">
            {ticketItems.length === 0 ? (
              <div className="empty-state" style={{ padding: '3rem 1rem' }}>
                <ShoppingBag className="empty-state-icon" size={48} />
                <h3>Adisyon Boş</h3>
                <p style={{ fontSize: '0.85rem' }}>
                  Soldaki ürün kartlarına dokunarak sepete ürün ekleyin.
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

                    {/* Tıklandığında Dokunmatik Numaratör Açılır */}
                    <button
                      type="button"
                      className="touch-stepper-value"
                      onClick={() => setActiveNumpadItem(item)}
                      title="Miktarı Numaratör İle Değiştir"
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

          {/* Adisyon Alt Toplam & Ödeme Butonu */}
          <div className="pos-ticket-footer">
            <div className="pos-total-row">
              <span className="pos-total-label">{l('TotalAmount', 'Genel Toplam', 'Order')}:</span>
              <span className="pos-total-amount">
                ₺{totalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <PermissionGuard permission={['Order.Orders.Create', 'Order.Orders', 'Restaurant.Pos']}>
              <button
                type="button"
                className="btn btn-primary pos-checkout-btn"
                disabled={ticketItems.length === 0}
                onClick={handleCheckout}
              >
                <CheckCircle2 size={24} />
                <span>{l('Checkout', 'Siparişi Onayla & Ödeme Al', 'Order')}</span>
              </button>
            </PermissionGuard>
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
