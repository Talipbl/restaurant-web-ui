import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import { ChefHat, Search, Save, Plus, Trash2, HelpCircle, Loader2 } from 'lucide-react';
import { useLocalization } from '../context/AbpContext';
import PermissionGuard from './common/PermissionGuard';

interface RecipeRowState {
  ingredientId: string;
  quantity: number;
  unitCode: string;
}

export const RecipeManagement: React.FC = () => {
  const {
    products,
    ingredients,
    getProductRecipe,
    saveRecipe,
    calculateProductCost
  } = useRestaurant();
  const { l } = useLocalization();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [recipeItems, setRecipeItems] = useState<RecipeRowState[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selectedProduct = products.find(p => p.id === selectedProductId);
  const existingRecipe = selectedProductId ? getProductRecipe(selectedProductId) : undefined;

  // Selected product değişince mevcut reçeteyi yükle
  useEffect(() => {
    if (selectedProductId) {
      const rec = getProductRecipe(selectedProductId);
      const itemsList = rec?.items || (rec as any)?.ingredients || [];
      if (rec && itemsList.length > 0) {
        setRecipeItems(itemsList.map((i: any) => ({
          ingredientId: i.ingredientId,
          quantity: i.quantity,
          unitCode: i.unitCode || 'kg',
        })));
      } else {
        setRecipeItems([{ ingredientId: '', quantity: 0, unitCode: 'kg' }]);
      }
    } else {
      setRecipeItems([]);
    }
  }, [selectedProductId, getProductRecipe]);

  // Varsayılan ilk ürünü seç
  useEffect(() => {
    if (products.length > 0 && !selectedProductId) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddRow = () => {
    setRecipeItems([...recipeItems, { ingredientId: '', quantity: 0, unitCode: 'kg' }]);
  };

  const handleRemoveRow = (index: number) => {
    const updated = [...recipeItems];
    updated.splice(index, 1);
    setRecipeItems(updated);
  };

  const handleRowChange = (index: number, field: keyof RecipeRowState, value: any) => {
    const updated = [...recipeItems];
    if (field === 'ingredientId') {
      const ing = ingredients.find(i => i.id === value);
      updated[index].ingredientId = value;
      if (ing) updated[index].unitCode = ing.baseUnitCode || 'kg';
    } else if (field === 'quantity') {
      updated[index].quantity = Number(value);
    } else {
      updated[index].unitCode = value;
    }
    setRecipeItems(updated);
  };

  const handleSave = async () => {
    if (!selectedProductId) return;

    const validRows = recipeItems.filter(r => r.ingredientId && r.quantity > 0);
    if (validRows.length === 0) {
      alert(l('EnterValidIngredient', 'Lütfen en az bir geçerli hammadde ve miktar girin.', 'Recipe'));
      return;
    }

    const duplicateIds = validRows
      .map(item => item.ingredientId)
      .filter((id, index, self) => self.indexOf(id) !== index);

    if (duplicateIds.length > 0) {
      alert(l('DuplicateIngredientInRecipe', 'Aynı malzemeyi reçeteye birden fazla kez ekleyemezsiniz.', 'Recipe'));
      return;
    }

    setSubmitting(true);
    try {
      await saveRecipe(
        {
          productId: selectedProductId,
          name: `${selectedProduct?.name || ''} Reçetesi`,
          portionSize: 1,
          portionUnit: selectedProduct?.unit || 'pcs',
          ingredients: validRows.map(r => ({
            ingredientId: r.ingredientId,
            quantity: r.quantity,
            unitCode: r.unitCode,
          })),
        },
        existingRecipe?.id
      );
      alert(l('RecipeSavedSuccessfully', 'Reçete başarıyla kaydedildi.', 'Recipe'));
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'Reçete kaydedilirken bir hata oluştu.', 'Shared'));
    } finally {
      setSubmitting(false);
    }
  };

  // Anlık maliyet analizi
  const currentCost = recipeItems.reduce((total, item) => {
    const ing = ingredients.find(i => i.id === item.ingredientId);
    if (!ing) return total;
    return total + (ing.unitCost * item.quantity);
  }, 0);

  const salesPrice = selectedProduct?.price || 0;
  const grossProfit = salesPrice - currentCost;
  const costPercentage = salesPrice > 0 ? (currentCost / salesPrice) * 100 : 0;
  const marginPercentage = salesPrice > 0 ? (grossProfit / salesPrice) * 100 : 0;

  // Stats
  const recipeCount = products.filter(p => getProductRecipe(p.id) !== undefined).length;
  const noRecipeCount = products.length - recipeCount;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{l('Recipes', 'Reçete (Maliyet) Yönetimi', 'Recipe')}</h1>
          <p className="page-description">{l('RecipesDescription', 'Ürünlerin porsiyon başına hammadde kullanımını planlayın ve kârlılıklarını hesaplayın.', 'Recipe')}</p>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="card">
          <div className="card-title">{l('ProductsWithRecipe', 'Reçeteli Ürünler', 'Recipe')}</div>
          <div className="card-value text-success">{recipeCount}</div>
        </div>
        <div className="card">
          <div className="card-title">{l('ProductsWithoutRecipe', 'Reçetesi Eksik Ürünler', 'Recipe')}</div>
          <div className="card-value" style={{ color: noRecipeCount > 0 ? '#f59e0b' : 'inherit' }}>
            {noRecipeCount}
          </div>
        </div>
        <div className="card">
          <div className="card-title">{l('TotalProducts', 'Toplam Kayıtlı Ürün', 'Product')}</div>
          <div className="card-value">{products.length}</div>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="card empty-state">
          <ChefHat size={48} className="empty-state-icon" />
          <h3>{l('NoProductsFound', 'Ürün Bulunmamaktadır', 'Product')}</h3>
          <p>{l('AddProductFirstForRecipe', 'Öncelikle Ürün Yönetimi sekmesinden ürün eklemeniz gerekmektedir.', 'Recipe')}</p>
        </div>
      ) : (
        <div className="page-split">

          {/* Left Column: Product Selection List */}
          <div className="glass-card" style={{ padding: '1rem', maxHeight: '600px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>{l('ProductList', 'Ürün Listesi', 'Product')}</h3>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder={l('SearchByNameOrCode', 'Ürün ara...', 'Product')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '100%', paddingLeft: '2.2rem', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.35rem', paddingRight: '0.25rem' }}>
              {filteredProducts.map(p => {
                const cost = calculateProductCost(p.id);
                const hasRecipe = cost > 0;

                return (
                  <button
                    key={p.id}
                    className={`sidebar-item ${selectedProductId === p.id ? 'active' : ''}`}
                    onClick={() => setSelectedProductId(p.id)}
                    style={{
                      width: '100%',
                      border: 'none',
                      background: 'none',
                      textAlign: 'left',
                      justifyContent: 'space-between',
                      padding: '0.625rem 0.875rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                      <ChefHat size={16} style={{ opacity: hasRecipe ? 1 : 0.3, flexShrink: 0 }} />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                    </div>
                    {hasRecipe ? (
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'rgba(16, 185, 129, 0.8)' }}>
                        {cost.toFixed(1)} TL
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'hsl(240 5% 45%)' }}>{l('NoRecipe', 'Reçetesiz', 'Recipe')}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Recipe Builder */}
          {selectedProduct ? (
            <div className="glass-card">
              <div style={{ borderBottom: '1px solid hsl(240 5.9% 15%)', paddingBottom: '1.25rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{selectedProduct.name} {l('RecipeTitleSuffix', 'Reçetesi', 'Recipe')}</h2>
                    <p style={{ fontSize: '0.85rem', color: 'hsl(240 5% 45%)', marginTop: '0.25rem' }}>{selectedProduct.description || l('NoDescription', 'Açıklama bulunmuyor.', 'Shared')}</p>
                  </div>
                  <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '0.5rem 0.875rem', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.15)' }}>
                    <span style={{ fontSize: '0.75rem', color: 'hsl(240 5% 45%)', display: 'block' }}>{l('SellingPrice', 'Satış Fiyatı', 'Product')}</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>{salesPrice.toFixed(2)} TL</span>
                  </div>
                </div>
              </div>

              {ingredients.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'hsl(240 5% 45%)' }}>
                  <HelpCircle size={36} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                  <h4 style={{ fontWeight: 600 }}>{l('NoIngredientsFound', 'Hiç Hammadde Bulunmuyor', 'Inventory')}</h4>
                  <p style={{ fontSize: '0.85rem' }}>{l('AddIngredientsFirstForRecipe', 'Reçete hazırlamak için önce "Hammadde Yönetimi" sekmesinden stok malzemesi eklemelisiniz.', 'Recipe')}</p>
                </div>
              ) : (
                <div>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'hsl(240 5% 65%)', marginBottom: '1rem' }}>{l('IngredientsList', 'Gerekli Malzemeler', 'Recipe')}</h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {recipeItems.map((item, index) => {
                      const ing = ingredients.find(i => i.id === item.ingredientId);
                      const cost = ing ? ing.unitCost * item.quantity : 0;
                      return (
                        <div key={index} className="recipe-ingredient-row">
                          <select
                            className="form-select"
                            value={item.ingredientId}
                            onChange={(e) => handleRowChange(index, 'ingredientId', e.target.value)}
                            style={{ padding: '0.5rem' }}
                          >
                            <option value="">-- {l('SelectIngredient', 'Hammadde Seçin', 'Recipe')} --</option>
                            {ingredients.map(i => (
                              <option key={i.id} value={i.id}>{i.name} ({i.baseUnitCode} {l('Cost', 'maliyeti', 'Recipe')}: {i.unitCost} TL)</option>
                            ))}
                          </select>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <input
                              type="number"
                              step="0.001"
                              min="0"
                              className="form-input"
                              placeholder={l('Quantity', 'Miktar', 'Recipe')}
                              value={item.quantity === 0 ? '' : item.quantity}
                              onChange={(e) => handleRowChange(index, 'quantity', e.target.value)}
                              style={{ padding: '0.5rem' }}
                            />
                            <span style={{ fontSize: '0.85rem', color: 'hsl(240 5% 65%)', minWidth: '35px' }}>
                              {ing?.baseUnitCode || item.unitCode}
                            </span>
                          </div>

                          <div style={{ minWidth: '80px', textAlign: 'right', fontSize: '0.9rem', fontWeight: 500 }}>
                            {cost.toFixed(2)} TL
                          </div>

                          <button
                            type="button"
                            className="btn btn-danger btn-icon"
                            onClick={() => handleRemoveRow(index)}
                            style={{ padding: '0.4rem' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleAddRow}
                    style={{ marginTop: '1rem', width: '100%', padding: '0.5rem' }}
                  >
                    <Plus size={16} />
                    <span>{l('AddIngredientLine', 'Malzeme Satırı Ekle', 'Recipe')}</span>
                  </button>

                  <div className="recipe-summary">
                    <div style={{ fontWeight: 600 }}>{l('TotalRecipeCost', 'Toplam Reçete Maliyeti', 'Recipe')}:</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>{currentCost.toFixed(2)} TL</div>
                  </div>

                  {currentCost > 0 && (
                    <div style={{ marginTop: '1.5rem' }}>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'hsl(240 5% 65%)', marginBottom: '0.75rem' }}>{l('FinancialAnalysis', 'Finansal Analiz', 'Recipe')}</h4>
                      <div className="recipe-cost-comparison">
                        <div className="cost-card" style={{ borderColor: grossProfit > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.2)' }}>
                          <div className="cost-label">{l('GrossProfit', 'Brüt Kâr (TL)', 'Recipe')}</div>
                          <div className={`cost-value ${grossProfit > 0 ? 'text-success' : 'text-danger'}`}>{grossProfit.toFixed(2)} TL</div>
                        </div>
                        <div className="cost-card">
                          <div className="cost-label">{l('FoodCostRatio', 'Gıda Maliyet Oranı', 'Recipe')}</div>
                          <div className="cost-value" style={{ color: costPercentage > 35 ? '#ef4444' : '#0ea5e9' }}>%{costPercentage.toFixed(1)}</div>
                        </div>
                        <div className="cost-card">
                          <div className="cost-label">{l('ProfitMargin', 'Kâr Oranı (Margin)', 'Recipe')}</div>
                          <div className="cost-value" style={{ color: marginPercentage > 50 ? '#10b981' : marginPercentage > 25 ? '#f59e0b' : '#ef4444' }}>%{marginPercentage.toFixed(1)}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  <PermissionGuard permission={['Recipe.Recipes.Create', 'Recipe.Recipes.Update']}>
                    <button
                      className="btn btn-primary"
                      onClick={handleSave}
                      disabled={submitting}
                      style={{ marginTop: '2rem', width: '100%', display: 'flex', justifyContent: 'center' }}
                    >
                      {submitting ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> {l('Saving', 'Kaydediliyor...', 'Shared')}</> : <><Save size={18} /> {l('SaveRecipe', 'Reçeteyi Kaydet', 'Recipe')}</>}
                    </button>
                  </PermissionGuard>
                </div>
              )}
            </div>
          ) : (
            <div className="glass-card empty-state" style={{ display: 'flex', flexWrap: 'wrap' }}>
              <ChefHat size={48} className="empty-state-icon" />
              <h3>{l('NoProductSelected', 'Seçili Ürün Yok', 'Recipe')}</h3>
              <p>{l('SelectProductFromLeft', 'Lütfen sol taraftaki menüden reçetesini tasarlamak istediğiniz bir ürünü seçin.', 'Recipe')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RecipeManagement;
