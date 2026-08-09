import React, { useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import type { ProductDto } from '../context/RestaurantContext';
import { Plus, Edit, Trash2, Search, X, Utensils, AlertCircle, Loader2 } from 'lucide-react';
import { useLocalization, usePermission } from '../context/AbpContext';
import PermissionGuard from './common/PermissionGuard';

export const ProductManagement: React.FC = () => {
  const {
    products,
    productsLoading,
    productsError,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    calculateProductCost,
    getProductRecipe
  } = useRestaurant();
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setName('');
    setCode(`PRD-${Math.floor(100 + Math.random() * 900)}`);
    setPrice(0);
    setCategoryId(categories.length > 0 ? categories[0].id : '');
    setDescription('');
    setIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (prod: ProductDto) => {
    setEditingProduct(prod);
    setName(prod.name);
    setCode(prod.code || '');
    setPrice(prod.price);
    setCategoryId(prod.categoryId);
    setDescription(prod.description || '');
    setIsActive(prod.isActive);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || price < 0 || !categoryId) return;

    setSubmitting(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          name,
          description,
          price,
          currency: 'TRY',
          categoryId,
          isActive,
        });
      } else {
        await addProduct({
          name,
          code: code || `PRD-${Date.now().toString().slice(-4)}`,
          description,
          price,
          currency: 'TRY',
          categoryId,
          isActive,
        });
      }
      handleCloseModal();
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'İşlem sırasında bir hata oluştu.', 'Shared'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu ürünü silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await deleteProduct(id);
      } catch (err: any) {
        alert(err?.message ?? l('UnexpectedErrorOccurred', 'Silme sırasında hata oluştu.', 'Shared'));
      }
    }
  };

  // Filters
  const filteredProducts = products.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (prod.description && prod.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (prod.code && prod.code.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || prod.categoryId === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Calculations for stats
  const totalProducts = products.length;
  const activeProducts = products.filter(p => p.isActive).length;
  const productsWithRecipe = products.filter(p => getProductRecipe(p.id) !== undefined).length;

  const getCategoryName = (catId: string) => {
    const cat = categories.find(c => c.id === catId);
    return cat ? cat.name : l('Unspecified', 'Belirtilmemiş', 'Shared');
  };

  if (productsLoading && products.length === 0) {
    return (
      <div className="empty-state" style={{ height: '60vh' }}>
        <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
        <p>{l('LoadingProducts', 'Ürünler yükleniyor...', 'Product')}</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{l('Products', 'Ürün Yönetimi', 'Product')}</h1>
          <p className="page-description">{l('ProductsDescription', 'Satışta olan yemek, tatlı ve içecek kartlarını listeleyin, fiyat belirleyin.', 'Product')}</p>
        </div>
        <PermissionGuard permission="Product.Products.Create">
          <button
            className="btn btn-primary"
            onClick={handleOpenAddModal}
            disabled={categories.length === 0}
            title={categories.length === 0 ? l('CreateCategoryFirst', 'Önce kategori oluşturmalısınız', 'Product') : ''}
          >
            <Plus size={18} />
            <span>{l('NewProduct', 'Yeni Ürün Ekle', 'Product')}</span>
          </button>
        </PermissionGuard>
      </header>

      {productsError && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{productsError}</span>
        </div>
      )}

      {categories.length === 0 && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(245, 158, 11, 0.4)', background: 'rgba(245, 158, 11, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-warning" size={24} />
          <div>
            <h4 style={{ fontWeight: 600 }}>{l('NoCategoryCreatedYetTitle', 'Henüz Kategori Oluşturmadınız', 'Product')}</h4>
            <p style={{ fontSize: '0.85rem', color: 'hsl(240 5% 65%)' }}>{l('NoCategoryCreatedYetDesc', 'Ürün eklemeden önce en az bir adet kategori oluşturmanız gerekmektedir.', 'Product')}</p>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="card">
          <div className="card-title">{l('TotalProducts', 'Toplam Ürün Kartı', 'Product')}</div>
          <div className="card-value">{totalProducts}</div>
        </div>
        <div className="card">
          <div className="card-title">{l('ActiveProducts', 'Satışta Olan (Aktif)', 'Product')}</div>
          <div className="card-value text-success">{activeProducts}</div>
        </div>
        <div className="card">
          <div className="card-title">{l('ProductsWithRecipe', 'Reçeteli Ürünler', 'Recipe')}</div>
          <div className="card-value">{productsWithRecipe} <span style={{ fontSize: '1rem', fontWeight: 500, color: 'hsl(240 5% 45%)' }}>/ {totalProducts}</span></div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="action-bar">
        <div className="form-group search-input" style={{ marginBottom: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder={l('SearchByNameOrCode', 'Ürün adı, kodu veya açıklama ara...', 'Product')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.5rem' }}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0, minWidth: '180px' }}>
          <select
            className="form-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            style={{ height: '100%' }}
          >
            <option value="all">{l('AllCategories', 'Tüm Kategoriler', 'Product')}</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      {filteredProducts.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>{l('Name', 'Ürün Adı', 'Shared')}</th>
                <th>{l('Category', 'Kategori', 'Product')}</th>
                <th>{l('Price', 'Satış Fiyatı', 'Product')}</th>
                <th>{l('IngredientCost', 'Hammadde Maliyeti', 'Recipe')}</th>
                <th>{l('GrossProfit', 'Brüt Kâr (TL)', 'Recipe')}</th>
                <th>{l('ProfitMargin', 'Kâr Oranı', 'Recipe')}</th>
                <th>{l('Status', 'Durum', 'Shared')}</th>
                <th style={{ textAlign: 'right' }}>{l('Actions', 'İşlemler', 'Shared')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(prod => {
                const cost = prod.cost ?? calculateProductCost(prod.id);
                const profit = prod.profitAmount ?? (prod.price - cost);
                const margin = prod.profitMargin ?? (prod.price > 0 ? (profit / prod.price) * 100 : 0);
                const hasRecipe = cost > 0;

                return (
                  <tr key={prod.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{prod.name}</div>
                      {prod.code && <div style={{ fontSize: '0.75rem', color: 'hsl(240 5% 45%)' }}>{prod.code}</div>}
                    </td>
                    <td>
                      <span className="tag">{prod.categoryName || getCategoryName(prod.categoryId)}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{prod.price.toFixed(2)} TL</td>
                    <td style={{ color: hasRecipe ? 'inherit' : 'hsl(240 5% 45%)' }}>
                      {hasRecipe ? `${cost.toFixed(2)} TL` : l('NoRecipe', 'Reçete Yok', 'Recipe')}
                    </td>
                    <td style={{ fontWeight: 500, color: !hasRecipe ? 'hsl(240 5% 45%)' : profit > 0 ? '#10b981' : '#ef4444' }}>
                      {hasRecipe ? `${profit.toFixed(2)} TL` : '-'}
                    </td>
                    <td>
                      {hasRecipe ? (
                        <span className={`badge ${margin > 50 ? 'badge-success' : margin > 25 ? 'badge-warning' : 'badge-danger'}`}>
                          %{margin.toFixed(1)}
                        </span>
                      ) : (
                        <span className="badge badge-info" style={{ background: 'rgba(255,255,255,0.03)', color: 'hsl(240 5% 45%)' }}>-</span>
                      )}
                    </td>
                    <td>
                      {prod.isActive ? (
                        <span className="badge badge-success">{l('Active', 'Satışta', 'Shared')}</span>
                      ) : (
                        <span className="badge badge-danger">{l('Passive', 'Pasif', 'Shared')}</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        {isGranted('Product.Products.Update') && (
                          <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(prod)}>
                            <Edit size={16} />
                          </button>
                        )}
                        {isGranted('Product.Products.Delete') && (
                          <button className="btn btn-danger btn-icon" onClick={() => handleDelete(prod.id)}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <Utensils size={48} className="empty-state-icon" />
          <h3>{l('NoProductsFound', 'Ürün Bulunamadı', 'Product')}</h3>
          <p>{products.length === 0 ? l('NoProductsAddedYet', 'Henüz hiç ürün eklemediniz.', 'Product') : l('NoMatchingProducts', 'Arama veya kategori filtrenize uygun ürün bulunamadı.', 'Product')}</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">
                {editingProduct ? l('EditProduct', 'Ürünü Düzenle', 'Product') : l('NewProduct', 'Yeni Ürün Ekle', 'Product')}
              </h3>
              <button className="modal-close" onClick={handleCloseModal}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">{l('Name', 'Ürün Adı', 'Shared')} *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Örn: Cheeseburger, Ev Yapımı Limonata"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {!editingProduct && (
                <div className="form-group">
                  <label className="form-label">{l('Code', 'Ürün Kodu', 'Shared')} *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{l('Category', 'Kategori', 'Product')} *</label>
                  <select
                    className="form-select"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{l('Price', 'Satış Fiyatı (TL)', 'Product')} *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-input"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{l('Description', 'Açıklama', 'Shared')}</label>
                <textarea
                  className="form-textarea"
                  placeholder="Ürün içeriği, servis detayları vb. bilgileri yazın..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ flexDirection: 'row', gap: '0.75rem', alignItems: 'center', marginTop: '0.5rem' }}>
                <input
                  type="checkbox"
                  id="isActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="isActive" style={{ fontWeight: 500, fontSize: '0.9rem', cursor: 'pointer' }}>{l('IsActiveForSale', 'Bu ürün aktif satıştadır.', 'Product')}</label>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCloseModal}>
                  {l('Cancel', 'Vazgeç', 'Shared')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> {l('Saving', 'Kaydediliyor...', 'Shared')}</> : l('Save', 'Kaydet', 'Shared')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductManagement;
