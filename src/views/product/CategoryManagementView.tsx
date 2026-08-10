import React, { useState, useEffect } from 'react';
import { Grid, Plus, Edit, Trash2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { categoryService, type CategoryDto } from '../../api/services';

export const CategoryManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const data = await categoryService.getList();
      setCategories(data || []);
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenAddModal = () => {
    setEditingCategory(null);
    setName('');
    setCode(`CAT-${categories.length + 1}`);
    setDescription('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (c: CategoryDto) => {
    setEditingCategory(c);
    setName(c.name);
    setCode(c.code || '');
    setDescription(c.description || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      if (editingCategory) {
        await categoryService.updateCategory(editingCategory.id, { name, code, description });
      } else {
        await categoryService.addCategory({ name, code, description });
      }
      setIsModalOpen(false);
      await fetchCategories();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu kategoriyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await categoryService.deleteCategory(id);
        await fetchCategories();
      } catch (err: any) {
        alert(err?.message || 'Silme işlemi başarısız.');
      }
    }
  };

  const columns: Column<CategoryDto>[] = [
    { key: 'code', title: l('Code', 'Kod', 'Shared'), sortable: true, render: (c) => <code>{c.code || '-'}</code> },
    { key: 'name', title: l('Name', 'Kategori Adı', 'Shared'), sortable: true, render: (c) => <strong>{c.name}</strong> },
    { key: 'description', title: l('Description', 'Açıklama', 'Shared'), render: (c) => c.description || '-' },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Grid color="#10b981" size={28} />
            <span>{l('ProductCategories', 'Kategori Yönetimi', 'Product')}</span>
          </h1>
          <p className="page-description">
            Restoran menüsü ve ürün kategorileri.
          </p>
        </div>

        {isGranted('Product.ProductCategories.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('AddCategory', 'Yeni Kategori Ekle', 'Product')}</span>
          </button>
        )}
      </div>

      <DataTable
        data={categories}
        columns={columns}
        keyExtractor={(c) => c.id}
        loading={loading}
        searchPlaceholder="Kategori adı veya kod ara..."
        actions={(c) => (
          <>
            {isGranted('Product.ProductCategories.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(c)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Product.ProductCategories.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(c.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingCategory ? 'Kategori Düzenle' : 'Yeni Kategori Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Kategori Adı *</label>
                <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Kod</label>
                <input type="text" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Açıklama</label>
                <input type="text" className="form-input" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Vazgeç</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Kaydedildiği...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryManagementView;
