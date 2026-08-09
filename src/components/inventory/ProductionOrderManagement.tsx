import React, { useState, useEffect } from 'react';
import { Utensils, Plus, CheckCircle2, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import productionOrderService, { type ProductionOrderDto } from '../../api/services/productionOrderService';
import { useRestaurant } from '../../context/RestaurantContext';

export const ProductionOrderManagement: React.FC = () => {
  const { l } = useLocalization();
  const { recipes, fetchIngredients, fetchRecipes } = useRestaurant();

  const [orders, setOrders] = useState<ProductionOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [targetQuantity, setTargetQuantity] = useState<number>(10);
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productionOrderService.getList({ maxResultCount: 100 });
      setOrders(res.items || []);
    } catch (err: any) {
      console.warn('Üretim emirleri yüklenemedi (Demo mod):', err);
      setError(err?.message ?? 'Üretim emirleri yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    fetchRecipes();
  }, []);

  const handleOpenCreateModal = () => {
    setSelectedRecipeId(recipes.length > 0 ? recipes[0].id : '');
    setTargetQuantity(10);
    setIsModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipeId || targetQuantity <= 0) return;

    setSubmitting(true);
    try {
      await productionOrderService.create({
        recipeId: selectedRecipeId,
        targetQuantity,
      });
      await fetchIngredients(); // Mutfak üretimi hammaddeleri düşüp ürünü artırdı
      await loadOrders();
      setIsModalOpen(false);
      alert('Mutfak üretim emri tamamlandı. Reçetedeki hammaddeler stoktan düşülerek mamul stoğuna eklendi!');
    } catch (err: any) {
      alert(err?.message ?? 'Üretim emri açılırken hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils color="#10b981" size={28} />
            <span>{l('ProductionOrders', 'Mutfak Ön Hazırlık & Yarı Mamul Üretim Emirleri', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('ProductionOrdersDescription', 'Mutfakta toplu hazırlanan yarı mamullerin (soslar, çorba bazı, köfte harcı) üretimi ile hammaddelerin düşülüp mamul stoklarının artırılması.', 'Inventory')}
          </p>
        </div>

        <button className="btn btn-primary" onClick={handleOpenCreateModal} disabled={recipes.length === 0}>
          <Plus size={18} />
          <span>{l('NewProductionOrder', 'Yeni Üretim Emri Aç', 'Inventory')}</span>
        </button>
      </header>

      {error && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>Üretim Emirleri Yükleniyor...</p>
        </div>
      ) : orders.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Emir No</th>
                <th>Reçete / Yarı Mamul Adı</th>
                <th>Hedef Üretim</th>
                <th>Gerçekleşen Çıktı</th>
                <th>Üretim Tarihi</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(ord => (
                <tr key={ord.id}>
                  <td style={{ fontWeight: 700 }}>#{ord.orderNumber}</td>
                  <td style={{ fontWeight: 700 }}>{ord.recipeName || `Reçete #${ord.recipeId}`}</td>
                  <td>{ord.targetQuantity} {ord.unitCode}</td>
                  <td style={{ fontWeight: 700, color: '#10b981' }}>{ord.yieldQuantity} {ord.unitCode}</td>
                  <td style={{ color: '#a1a1aa', fontSize: '0.85rem' }}>
                    {new Date(ord.creationTime).toLocaleString('tr-TR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <Utensils size={48} className="empty-state-icon" />
          <h3>Üretim Emri Bulunamadı</h3>
          <p>Henüz açılmış bir mutfak ön hazırlık / üretim emri bulunmamaktadır.</p>
        </div>
      )}

      {/* Create Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Yeni Mutfak Üretim Emri Aç</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleCreateSubmit}>
              <div className="form-group">
                <label className="form-label">Üretilecek Reçete / Yarı Mamul *</label>
                <select className="form-select" value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)} required>
                  {recipes.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Hedef Üretim Miktarı (Porsiyon / Adet) *</label>
                <input type="number" step="1" min="1" className="form-input" value={targetQuantity} onChange={(e) => setTargetQuantity(Number(e.target.value))} required />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>{l('Cancel', 'Vazgeç', 'Shared')}</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} className="spin" /> {l('Saving', 'Üretim Başlatılıyor...', 'Shared')}</> : 'Üretimi Başlat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductionOrderManagement;
