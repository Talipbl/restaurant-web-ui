import React, { useState, useEffect } from 'react';
import { ChefHat, Plus, Edit, Trash2, Layers, Calculator } from 'lucide-react';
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
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';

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

  const totalRecipes = recipes.length;
  const totalItemsCount = recipes.reduce((sum, r) => sum + (r.items?.length || 0), 0);

  const columns: Column<RecipeDto>[] = [
    {
      key: 'productId',
      title: l('Product', 'Ürün Adı', 'Product'),
      sortable: true,
      render: (r) => {
        const prod = products.find((p) => p.id === r.productId);
        return <strong className="text-slate-900">{r.productName || prod?.name || r.productId}</strong>;
      },
    },
    {
      key: 'items',
      title: l('IngredientsCount', 'Hammadde Kalem Sayısı', 'Recipe'),
      render: (r) => (
        <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {r.items?.length || 0} Malzeme
        </span>
      ),
    },
    {
      key: 'totalCost',
      title: l('TotalCost', 'Reçete Maliyeti', 'Recipe'),
      sortable: true,
      render: (r) => {
        const cost =
          r.totalCost ||
          (r.items || []).reduce((sum, item) => {
            const ing = ingredients.find((i) => i.id === item.ingredientId);
            return sum + (ing ? ing.unitCost * item.quantity : 0);
          }, 0);
        return <strong className="text-emerald-600 font-bold">{(cost ?? 0).toFixed(2)} TL</strong>;
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sayfa Üst Bilgisi */}
      <PageHeader
        title={l('Recipes', 'Reçete Yönetimi', 'Recipe')}
        description="Ürün içerikleri, gramajlar ve reçete bazlı otomatik maliyetlendirme."
        icon={ChefHat}
        actions={
          isGranted('Recipe.Recipes.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>{l('AddRecipe', 'Yeni Reçete Ekle', 'Recipe')}</span>
            </button>
          )
        }
      />

      {/* Özet İstatistik Kartları */}
      <StatsGrid columns={2}>
        <StatCard
          title="Toplam Reçete"
          value={totalRecipes}
          icon={ChefHat}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Tanımlı Malzeme Kalemi"
          value={totalItemsCount}
          icon={Layers}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
      </StatsGrid>

      {/* Veri Tablosu */}
      <DataTable
        data={recipes}
        columns={columns}
        keyExtractor={(r) => r.id}
        loading={loading}
        searchPlaceholder="Ürün adı veya reçete notu ara..."
        actions={(r) => (
          <div className="flex items-center gap-1">
            {isGranted('Recipe.Recipes.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(r)}
                title="Düzenle"
              >
                <Edit size={16} />
              </button>
            )}
            {isGranted('Recipe.Recipes.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(r.id)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      />

      {/* Reçete Ekle/Düzenle Modalı */}
      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidthClass="max-w-[640px]">
          <ModalHeader
            title={editingRecipe ? 'Reçete Düzenle' : 'Yeni Reçete Ekle'}
            subtitle="Ürüne bağlı hammadde kalemlerini ve miktar oranlarını tanımlayın."
            icon={ChefHat}
            onClose={() => setIsModalOpen(false)}
          />

          <ModalBody>
            <form onSubmit={handleSubmit} id="recipe-form" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ürün Seçin <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  disabled={Boolean(editingRecipe)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                  required
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reçete Notları</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Örn: Hazırlık aşamaları, pişirme püf noktaları..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="border-t border-slate-200 pt-4 mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Reçete Malzemeleri
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  >
                    + Malzeme Ekle
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    Henüz reçete malzemesi eklenmedi.
                  </div>
                ) : (
                  items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-[2fr_1fr_auto] gap-2 items-center">
                      <select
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
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
                      >
                        {ingredients.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name} ({ing.baseUnitCode})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={it.quantity}
                        onChange={(e) => {
                          const newItems = [...items];
                          newItems[idx].quantity = Number(e.target.value);
                          setItems(newItems);
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        className="btn btn-danger btn-icon"
                        onClick={() => handleRemoveItem(idx)}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </form>
          </ModalBody>

          <ModalFooter
            onCancel={() => setIsModalOpen(false)}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitText={editingRecipe ? 'Değişiklikleri Kaydet' : 'Reçeteyi Kaydet'}
          />
        </Modal>
      )}
    </div>
  );
};

export default RecipeManagementView;
