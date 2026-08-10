import React, { useState, useEffect } from 'react';
import { ChefHat, Plus, Edit, Trash2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  recipeService,
  productService,
  ingredientService,
  type RecipeDto,
  type RecipeItemDto,
  type ProductDto,
  type IngredientDto,
} from '../../api/services';

export const RecipeManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [recipes, setRecipes] = useState<RecipeDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeDto | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<RecipeItemDto[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [recRes, prodRes, ingRes] = await Promise.all([
        recipeService.getList(),
        productService.getList({ maxResultCount: 500 }),
        ingredientService.getList({ maxResultCount: 500 }),
      ]);
      setRecipes(recRes || []);
      setProducts(prodRes.items || []);
      setIngredients(ingRes.items || []);
    } catch {
      setRecipes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenAddModal = () => {
    setEditingRecipe(null);
    setSelectedProductId(products[0]?.id || '');
    setNotes('');
    setItems([]);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (r: RecipeDto) => {
    setEditingRecipe(r);
    setSelectedProductId(r.productId);
    setNotes(r.notes || '');
    setItems(r.items || []);
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    if (ingredients.length === 0) return;
    const ing = ingredients[0];
    setItems((prev) => [
      ...prev,
      { ingredientId: ing.id, ingredientName: ing.name, quantity: 1, unitCode: ing.baseUnitCode || 'kg' },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || items.length === 0) {
      alert('Lütfen bir ürün seçin ve en az 1 hammadde ekleyin.');
      return;
    }

    setSubmitting(true);
    try {
      await recipeService.saveRecipe({ productId: selectedProductId, notes, items }, editingRecipe?.id);
      setIsModalOpen(false);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Reçete kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu reçeteyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await recipeService.deleteRecipe(id);
        await fetchData();
      } catch (err: any) {
        alert(err?.message || 'Silme başarısız.');
      }
    }
  };

  const columns: Column<RecipeDto>[] = [
    {
      key: 'productId',
      title: l('Product', 'Ürün Adı', 'Product'),
      sortable: true,
      render: (r) => {
        const prod = products.find((p) => p.id === r.productId);
        return <strong>{r.productName || prod?.name || r.productId}</strong>;
      },
    },
    {
      key: 'items',
      title: l('IngredientsCount', 'Hammadde Kalem Sayısı', 'Recipe'),
      render: (r) => <span>{r.items?.length || 0} Malzeme</span>,
    },
    {
      key: 'totalCost',
      title: l('TotalCost', 'Reçete Maliyeti', 'Recipe'),
      sortable: true,
      render: (r) => {
        const cost = r.totalCost || (r.items || []).reduce((sum, item) => {
          const ing = ingredients.find((i) => i.id === item.ingredientId);
          return sum + (ing ? ing.unitCost * item.quantity : 0);
        }, 0);
        return <strong style={{ color: '#059669' }}>{(cost ?? 0).toFixed(2)} TL</strong>;
      },
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ChefHat color="#10b981" size={28} />
            <span>{l('Recipes', 'Reçete Yönetimi', 'Recipe')}</span>
          </h1>
          <p className="page-description">
            Ürün içerikleri, gramajlar ve reçete bazlı otomatik maliyetlendirme.
          </p>
        </div>

        {isGranted('Recipe.Recipes.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('AddRecipe', 'Yeni Reçete Ekle', 'Recipe')}</span>
          </button>
        )}
      </div>

      <DataTable
        data={recipes}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        searchPlaceholder="Ürün adı veya reçete notu ara..."
        actions={(r) => (
          <>
            {isGranted('Recipe.Recipes.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(r)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Recipe.Recipes.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(r.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingRecipe ? 'Reçete Düzenle' : 'Yeni Reçete Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Ürün Seçin *</label>
                <select className="form-select" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} disabled={!!editingRecipe} required>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Reçete Notları</label>
                <input type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="örn. Pişirme püf noktaları" />
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', marginTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.9rem' }}>Reçete Malzemeleri</h4>
                  <button type="button" className="btn btn-secondary" onClick={handleAddItem}>+ Malzeme Ekle</button>
                </div>

                {items.map((it, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <select
                      className="form-select"
                      value={it.ingredientId}
                      onChange={(e) => {
                        const ing = ingredients.find((i) => i.id === e.target.value);
                        const newItems = [...items];
                        newItems[idx] = {
                          ...newItems[idx],
                          ingredientId: e.target.value,
                          ingredientName: ing?.name,
                          unitCode: ing?.baseUnitCode,
                        };
                        setItems(newItems);
                      }}
                    >
                      {ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>{ing.name} ({ing.baseUnitCode})</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      className="form-input"
                      value={it.quantity}
                      onChange={(e) => {
                        const newItems = [...items];
                        newItems[idx].quantity = Number(e.target.value);
                        setItems(newItems);
                      }}
                    />
                    <button type="button" className="btn btn-danger btn-icon" onClick={() => handleRemoveItem(idx)}>×</button>
                  </div>
                ))}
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
    </div>
  );
};

export default RecipeManagementView;
