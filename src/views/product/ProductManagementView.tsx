import React, { useState, useEffect } from 'react';
import { Utensils, Plus, Edit, Trash2, Building2, CheckCircle2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  productService,
  categoryService,
  productAvailabilityService,
  organizationUnitService,
  type ProductDto,
  type CategoryDto,
  type ProductOrganizationUnitDto,
  type OrganizationUnitLookupDto,
} from '../../api/services';
import ProductFormModal from './components/ProductFormModal';

export const ProductManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Product Form Modal State (Create & Edit)
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formModalMode, setFormModalMode] = useState<'create' | 'edit'>('create');
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
    setFormModalMode('create');
    setEditingProduct(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (p: ProductDto) => {
    setFormModalMode('edit');
    setEditingProduct(p);
    setIsFormModalOpen(true);
  };

  const handleFormSuccess = (product: ProductDto, branchCount: number, mode: 'create' | 'edit') => {
    if (mode === 'edit') {
      setToastMessage(
        `"${product.name}" (${product.code || 'PRD'}) ürünü ${branchCount} şubede satış bilgileriyle başarıyla güncellendi.`
      );
    } else {
      setToastMessage(
        `"${product.name}" (${product.code || 'PRD'}) ürünü ${branchCount} şubede satışa açık olarak başarıyla oluşturuldu.`
      );
    }
    setTimeout(() => {
      setToastMessage(null);
    }, 5000);
    fetchData();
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
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            backgroundColor: '#10b981',
            color: '#ffffff',
            padding: '1rem 1.5rem',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.4)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            zIndex: 2000,
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          <CheckCircle2 size={22} />
          <span>{toastMessage}</span>
        </div>
      )}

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
          <button className="btn btn-primary" onClick={handleOpenAddModal} style={{ backgroundColor: '#10b981', borderColor: '#10b981' }}>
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

      {/* Unified Product Form Modal (Create & Edit) */}
      <ProductFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        mode={formModalMode}
        product={editingProduct}
        onSuccess={handleFormSuccess}
      />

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
