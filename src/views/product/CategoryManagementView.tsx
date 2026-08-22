import React, { useState, useEffect, useMemo } from 'react';
import {
  Grid,
  Plus,
  Edit,
  Trash2,
  FolderTree,
  Tag,
  Layers,
  CheckCircle2,
  Package,
  AlertTriangle,
  Loader2,
  Power,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { categoryService, type ProductCategoryDto } from '../../api/services';
import { productService } from '../../api/services/product/productService';
import CategoryFormDrawer from './components/CategoryFormDrawer';
import Toast from '../../components/common/Toast';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export const CategoryManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [parentFilter, setParentFilter] = useState<string>('all');

  // Form Drawer State (Create & Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingCategory, setEditingCategory] = useState<ProductCategoryDto | null>(null);

  // Delete Dialog & Dependency States
  const [deletingCategory, setDeletingCategory] = useState<ProductCategoryDto | null>(null);
  const [deleteSubcategoryCount, setDeleteSubcategoryCount] = useState<number>(0);
  const [deleteProductCount, setDeleteProductCount] = useState<number>(0);
  const [loadingDependencies, setLoadingDependencies] = useState<boolean>(false);
  const [deletingLoading, setDeletingLoading] = useState<boolean>(false);

  // Toast Notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchCategories = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await categoryService.getList();
      setCategories(data || []);
    } catch (err: any) {
      setCategories([]);
      const parsed = parseApiError(err, 'Kategori listesi sunucudan alınamadı.');
      setError(parsed);
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenAddModal = () => {
    setModalMode('create');
    setEditingCategory(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (c: ProductCategoryDto) => {
    setModalMode('edit');
    setEditingCategory(c);
    setIsModalOpen(true);
  };

  const handleFormSuccess = (cat: ProductCategoryDto, mode: 'create' | 'edit') => {
    const actionText = mode === 'edit' ? 'güncellendi' : 'oluşturuldu';
    setToast({
      message: `"${cat.name}" (${cat.code || 'CAT'}) kategorisi başarıyla ${actionText}.`,
      type: 'success',
    });
    fetchCategories();
  };

  const handleToggleActive = async (category: ProductCategoryDto) => {
    try {
      const nextIsActive = category.isActive === false;
      await (nextIsActive ? categoryService.activate(category.id) : categoryService.deactivate(category.id));
      setToast({ message: `"${category.name}" kategorisi ${nextIsActive ? 'aktif' : 'pasif'} yapıldı.`, type: 'success' });
      await fetchCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Kategori durumu güncellenemedi.');
      setToast({ message: parsed.message, type: 'error' });
    }
  };

  // Calculate recursive descendant count for a given category ID
  const countDescendants = (catId: string): number => {
    const descendants = new Set<string>();
    descendants.add(catId);
    let added = true;
    while (added) {
      added = false;
      for (const c of categories) {
        if (c.parentCategoryId && descendants.has(c.parentCategoryId) && !descendants.has(c.id)) {
          descendants.add(c.id);
          added = true;
        }
      }
    }
    descendants.delete(catId);
    return descendants.size;
  };

  const handleRequestDelete = async (c: ProductCategoryDto) => {
    setDeletingCategory(c);
    setDeleteSubcategoryCount(countDescendants(c.id));
    setDeleteProductCount(0);
    setLoadingDependencies(true);

    try {
      const prodRes = await productService.getList({
        categoryId: c.id,
        categoryIds: [c.id],
        maxResultCount: 1,
      });
      setDeleteProductCount(prodRes?.totalCount ?? (prodRes?.items?.length ?? 0));
    } catch {
      setDeleteProductCount(0);
    } finally {
      setLoadingDependencies(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setDeletingLoading(true);
    try {
      await categoryService.deleteCategory(deletingCategory.id);
      setToast({
        message: `"${deletingCategory.name}" kategorisi başarıyla silindi.`,
        type: 'success',
      });
      setDeletingCategory(null);
      await fetchCategories();
    } catch (err: any) {
      setToast({
        message: err?.message || 'Silme işlemi gerçekleştirilemedi.',
        type: 'error',
      });
    } finally {
      setDeletingLoading(false);
    }
  };

  const getParentCategoryName = (c: ProductCategoryDto): string | null => {
    if (c.parentCategoryName) return c.parentCategoryName;
    if (!c.parentCategoryId) return null;
    const parent = categories.find((cat) => cat.id === c.parentCategoryId);
    return parent ? parent.name : null;
  };

  const getCategoryDepth = (category: ProductCategoryDto): number => {
    let depth = 0;
    let parentId = category.parentCategoryId;
    const visited = new Set<string>([category.id]);
    while (parentId && !visited.has(parentId)) {
      visited.add(parentId);
      const parent = categories.find((candidate) => candidate.id === parentId);
      if (!parent) break;
      depth += 1;
      parentId = parent.parentCategoryId;
    }
    return depth;
  };

  const totalCategories = categories.length;
  const activeCategories = categories.filter((c) => c.isActive !== false).length;
  const mainCategories = categories.filter((c) => !c.parentCategoryId).length;
  const filteredCategories = useMemo(() => {
    const matching = categories.filter((category) => {
      const matchesStatus = activeFilter === 'all' || (activeFilter === 'active' ? category.isActive !== false : category.isActive === false);
      const matchesParent = parentFilter === 'all' || (parentFilter === 'root' ? !category.parentCategoryId : category.parentCategoryId === parentFilter);
      return matchesStatus && matchesParent;
    });
    const byParent = new Map<string | null, ProductCategoryDto[]>();
    for (const category of matching) {
      const parentId = category.parentCategoryId && matching.some((candidate) => candidate.id === category.parentCategoryId) ? category.parentCategoryId : null;
      const siblings = byParent.get(parentId) ?? [];
      siblings.push(category);
      byParent.set(parentId, siblings);
    }
    for (const siblings of byParent.values()) siblings.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name));
    const ordered: ProductCategoryDto[] = [];
    const visit = (parentId: string | null) => (byParent.get(parentId) ?? []).forEach((category) => { ordered.push(category); visit(category.id); });
    visit(null);
    return ordered.length === matching.length ? ordered : matching;
  }, [categories, activeFilter, parentFilter]);

  const columns: Column<ProductCategoryDto>[] = [
    {
      key: 'colorCode',
      title: 'Renk / Simge',
      render: (c) => (
        <div className="flex items-center gap-2">
          <div
            className="w-8.5 h-8.5 rounded-xl flex items-center justify-center border text-xs shadow-xs transition-transform hover:scale-105"
            style={{
              backgroundColor: c.colorCode ? `${c.colorCode}18` : '#0EA5E918',
              borderColor: c.colorCode || '#0EA5E9',
              color: c.colorCode || '#0EA5E9',
            }}
          >
            {c.iconUrl ? (
              <img
                src={c.iconUrl}
                alt=""
                className="w-4.5 h-4.5 object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <Tag className="w-4.5 h-4.5" />
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'name',
      title: l('Name', 'Kategori Adı', 'Shared'),
      sortable: true,
      render: (c) => {
        const parentName = getParentCategoryName(c);
        const depth = getCategoryDepth(c);
        return (
          <div style={{ paddingLeft: `${depth * 12}px` }}>
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              {depth > 0 && <span className="text-slate-300" aria-hidden="true">↳</span>}
              <span>{c.name}</span>
              {parentName && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium border border-slate-200">
                  {parentName}
                </span>
              )}
            </div>
            {c.description && (
              <p className="text-xs text-slate-500 truncate max-w-xs mt-0.5">
                {c.description}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'code',
      title: l('Code', 'Kod', 'Shared'),
      sortable: true,
      render: (c) => (
        <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
          {c.code || '-'}
        </span>
      ),
    },
    {
      key: 'parentCategoryName',
      title: 'Üst Kategori',
      render: (c) => {
        const parentName = getParentCategoryName(c);
        return (
          <span className="text-xs text-slate-600 font-medium">
            {parentName || 'Ana Kategori'}
          </span>
        );
      },
    },
    {
      key: 'displayOrder',
      title: 'Sıra',
      sortable: true,
      render: (c) => (
        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
          {c.displayOrder ?? 0}
        </span>
      ),
    },
    {
      key: 'taxRate',
      title: 'KDV',
      render: (c) => (
        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 border border-sky-100">
          {c.taxRate == null ? 'Varsayılan' : `%${c.taxRate}`}
        </span>
      ),
    },
    {
      key: 'isActive',
      title: 'Durum',
      render: (c) => (
        <StatusBadge
          status={c.isActive !== false ? 'active' : 'passive'}
          label={c.isActive !== false ? 'Aktif' : 'Pasif'}
        />
      ),
    },
  ];

  const hasDependencies = deleteSubcategoryCount > 0 || deleteProductCount > 0;

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Sayfa Üst Bilgisi - PageHeader */}
      <PageHeader
        title={l('ProductCategories', 'Kategori Listesi', 'Product')}
        description={`Toplam ${totalCategories} kategori tanımlı.`}
        icon={Grid}
        actions={
          isGranted('Product.ProductCategories.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus className="w-5 h-5" />
              <span>{l('AddCategory', 'Yeni Kategori', 'Product')}</span>
            </button>
          )
        }
      />

      {/* Özet İstatistik Kartları - StatsGrid */}
      <StatsGrid columns={3}>
        <StatCard
          title="Toplam Kategori"
          value={totalCategories}
          icon={FolderTree}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title={l('ActiveCategories', 'Aktif Kategoriler')}
          value={activeCategories}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('MainCategories', 'Ana Kategoriler')}
          value={mainCategories}
          icon={Layers}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
      </StatsGrid>

      {/* Veri Tablosu */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={activeFilter}
          onChange={(val) => setActiveFilter(val as typeof activeFilter)}
          options={[
            { value: 'all', label: l('AllStatuses', 'Tüm durumlar') },
            { value: 'active', label: l('Active', 'Aktif') },
            { value: 'passive', label: l('Passive', 'Pasif') },
          ]}
          className="w-40"
        />
        <Select
          value={parentFilter}
          onChange={(val) => setParentFilter(val)}
          options={[
            { value: 'all', label: l('AllCategories', 'Tüm kategoriler') },
            { value: 'root', label: l('MainCategories', 'Ana kategoriler') },
            ...categories
              .filter((category) => category.isActive !== false)
              .map((category) => ({ value: category.id, label: category.name })),
          ]}
          className="w-48"
        />
      </div>
      <DataTable
        data={filteredCategories}
        columns={columns}
        keyExtractor={(c) => c.id}
        loading={loading}
        error={error}
        onRetry={fetchCategories}
        searchPlaceholder={l('SearchCategoryNameCode', 'Kategori adı veya kodu ile ara...')}
        emptyText={l('NoCategoriesDefined', 'Henüz Kategori Tanımlanmadı')}
        emptySubtext={l('StartBuildingYourMenu', 'Menünüzü oluşturmak için ilk kategorinizi ekleyerek başlayabilirsiniz.')}
        emptyAction={
          isGranted('Product.ProductCategories.Create') && (
            <button
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 text-xs shadow-xs cursor-pointer transition-colors"
              onClick={handleOpenAddModal}
            >
              <Plus className="w-4 h-4" />
              <span>{l('AddFirstCategory', 'İlk Kategoriyi Ekle')}</span>
            </button>
          )
        }
        actions={(c) => (
          <div className="flex items-center gap-1">
            {isGranted('Product.ProductCategories.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(c)}
                title={l('Edit', 'Düzenle')}
              >
                <Edit className="w-4 h-4" />
              </button>
            )}
            {isGranted('Product.ProductCategories.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleToggleActive(c)}
                title={c.isActive !== false ? l('MakePassive', 'Pasif yap') : l('MakeActive', 'Aktif yap')}
                aria-label={c.isActive !== false ? l('MakeCategoryPassive', '{{name}} kategorisini pasif yap').replace('{{name}}', c.name) : l('MakeCategoryActive', '{{name}} kategorisini aktif yap').replace('{{name}}', c.name)}
              >
                <Power className={`w-4 h-4 ${c.isActive !== false ? 'text-amber-600' : 'text-emerald-600'}`} />
              </button>
            )}
            {isGranted('Product.ProductCategories.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleRequestDelete(c)}
                title={l('Delete', 'Sil')}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      />

      {/* Ortak Kategori Form Drawer'ı */}
      <CategoryFormDrawer
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        mode={modalMode}
        category={editingCategory}
        categoryId={editingCategory?.id}
        onSuccess={handleFormSuccess}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Gelişmiş Silme Onay / Uyarı Diyaloğu */}
      {deletingCategory && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingCategory(null)}
          onConfirm={handleConfirmDelete}
          loading={deletingLoading}
          hideConfirm={hasDependencies || loadingDependencies}
          variant={hasDependencies ? 'warning' : 'danger'}
          title={
            hasDependencies
              ? l('NameCategoryCannotBe', '"{{name}}" Kategorisi Silinemez').replace('{{name}}', deletingCategory.name)
              : l('DeleteCategory', '"{{name}}" Kategorisini Sil').replace('{{name}}', deletingCategory.name)
          }
          confirmText={l('ConfirmDeleteCategory', 'Evet, Kategoriyi Sil')}
          cancelText={hasDependencies ? l('Close', 'Kapat') : l('Cancel', 'Vazgeç')}
          message={
            <div className="space-y-4 text-sm text-slate-700">
              <p className="leading-relaxed">
                <span className="font-bold text-slate-900">
                  {deletingCategory.name}
                </span>{' '}
                ({deletingCategory.code || l('NoCode', 'KODSUZ')}) {l('CategoryDeletionCheck', 'kategorisi için silme kontrolü:')}
              </p>

              {loadingDependencies ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-slate-600 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                  <span>{l('ScanningRelatedRecords', 'Bağlantılı kayıtlar taranıyor...')}</span>
                </div>
              ) : hasDependencies ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-3 shadow-xs">
                  <div className="font-bold flex items-center gap-2 text-rose-800 text-sm sm:text-base">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-rose-600" />
                    <span>{l('DeletionBlockedRelatedRec', 'Silme Engeli: Bağlantılı Kayıtlar Mevcut')}</span>
                  </div>

                  <ul className="list-disc list-inside space-y-1.5 pl-1 text-sm text-rose-900/90 leading-relaxed">
                    {deleteSubcategoryCount > 0 && (
                      <li>
                        {l('ThisCategoryHas', 'Bu kategoriye bağlı')}{' '}
                        <strong className="text-rose-950 font-bold">
                          {l('SubcategoryCount', '{{count}} adet alt kategori').replace('{{count}}', String(deleteSubcategoryCount))}
                        </strong>{' '}
                        {l('Exists', 'bulunmaktadır.')}
                      </li>
                    )}
                    {deleteProductCount > 0 && (
                      <li>
                        {l('RelatedProductsPrefix', 'Bu kategoriye tanımlı')}{' '}
                        <strong className="text-rose-950 font-bold">
                          {l('ProductCount', '{{count}} adet ürün').replace('{{count}}', String(deleteProductCount))}
                        </strong>{' '}
                        {l('Exists', 'bulunmaktadır.')}
                      </li>
                    )}
                  </ul>

                  <p className="text-xs sm:text-sm text-rose-900 font-semibold pt-2 border-t border-rose-200 leading-relaxed">
                    {l('ThisCategoryCannotBe', 'Bu kategoriye bağlı alt kategori veya ürünler bulunduğu için silinemez. Lütfen önce bağlı alt kategorileri veya ürünleri başka bir kategoriye taşıyın ya da silin.')}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm leading-relaxed font-medium">
                  {l('CategorySafeToDelete', 'Bu kategoriye bağlı herhangi bir ürün veya alt kategori bulunmamaktadır. Kategoriyi güvenle silebilirsiniz.')}
                </div>
              )}
            </div>
          }
        />
      )}
    </div>
  );
};

export default CategoryManagementView;
