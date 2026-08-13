import React, { useState, useEffect } from 'react';
import { Package, Plus, Edit, Trash2, Scale, Power } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { ingredientService, type IngredientDto, type IngredientUnitConversionDto } from '../../api/services';

export const IngredientManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<IngredientDto | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [baseUnitCode, setBaseUnitCode] = useState('kg');
  const [unitCost, setUnitCost] = useState(0);
  const [reorderPoint, setReorderPoint] = useState(0);
  const [targetStockLevel, setTargetStockLevel] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Unit Conversion Modal States
  const [conversionIngredient, setConversionIngredient] = useState<IngredientDto | null>(null);
  const [conversions, setConversions] = useState<IngredientUnitConversionDto[]>([]);
  const [conversionsLoading, setConversionsLoading] = useState(false);
  const [fromUnitCode, setFromUnitCode] = useState('g');
  const [toUnitCode, setToUnitCode] = useState('kg');
  const [conversionFactor, setConversionFactor] = useState(0.001);
  const [addingConversion, setAddingConversion] = useState(false);

  const fetchIngredients = async () => {
    setLoading(true);
    try {
      const res = await ingredientService.getList({ maxResultCount: 500 });
      setIngredients(res.items || []);
    } catch {
      setIngredients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIngredients();
  }, []);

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

  const handleOpenConversionsModal = async (ing: IngredientDto) => {
    setConversionIngredient(ing);
    setConversionsLoading(true);
    setFromUnitCode('g');
    setToUnitCode(ing.baseUnitCode || 'kg');
    setConversionFactor(0.001);
    try {
      const data = await ingredientService.getUnitConversions(ing.id);
      setConversions(data || []);
    } catch {
      setConversions([]);
    } finally {
      setConversionsLoading(false);
    }
  };

  const handleAddConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversionIngredient || conversionFactor <= 0) return;
    setAddingConversion(true);
    try {
      const newConv = await ingredientService.addUnitConversion(conversionIngredient.id, {
        fromUnitCode,
        toUnitCode,
        conversionFactor,
      });
      setConversions((prev) => [...prev, newConv]);
    } catch (err: any) {
      alert(err?.message || 'Dönüşüm eklenemedi.');
    } finally {
      setAddingConversion(false);
    }
  };

  const handleToggleConversion = async (convId: string, currentActive: boolean) => {
    if (!conversionIngredient) return;
    try {
      const updated = currentActive
        ? await ingredientService.deactivateUnitConversion(conversionIngredient.id, convId)
        : await ingredientService.activateUnitConversion(conversionIngredient.id, convId);
      setConversions((prev) => prev.map((c) => (c.id === convId ? updated : c)));
    } catch (err: any) {
      alert(err?.message || 'Durum değiştirilemedi.');
    }
  };

  const handleDeleteConversion = async (convId: string) => {
    if (!conversionIngredient) return;
    if (window.confirm('Bu dönüşümü silmek istediğinize emin misiniz?')) {
      try {
        await ingredientService.deleteUnitConversion(conversionIngredient.id, convId);
        setConversions((prev) => prev.filter((c) => c.id !== convId));
      } catch (err: any) {
        alert(err?.message || 'Silme başarısız.');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || unitCost < 0) return;

    setSubmitting(true);
    try {
      if (editingIngredient) {
        await ingredientService.updateIngredient(editingIngredient.id, { name, unitCost, currency: 'TRY', reorderPoint, targetStockLevel });
      } else {
        await ingredientService.addIngredient({ name, code, baseUnitCode, unitCost, currency: 'TRY', reorderPoint, targetStockLevel });
      }
      setIsModalOpen(false);
      await fetchIngredients();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu hammaddeyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await ingredientService.deleteIngredient(id);
        await fetchIngredients();
      } catch (err: any) {
        alert(err?.message || 'Silme işlemi başarısız.');
      }
    }
  };

  const columns: Column<IngredientDto>[] = [
    { key: 'code', title: l('Code', 'Kod', 'Shared'), sortable: true, render: (i) => <code>{i.code || '-'}</code> },
    { key: 'name', title: l('Name', 'Hammadde Adı', 'Shared'), sortable: true, render: (i) => <strong>{i.name}</strong> },
    { key: 'baseUnitCode', title: l('Unit', 'Birim', 'Shared'), sortable: true },
    { key: 'unitCost', title: l('CostPerUnit', 'Birim Maliyet', 'Inventory'), sortable: true, render: (i) => `${(i.unitCost ?? 0).toFixed(2)} TL` },
    {
      key: 'currentStock',
      title: l('CurrentStock', 'Mevcut Stok', 'Inventory'),
      sortable: true,
      render: (i) => {
        const isLow = i.isBelowReorderPoint || i.currentStock <= i.reorderPoint;
        return <strong style={{ color: isLow ? '#ef4444' : 'inherit' }}>{i.currentStock} {i.baseUnitCode}</strong>;
      },
    },
    { key: 'reorderPoint', title: l('MinStockLevel', 'Kritik Limit', 'Inventory'), render: (i) => `${i.reorderPoint} ${i.baseUnitCode}` },
    {
      key: 'status',
      title: l('Status', 'Durum', 'Shared'),
      render: (i) =>
        i.isBelowReorderPoint || i.currentStock <= i.reorderPoint ? (
          <span className="badge badge-danger">Düşük Stok</span>
        ) : (
          <span className="badge badge-success">Stok Yeterli</span>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Package color="#10b981" size={28} />
            <span>{l('Ingredients', 'Hammadde Yönetimi', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            Stok kalemleri, birim maliyetleri ve dönüşüm oranları.
          </p>
        </div>

        {isGranted('Inventory.Ingredients.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('AddIngredient', 'Yeni Hammadde Ekle', 'Inventory')}</span>
          </button>
        )}
      </div>

      <DataTable
        data={ingredients}
        columns={columns}
        keyExtractor={(i) => i.id}
        loading={loading}
        searchPlaceholder="Hammadde adı veya kod ara..."
        actions={(i) => (
          <>
            <button className="btn btn-secondary btn-icon" onClick={() => handleOpenConversionsModal(i)} title="Birim Dönüşümleri">
              <Scale size={16} />
            </button>
            {isGranted('Inventory.Ingredients.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(i)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Inventory.Ingredients.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(i.id)}>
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
              <h2 className="modal-title">{editingIngredient ? 'Hammadde Düzenle' : 'Yeni Hammadde Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Hammadde Adı *</label>
                <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Stok Kodu</label>
                  <input type="text" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!editingIngredient} />
                </div>
                <div className="form-group">
                  <label className="form-label">Temel Birim *</label>
                  <select className="form-select" value={baseUnitCode} onChange={(e) => setBaseUnitCode(e.target.value)} disabled={!!editingIngredient}>
                    <option value="kg">kg (Kilogram)</option>
                    <option value="g">g (Gram)</option>
                    <option value="litre">litre (Litre)</option>
                    <option value="ml">ml (Mililitre)</option>
                    <option value="adet">adet (Adet)</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Birim Maliyet (TL) *</label>
                  <input type="number" step="0.01" min="0" className="form-input" value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Kritik Stok Limiti *</label>
                  <input type="number" step="0.001" min="0" className="form-input" value={reorderPoint} onChange={(e) => setReorderPoint(Number(e.target.value))} required />
                </div>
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

      {conversionIngredient && (
        <div className="modal-overlay" onClick={() => setConversionIngredient(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Scale size={20} color="#10b981" />
                <span>{conversionIngredient.name} - Birim Dönüşümleri</span>
              </h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setConversionIngredient(null)}>×</button>
            </div>

            <div style={{ padding: '0.5rem 0' }}>
              <form onSubmit={handleAddConversion} style={{ background: 'hsl(240 5% 96%)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.5rem' }}>Yeni Dönüşüm Ekle</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                  <input type="text" className="form-input" value={fromUnitCode} onChange={(e) => setFromUnitCode(e.target.value)} placeholder="Kaynak" required />
                  <input type="text" className="form-input" value={toUnitCode} onChange={(e) => setToUnitCode(e.target.value)} placeholder="Hedef" required />
                  <input type="number" step="0.0001" className="form-input" value={conversionFactor} onChange={(e) => setConversionFactor(Number(e.target.value))} required />
                  <button type="submit" className="btn btn-primary" disabled={addingConversion}>Ekle</button>
                </div>
              </form>

              {conversionsLoading ? (
                <div>Dönüşümler yükleniyor...</div>
              ) : conversions.length === 0 ? (
                <div style={{ padding: '1rem', textAlign: 'center', color: 'hsl(240 5% 45%)' }}>Henüz birim dönüşümü eklenmemiş.</div>
              ) : (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Kaynak</th>
                        <th>Çarpan</th>
                        <th>Hedef</th>
                        <th>Durum</th>
                        <th style={{ textAlign: 'right' }}>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {conversions.map((conv, idx) => (
                        <tr key={conv.id || conv.unitCode || idx}>
                          <td><strong>1 {conv.fromUnitCode || conv.unitCode}</strong></td>
                          <td>= {conv.conversionFactor}</td>
                          <td><strong>{conv.toUnitCode || 'Birim'}</strong></td>
                          <td>{conv.isActive ? <span className="badge badge-success">Aktif</span> : <span className="badge badge-secondary">Pasif</span>}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn-secondary btn-icon" onClick={() => handleToggleConversion(conv.id || '', !!conv.isActive)}><Power size={14} /></button>
                            <button className="btn btn-danger btn-icon" onClick={() => handleDeleteConversion(conv.id || '')}><Trash2 size={14} /></button>
                          </td>
                        </tr>
                      ))}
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

export default IngredientManagementView;
