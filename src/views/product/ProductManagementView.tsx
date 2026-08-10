import React, { useState, useEffect } from 'react';
import { Utensils, Plus, Edit, Trash2, Building2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  productService,
  categoryService,
  recipeService,
  productAvailabilityService,
  organizationUnitService,
  type ProductDto,
  type CategoryDto,
  type ProductOrganizationUnitDto,
  type OrganizationUnitLookupDto,
} from '../../api/services';

export const ProductManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [price, setPrice] = useState(0);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Branch Availability Modal
  const [availabilityProduct, setAvailabilityProduct] = useState<ProductDto | null>(null);
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);
  const [availabilityList, setAvailabilityList] = useState<ProductOrganizationUnitDto[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        productService.getList({ maxResultCount: 500 }),
        categoryService.getList(),
      ]);
      setProducts(prodRes.items || []);
      setCategories(catRes || []);
    } catch {
      setProducts([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  const handleOpenEditModal = (p: ProductDto) => {
    setEditingProduct(p);
    setName(p.name);
    setCode(p.code || '');
    setPrice(p.price);
    setCategoryId(p.categoryId);
    setDescription(p.description || '');
    setIsActive(p.isActive);
    setIsModalOpen(true);
  };

  const handleOpenAvailabilityModal = async (p: ProductDto) => {
    setAvailabilityProduct(p);
    setAvailabilityLoading(true);
    try {
      const [ous, avails] = await Promise.all([
        organizationUnitService.getAll(),
        productAvailabilityService.getByProduct(p.id).catch(() => []),
      ]);
      setOrgUnits(ous || []);
      setAvailabilityList(avails || []);
    } catch {
      setOrgUnits([]);
      setAvailabilityList([]);
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const handleToggleAvailability = async (ouId: string, currentAvailable: boolean) => {
    if (!availabilityProduct) return;
    try {
      const updated = await productAvailabilityService.setAvailability(availabilityProduct.id, {
        organizationUnitId: ouId,
        isAvailable: !currentAvailable,
      });
      setAvailabilityList((prev) => {
        const idx = prev.findIndex((a) => a.organizationUnitId === ouId);
        if (idx >= 0) {
          const newArr = [...prev];
          newArr[idx] = updated;
          return newArr;
        }
        return [...prev, updated];
      });
    } catch (err: any) {
      alert(err?.message || 'Şube kullanılabilirliği değiştirilemedi.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || price < 0 || !categoryId) return;

    setSubmitting(true);
    try {
      if (editingProduct) {
        await productService.updateProduct(editingProduct.id, { name, description, price, currency: 'TRY', categoryId, isActive });
      } else {
        await productService.addProduct({ name, code, description, price, currency: 'TRY', categoryId, isActive });
      }
      setIsModalOpen(false);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu ürünü silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await productService.deleteProduct(id);
        await fetchData();
      } catch (err: any) {
        alert(err?.message || 'Silme işlemi başarısız.');
      }
    }
  };

  const columns: Column<ProductDto>[] = [
    { key: 'name', title: l('Name', 'Ürün Adı', 'Shared'), sortable: true, render: (p) => <div><strong>{p.name}</strong>{p.code && <div style={{ fontSize: '0.75rem', color: 'hsl(240 5% 45%)' }}>{p.code}</div>}</div> },
    { key: 'categoryId', title: l('Category', 'Kategori', 'Product'), sortable: true, render: (p) => <span className="tag">{p.categoryName || categories.find(c => c.id === p.categoryId)?.name || '-'}</span> },
    { key: 'price', title: l('Price', 'Satış Fiyatı', 'Product'), sortable: true, render: (p) => <strong>{(p.price ?? 0).toFixed(2)} TL</strong> },
    {
      key: 'cost',
      title: l('IngredientCost', 'Maliyet & Kâr', 'Recipe'),
      render: (p) => {
        const cost = p.cost ?? 0;
        const profit = (p.price ?? 0) - cost;
        return typeof cost === 'number' && cost > 0 ? (
          <span style={{ fontSize: '0.85rem' }}>Maliyet: {cost.toFixed(2)} TL (Kâr: <strong style={{ color: profit > 0 ? '#10b981' : '#ef4444' }}>{profit.toFixed(2)} TL</strong>)</span>
        ) : (
          <span style={{ fontSize: '0.85rem', color: 'hsl(240 5% 45%)' }}>Reçetesiz</span>
        );
      },
    },
    {
      key: 'isActive',
      title: l('Status', 'Durum', 'Shared'),
      sortable: true,
      render: (p) =>
        p.isActive ? (
          <span className="badge badge-success">{l('Active', 'Satışta', 'Shared')}</span>
        ) : (
          <span className="badge badge-danger">{l('Passive', 'Pasif', 'Shared')}</span>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils color="#10b981" size={28} />
            <span>{l('Products', 'Ürün Yönetimi', 'Product')}</span>
          </h1>
          <p className="page-description">
            Satış kataloğu ürünleri, fiyatlar ve şube bulunabilirlikleri.
          </p>
        </div>

        {isGranted('Product.Products.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('AddProduct', 'Yeni Ürün Ekle', 'Product')}</span>
          </button>
        )}
      </div>

      <DataTable
        data={products}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        searchPlaceholder="Ürün adı veya kod ara..."
        actions={(p) => (
          <>
            <button className="btn btn-secondary btn-icon" onClick={() => handleOpenAvailabilityModal(p)} title="Şube Kullanılabilirliği">
              <Building2 size={16} />
            </button>
            {isGranted('Product.Products.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(p)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Product.Products.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(p.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingProduct ? 'Ürün Düzenle' : 'Yeni Ürün Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Ürün Adı *</label>
                <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Ürün Kodu</label>
                  <input type="text" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!editingProduct} />
                </div>
                <div className="form-group">
                  <label className="form-label">Kategori *</label>
                  <select className="form-select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                    {(Array.isArray(categories) ? categories : []).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Satış Fiyatı (TL) *</label>
                <input type="number" step="0.01" min="0" className="form-input" value={price} onChange={(e) => setPrice(Number(e.target.value))} required />
              </div>

              <div className="form-group">
                <label className="form-label">Açıklama</label>
                <input type="text" className="form-input" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Vazgeç</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {availabilityProduct && (
        <div className="modal-overlay" onClick={() => setAvailabilityProduct(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Building2 size={20} color="#10b981" />
                <span>{availabilityProduct.name} - Şube Bulunabilirliği</span>
              </h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setAvailabilityProduct(null)}>×</button>
            </div>

            <div style={{ padding: '0.5rem 0' }}>
              {availabilityLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>Şube erişim durumu yükleniyor...</div>
              ) : orgUnits.length === 0 ? (
                <div style={{ padding: '1rem', textAlign: 'center', color: 'hsl(240 5% 45%)' }}>Tanımlı şube bulunamadı.</div>
              ) : (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Şube Adı</th>
                        <th>Durum</th>
                        <th style={{ textAlign: 'right' }}>Aksiyon</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orgUnits.map((ou) => {
                        const avail = availabilityList.find((a) => a.organizationUnitId === ou.id);
                        const isAvailable = avail ? avail.isAvailable : true;
                        return (
                          <tr key={ou.id}>
                            <td><strong>{ou.displayName}</strong></td>
                            <td>
                              {isAvailable ? (
                                <span className="badge badge-success">Satışta</span>
                              ) : (
                                <span className="badge badge-danger">Satışa Kapalı</span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                className={`btn ${isAvailable ? 'btn-secondary' : 'btn-primary'}`}
                                onClick={() => handleToggleAvailability(ou.id, isAvailable)}
                              >
                                {isAvailable ? 'Pasifleştir' : 'Aktifleştir'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductManagementView;
