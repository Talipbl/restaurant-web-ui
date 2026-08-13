import React, { useState, useEffect } from 'react';
import { Grid, Plus, Edit, Trash2, FolderTree, Tag, CheckCircle2, XCircle, Layers } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { categoryService, type ProductCategoryDto } from '../../api/services';
import CategoryFormModal from './components/CategoryFormModal';
import Toast from '../../components/common/Toast';

export const CategoryManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Form Modal State (Create & Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingCategory, setEditingCategory] = useState<ProductCategoryDto | null>(null);

  // Toast Notification state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const data = await categoryService.getList();
      setCategories(data || []);
    } catch (err: any) {
      setCategories([]);
      setToast({
        message: err?.message || 'Kategori listesi alınamadı. Lütfen tekrar deneyin.',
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

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu kategoriyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await categoryService.deleteCategory(id);
        setToast({ message: 'Kategori başarıyla silindi.', type: 'success' });
        await fetchCategories();
      } catch (err: any) {
        setToast({ message: err?.message || 'Silme işlemi başarısız.', type: 'error' });
      }
    }
  };

  // Helper to dynamically derive parent category name if parentCategoryName is missing from backend response
  const getParentCategoryName = (c: ProductCategoryDto): string | null => {
    if (c.parentCategoryName) return c.parentCategoryName;
    if (!c.parentCategoryId) return null;
    const parent = categories.find((cat) => cat.id === c.parentCategoryId);
    return parent ? parent.name : null;
  };

  const totalCategories = categories.length;
  const activeCategories = categories.filter((c) => c.isActive !== false).length;
  const mainCategories = categories.filter((c) => !c.parentCategoryId).length;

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
        return (
          <div>
            <div className="font-semibold text-slate-900 flex items-center gap-2">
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
      key: 'isActive',
      title: 'Durum',
      render: (c) =>
        c.isActive !== false ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Aktif
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <XCircle className="w-3.5 h-3.5" />
            Pasif
          </span>
        ),
    },
  ];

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

      {/* Header Section matching ProductManagementView - Light Theme */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              <Grid className="w-6 h-6" />
            </div>
            <span>{l('ProductCategories', 'Kategori Listesi', 'Product')}</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Toplam {totalCategories} kategori tanımlı.
          </p>
        </div>

        {isGranted('Product.ProductCategories.Create') && (
          <button
            type="button"
            className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition-all shadow-md shadow-sky-600/20"
            onClick={handleOpenAddModal}
          >
            <Plus className="w-5 h-5" />
            <span>{l('AddCategory', 'Yeni Kategori', 'Product')}</span>
          </button>
        )}
      </div>

      {/* Summary Statistics Info Cards - Light Theme */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Toplam Kategori
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {totalCategories}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <FolderTree className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Aktif Kategoriler
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {activeCategories}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Ana Kategoriler
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {mainCategories}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        data={categories}
        columns={columns}
        keyExtractor={(c) => c.id}
        loading={loading}
        searchPlaceholder="Kategori adı veya kodu ile ara..."
        actions={(c) => (
          <div className="flex items-center gap-1">
            {isGranted('Product.ProductCategories.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(c)}
                title="Düzenle"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}
            {isGranted('Product.ProductCategories.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(c.id)}
                title="Sil"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      />

      {/* Unified Category Form Modal (Create & Edit) - Light Theme */}
      <CategoryFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        mode={modalMode}
        category={editingCategory}
        onSuccess={handleFormSuccess}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />
    </div>
  );
};

export default CategoryManagementView;
