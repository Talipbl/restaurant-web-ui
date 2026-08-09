import React, { useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import type { CategoryDto } from '../context/RestaurantContext';
import { Plus, Edit, Trash2, FolderOpen, Search, X, Loader2, AlertCircle } from 'lucide-react';

export const CategoryManagement: React.FC = () => {
  const { categories, categoriesLoading, categoriesError, products, addCategory, updateCategory, deleteCategory } = useRestaurant();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleOpenAddModal = () => {
    setEditingCategory(null);
    setName(''); setDescription('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (category: CategoryDto) => {
    setEditingCategory(category);
    setName(category.name);
    setDescription(category.description || '');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => { setIsModalOpen(false); setEditingCategory(null); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, { name, description });
      } else {
        await addCategory({ name, description });
      }
      handleCloseModal();
    } catch (err: any) {
      alert(err?.message ?? 'İşlem sırasında hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bu kategoriyi silmek istediğinize emin misiniz?')) return;
    try {
      await deleteCategory(id);
    } catch (err: any) {
      alert(err?.message ?? 'Silme sırasında hata oluştu.');
    }
  };

  const filteredCategories = categories.filter(cat =>
    cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (cat.description ?? '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getProductCount = (categoryId: string) =>
    (products as any[]).filter((p: any) => p.categoryId === categoryId).length;

  if (categoriesLoading && categories.length === 0) {
    return (
      <div className="empty-state" style={{ height: '60vh' }}>
        <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
        <p>Kategoriler yükleniyor...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Kategori Yönetimi</h1>
          <p className="page-description">Restoran menüsündeki yemek ve içecek gruplarını yönetin.</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenAddModal}>
          <Plus size={18} /><span>Yeni Kategori Ekle</span>
        </button>
      </header>

      {categoriesError && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{categoriesError}</span>
        </div>
      )}

      <div className="grid grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="card"><div className="card-title">Toplam Kategori</div><div className="card-value">{categories.length}</div></div>
        <div className="card"><div className="card-title">Aktif Kategoriler</div><div className="card-value">{categories.filter(c => getProductCount(c.id) > 0).length}</div></div>
        <div className="card"><div className="card-title">Boş Kategoriler</div><div className="card-value">{categories.filter(c => getProductCount(c.id) === 0).length}</div></div>
      </div>

      <div className="action-bar">
        <div className="form-group search-input">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input type="text" className="form-input" placeholder="Kategori adı veya açıklama ara..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} style={{ width: '100%', paddingLeft: '2.5rem' }} />
          </div>
        </div>
      </div>

      {filteredCategories.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Kategori Adı</th>
                <th>Açıklama</th>
                <th style={{ textAlign: 'center' }}>Ürün Sayısı</th>
                <th style={{ textAlign: 'right' }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {filteredCategories.map(cat => (
                <tr key={cat.id}>
                  <td style={{ fontWeight: 600 }}>{cat.name}</td>
                  <td style={{ color: 'hsl(240 5% 65%)' }}>{cat.description || '-'}</td>
                  <td style={{ textAlign: 'center' }}><span className="badge badge-info">{getProductCount(cat.id)} Ürün</span></td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(cat)}><Edit size={16} /></button>
                      <button className="btn btn-danger btn-icon" onClick={() => handleDelete(cat.id)}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <FolderOpen size={48} className="empty-state-icon" />
          <h3>Kategori Bulunamadı</h3>
          <p>{categories.length === 0 ? 'Henüz hiç kategori eklemediniz.' : 'Arama kriterlerinize uygun kategori bulunamadı.'}</p>
        </div>
      )}

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">{editingCategory ? 'Kategoriyi Düzenle' : 'Yeni Kategori Ekle'}</h3>
              <button className="modal-close" onClick={handleCloseModal}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Kategori Adı *</label>
                <input type="text" className="form-input" placeholder="Örn: Tatlılar, Çorbalar" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Açıklama</label>
                <textarea className="form-textarea" placeholder="Kategori hakkında kısa bir açıklama yazın..." value={description} onChange={e => setDescription(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCloseModal}>Vazgeç</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Kaydediliyor...</> : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryManagement;
