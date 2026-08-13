import React, { useState, useEffect } from 'react';
import { Utensils, Plus, Edit, Trash2, Building2, CheckCircle2, PackageCheck, Layers } from 'lucide-react';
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
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import FilterBar from '../../components/common/FilterBar';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';

export const ProductManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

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

  // Filtered Products list
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = !selectedCategoryId || p.categoryId === selectedCategoryId;

    return matchesSearch && matchesCategory;
  });

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.isActive).length;

  const columns: Column<ProductDto>[] = [
    {
      key: 'name',
      title: l('Name', 'Ürün Adı', 'Shared'),
      sortable: true,
      render: (p) => (
        <div>
          <strong className="text-slate-900 font-semibold">{p.name}</strong>
          {p.code && <div className="text-xs font-mono text-slate-500">{p.code}</div>}
        </div>
      ),
    },
    {
      key: 'categoryId',
      title: l('Category', 'Kategori', 'Product'),
      sortable: true,
      render: (p) => (
        <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
          {p.categoryName || categories.find((c) => c.id === p.categoryId)?.name || '-'}
        </span>
      ),
    },
    {
      key: 'price',
      title: l('Price', 'Satış Fiyatı', 'Product'),
      sortable: true,
      render: (p) => (
        <span className="font-bold text-slate-900">{(p.price ?? 0).toFixed(2)} TL</span>
      ),
    },
    {
      key: 'cost',
      title: l('IngredientCost', 'Maliyet & Kâr', 'Recipe'),
      render: (p) => {
        const cost = p.cost ?? 0;
        const profit = (p.price ?? 0) - cost;
        return typeof cost === 'number' && cost > 0 ? (
          <span className="text-xs text-slate-600">
            Maliyet: {cost.toFixed(2)} TL (Kâr:{' '}
            <strong className={profit > 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
              {profit.toFixed(2)} TL
            </strong>
            )
          </span>
        ) : (
          <span className="text-xs text-slate-400 font-medium">Reçetesiz</span>
        );
      },
    },
    {
      key: 'isActive',
      title: l('Status', 'Durum', 'Shared'),
      sortable: true,
      render: (p) => (
        <StatusBadge
          status={p.isActive ? 'active' : 'passive'}
          label={p.isActive ? 'Satışta' : 'Pasif'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-emerald-600 text-white px-5 py-3.5 rounded-xl shadow-xl flex items-center gap-3 z-[2000] font-semibold text-sm animate-in slide-in-from-bottom-5">
          <CheckCircle2 size={20} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sayfa Üst Bilgisi - PageHeader */}
      <PageHeader
        title={l('Products', 'Ürün Yönetimi', 'Product')}
        description="Satış kataloğu ürünleri, fiyatlar ve şube bulunabilirlikleri."
        icon={Utensils}
        actions={
          isGranted('Product.Products.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>{l('AddProduct', 'Yeni Ürün Ekle', 'Product')}</span>
            </button>
          )
        }
      />

      {/* İstatistik Özet Kartları */}
      <StatsGrid columns={3}>
        <StatCard
          title="Toplam Ürün"
          value={totalProducts}
          icon={Utensils}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Satışta Olan Ürünler"
          value={activeProducts}
          icon={PackageCheck}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Kategori Sayısı"
          value={categories.length}
          icon={Layers}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
      </StatsGrid>

      {/* Filtre Barı */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Ürün adı veya kodu ara..."
        filters={[
          {
            key: 'categoryId',
            label: 'Tüm Kategoriler',
            value: selectedCategoryId,
            options: categories.map((c) => ({ label: c.name, value: c.id })),
            onChange: setSelectedCategoryId,
          },
        ]}
        onResetFilters={() => {
          setSearchQuery('');
          setSelectedCategoryId('');
        }}
      />

      {/* Veri Tablosu */}
      <DataTable
        data={filteredProducts}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        actions={(p) => (
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => handleOpenAvailabilityModal(p)}
              title="Şube Kullanılabilirliği"
            >
              <Building2 size={16} />
            </button>
            {isGranted('Product.Products.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(p)}
                title="Düzenle"
              >
                <Edit size={16} />
              </button>
            )}
            {isGranted('Product.Products.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(p.id)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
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

      {/* Şube Bulunabilirliği Modalı - Common Modal */}
      {availabilityProduct && (
        <Modal
          isOpen={Boolean(availabilityProduct)}
          onClose={() => setAvailabilityProduct(null)}
          maxWidthClass="max-w-[600px]"
        >
          <ModalHeader
            title={`${availabilityProduct.name} - Şube Bulunabilirliği`}
            subtitle="Ürünün hangi şubelerde satışta olduğunu yönetin."
            icon={Building2}
            iconColor="text-emerald-600"
            badgeBgClass="bg-emerald-500/10"
            badgeBorderClass="border-emerald-500/20"
            onClose={() => setAvailabilityProduct(null)}
          />

          <ModalBody>
            {availabilityLoading ? (
              <div className="text-center py-8 text-slate-500">
                Şube erişim durumu yükleniyor...
              </div>
            ) : orgUnits.length === 0 ? (
              <div className="py-6 text-center text-slate-500">
                Tanımlı şube bulunamadı.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm text-slate-900 border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="p-3.5">Şube Adı</th>
                      <th className="p-3.5">Durum</th>
                      <th className="p-3.5 text-right">Aksiyon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {orgUnits.map((ou) => {
                      const avail = availabilityList.find(
                        (a) => a.organizationUnitId === ou.id
                      );
                      const isAvailable = avail ? avail.isAvailable : true;
                      return (
                        <tr key={ou.id} className="hover:bg-slate-50/50">
                          <td className="p-3.5 font-semibold text-slate-900">
                            {ou.displayName}
                          </td>
                          <td className="p-3.5">
                            <StatusBadge
                              status={isAvailable ? 'active' : 'passive'}
                              label={isAvailable ? 'Satışta' : 'Satışa Kapalı'}
                            />
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              type="button"
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                isAvailable
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                              }`}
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
          </ModalBody>

          <ModalFooter
            onCancel={() => setAvailabilityProduct(null)}
            cancelText="Kapat"
            noteText="Değişiklikler anında kaydedilmektedir."
          />
        </Modal>
      )}
    </div>
  );
};

export default ProductManagementView;
