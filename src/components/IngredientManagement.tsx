import React, { useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import type { IngredientDto } from '../context/RestaurantContext';
import { Plus, Edit, Trash2, Package, Search, X, AlertTriangle, Loader2, AlertCircle } from 'lucide-react';
import { useLocalization, usePermission } from '../context/AbpContext';
import PermissionGuard from './common/PermissionGuard';

export const IngredientManagement: React.FC = () => {
  const { ingredients, ingredientsLoading, ingredientsError, addIngredient, updateIngredient, deleteIngredient } = useRestaurant();
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<IngredientDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [baseUnitCode, setBaseUnitCode] = useState<string>('kg');
  const [unitCost, setUnitCost] = useState<number>(0);
  const [reorderPoint, setReorderPoint] = useState<number>(0);
  const [targetStockLevel, setTargetStockLevel] = useState<number>(0);

  const handleOpenAddModal = () => {
    setEditingIngredient(null);
    setName('');
    setCode(`ING-${Math.floor(100 + Math.random() * 900)}`);
    setBaseUnitCode('kg');
    setUnitCost(0);
    setReorderPoint(0);
    setTargetStockLevel(0);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (ing: IngredientDto) => {
    setEditingIngredient(ing);
    setName(ing.name);
    setCode(ing.code || '');
    setBaseUnitCode(ing.baseUnitCode || 'kg');
    setUnitCost(ing.unitCost || 0);
    setReorderPoint(ing.reorderPoint || 0);
    setTargetStockLevel(ing.targetStockLevel ?? 0);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingIngredient(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || unitCost < 0 || reorderPoint < 0) return;

    setSubmitting(true);
    try {
      if (editingIngredient) {
        await updateIngredient(editingIngredient.id, {
          name,
          unitCost: Number(unitCost) || 0,
          currency: 'TRY',
          reorderPoint: Number(reorderPoint) || 0,
          targetStockLevel: Number(targetStockLevel) || 0,
        });
      } else {
        await addIngredient({
          name,
          code: code || `ING-${Date.now().toString().slice(-4)}`,
          unitCost: Number(unitCost) || 0,
          currency: 'TRY',
          reorderPoint: Number(reorderPoint) || 0,
          targetStockLevel: Number(targetStockLevel) || 0,
          baseUnitCode,
        });
      }
      handleCloseModal();
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'İşlem sırasında hata oluştu.', 'Shared'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu hammaddeyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await deleteIngredient(id);
      } catch (err: any) {
        alert(err?.message ?? l('UnexpectedErrorOccurred', 'Silme işlemi sırasında hata oluştu.', 'Shared'));
      }
    }
  };

  const filteredIngredients = ingredients.filter(ing =>
    ing.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (ing.code && ing.code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Stats
  const totalItems = ingredients.length;
  const lowStockItems = ingredients.filter(i => i.isBelowReorderPoint || (i.currentStock <= i.reorderPoint)).length;
  const totalValue = ingredients.reduce((sum, i) => sum + (i.totalValue ?? (i.unitCost * i.currentStock)), 0);

  if (ingredientsLoading && ingredients.length === 0) {
    return (
      <div className="empty-state" style={{ height: '60vh' }}>
        <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
        <p>{l('LoadingIngredients', 'Hammaddeler yükleniyor...', 'Inventory')}</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{l('Ingredients', 'Hammadde (Stok) Yönetimi', 'Inventory')}</h1>
          <p className="page-description">{l('IngredientsDescription', 'Ürün reçetelerinde kullanılan tüm hammaddelerin stok ve maliyet takibini yapın.', 'Inventory')}</p>
        </div>
        <PermissionGuard permission="Inventory.Ingredients.Create">
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('NewIngredient', 'Yeni Hammadde Ekle', 'Inventory')}</span>
          </button>
        </PermissionGuard>
      </header>

      {ingredientsError && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{ingredientsError}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="card">
          <div className="card-title">{l('TotalIngredients', 'Toplam Malzeme Türü', 'Inventory')}</div>
          <div className="card-value">{totalItems}</div>
        </div>
        <div className="card" style={{ borderColor: lowStockItems > 0 ? 'rgba(239, 68, 68, 0.4)' : '' }}>
          <div className="card-title">{l('CriticalStockAlert', 'Kritik Stok Uyarısı', 'Inventory')}</div>
          <div className="card-value" style={{ color: lowStockItems > 0 ? '#ef4444' : 'inherit' }}>
            {lowStockItems} {lowStockItems > 0 && <AlertTriangle size={18} style={{ display: 'inline', marginLeft: '5px' }} />}
          </div>
        </div>
        <div className="card">
          <div className="card-title">{l('TotalInventoryValue', 'Toplam Envanter Değeri', 'Inventory')}</div>
          <div className="card-value">{totalValue.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="action-bar">
        <div className="form-group search-input">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder={l('SearchIngredients', 'Hammadde adı veya kodu ara...', 'Inventory')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.5rem' }}
            />
          </div>
        </div>
      </div>

      {/* Ingredients Table */}
      {filteredIngredients.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>{l('Code', 'Kod', 'Shared')}</th>
                <th>{l('Name', 'Hammadde Adı', 'Shared')}</th>
                <th>{l('Unit', 'Birim', 'Shared')}</th>
                <th>{l('CostPerUnit', 'Birim Maliyet', 'Inventory')}</th>
                <th>{l('CurrentStock', 'Mevcut Stok', 'Inventory')}</th>
                <th>{l('MinStockLevel', 'Kritik Limit', 'Inventory')}</th>
                <th>{l('TotalValue', 'Toplam Değer', 'Inventory')}</th>
                <th>{l('Status', 'Durum', 'Shared')}</th>
                <th style={{ textAlign: 'right' }}>{l('Actions', 'İşlemler', 'Shared')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredIngredients.map(ing => {
                const isLowStock = ing.isBelowReorderPoint || ing.currentStock <= ing.reorderPoint;
                const value = ing.totalValue ?? (ing.unitCost * ing.currentStock);
                return (
                  <tr key={ing.id} style={{ backgroundColor: isLowStock ? 'rgba(239, 68, 68, 0.02)' : '' }}>
                    <td style={{ color: 'hsl(240 5% 65%)', fontSize: '0.85rem' }}>{ing.code || '-'}</td>
                    <td style={{ fontWeight: 600 }}>{ing.name}</td>
                    <td>{ing.baseUnitCode}</td>
                    <td>{ing.unitCost.toFixed(2)} TL</td>
                    <td style={{ fontWeight: 600, color: isLowStock ? '#ef4444' : 'inherit' }}>
                      {ing.currentStock} {ing.baseUnitCode}
                    </td>
                    <td style={{ color: 'hsl(240 5% 45%)' }}>
                      {ing.reorderPoint} {ing.baseUnitCode}
                    </td>
                    <td>{value.toFixed(2)} TL</td>
                    <td>
                      {isLowStock ? (
                        <span className="badge badge-danger">{l('LowStock', 'Düşük Stok', 'Inventory')}</span>
                      ) : (
                        <span className="badge badge-success">{l('StockSufficient', 'Stok Yeterli', 'Inventory')}</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        {isGranted('Inventory.Ingredients.Update') && (
                          <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(ing)}>
                            <Edit size={16} />
                          </button>
                        )}
                        {isGranted('Inventory.Ingredients.Delete') && (
                          <button className="btn btn-danger btn-icon" onClick={() => handleDelete(ing.id)}>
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
          <Package size={48} className="empty-state-icon" />
          <h3>{l('NoIngredientsFound', 'Hammadde Bulunamadı', 'Inventory')}</h3>
          <p>{ingredients.length === 0 ? l('NoIngredientsAddedYet', 'Henüz hiç hammadde eklemediniz.', 'Inventory') : l('NoMatchingIngredients', 'Arama kriterlerinize uygun hammadde bulunamadı.', 'Inventory')}</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">
                {editingIngredient ? l('EditIngredient', 'Hammaddeyi Düzenle', 'Inventory') : l('NewIngredient', 'Yeni Hammadde Ekle', 'Inventory')}
              </h3>
              <button className="modal-close" onClick={handleCloseModal}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{l('Name', 'Hammadde Adı', 'Shared')} *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Örn: Dana Kıyma, Patates"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                {!editingIngredient && (
                  <div className="form-group">
                    <label className="form-label">{l('Code', 'Malzeme Kodu', 'Shared')} *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      required
                    />
                  </div>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{l('Unit', 'Birim', 'Shared')} *</label>
                  <select
                    className="form-select"
                    value={baseUnitCode}
                    onChange={(e) => setBaseUnitCode(e.target.value)}
                    disabled={!!editingIngredient}
                  >
                    <option value="kg">Kilogram (kg)</option>
                    <option value="g">Gram (g)</option>
                    <option value="litre">Litre (L)</option>
                    <option value="ml">Mililitre (ml)</option>
                    <option value="pcs">Adet (pcs)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{l('CostPerUnit', 'Birim Maliyet (TL)', 'Inventory')} *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-input"
                    value={unitCost}
                    onChange={(e) => setUnitCost(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{l('MinStockLevel', 'Kritik Stok Limiti (Reorder Point)', 'Inventory')} *</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    className="form-input"
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{l('TargetStockLevel', 'Hedef Stok Seviyesi', 'Inventory')}</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    className="form-input"
                    value={targetStockLevel}
                    onChange={(e) => setTargetStockLevel(Number(e.target.value))}
                  />
                </div>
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

export default IngredientManagement;
