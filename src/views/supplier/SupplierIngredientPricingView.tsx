import React, { useState, useEffect } from 'react';
import { DollarSign, Plus, Edit, Trash2, Star } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { ingredientService, supplierIngredientService, supplierService, type SupplierIngredientDto, type SupplierDto, type IngredientDto } from '../../api/services';

export const SupplierIngredientPricingView: React.FC = () => {
  const { l } = useLocalization();
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);

  const [pricingList, setPricingList] = useState<SupplierIngredientDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SupplierIngredientDto | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [ingredientId, setIngredientId] = useState('');
  const [supplierProductCode, setSupplierProductCode] = useState('');
  const [unitPrice, setUnitPrice] = useState(0);
  const [unitCode, setUnitCode] = useState('kg');
  const [minimumOrderQuantity, setMinimumOrderQuantity] = useState<number | undefined>(1);
  const [leadTimeDays, setLeadTimeDays] = useState<number | undefined>(1);
  const [isPreferred, setIsPreferred] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchPricings = async () => {
    setLoading(true);
    try {
      const [res, ingRes] = await Promise.all([
        supplierIngredientService.getList({
          supplierId: selectedSupplierId || undefined,
        }),
        ingredientService.getList({ maxResultCount: 500 }),
      ]);
      setPricingList(res.items || []);
      setIngredients(ingRes.items || []);
    } catch {
      setPricingList([]);
      setIngredients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPricings();
    supplierService.getList().then((res) => setSuppliers(res.items || [])).catch(() => {});
  }, [selectedSupplierId]);

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setSupplierId(selectedSupplierId || (suppliers[0]?.id || ''));
    setIngredientId(ingredients[0]?.id || '');
    setSupplierProductCode('');
    setUnitPrice(0);
    setUnitCode(ingredients[0]?.baseUnitCode || 'kg');
    setMinimumOrderQuantity(1);
    setLeadTimeDays(1);
    setIsPreferred(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: SupplierIngredientDto) => {
    setEditingItem(item);
    setSupplierId(item.supplierId);
    setIngredientId(item.ingredientId);
    setSupplierProductCode(item.supplierProductCode || '');
    setUnitPrice(item.unitPrice || 0);
    setUnitCode(item.unitCode || 'kg');
    setMinimumOrderQuantity(item.minimumOrderQuantity);
    setLeadTimeDays(item.leadTimeDays);
    setIsPreferred(item.isPreferred || false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !ingredientId || unitPrice <= 0) return;

    setSubmitting(true);
    try {
      if (editingItem) {
        await supplierIngredientService.update(editingItem.id, {
          supplierProductCode,
          unitPrice: Number(unitPrice),
          unitCode,
          minimumOrderQuantity,
          leadTimeDays,
          isPreferred,
        });
      } else {
        await supplierIngredientService.create({
          supplierId,
          ingredientId,
          supplierProductCode,
          unitPrice: Number(unitPrice),
          unitCode,
          minimumOrderQuantity,
          leadTimeDays,
          isPreferred,
        });
      }
      setIsModalOpen(false);
      await fetchPricings();
    } catch (err: any) {
      alert(err?.message || 'Fiyatlandırma kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Bu fiyat tanımını silmek istediğinize emin misiniz?')) {
      try {
        await supplierIngredientService.delete(id);
        await fetchPricings();
      } catch (err: any) {
        alert(err?.message || 'Silme başarısız.');
      }
    }
  };

  const columns: Column<SupplierIngredientDto>[] = [
    { key: 'supplierName', title: 'Tedarikçi', sortable: true, render: (p) => <strong>{p.supplierName || p.supplierId}</strong> },
    { key: 'ingredientName', title: 'Hammadde', sortable: true, render: (p) => p.ingredientName || p.ingredientId },
    { key: 'supplierProductCode', title: 'Ürün Kodu', render: (p) => p.supplierProductCode || '-' },
    { key: 'unitPrice', title: 'Birim Fiyat', sortable: true, render: (p) => <strong style={{ color: '#059669' }}>{(p.unitPrice ?? 0).toFixed(2)} {p.currency || 'TL'} / {p.unitCode}</strong> },
    { key: 'minimumOrderQuantity', title: 'Min Sipariş', render: (p) => (p.minimumOrderQuantity ? `${p.minimumOrderQuantity} ${p.unitCode}` : '-') },
    {
      key: 'isPreferred',
      title: 'Tercih Edilen',
      render: (p) =>
        p.isPreferred ? (
          <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Star size={12} fill="currentColor" /> Tercih Edilen</span>
        ) : (
          <span className="badge badge-secondary">-</span>
        ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <DollarSign color="#10b981" size={28} />
            <span>Tedarikçi-Hammadde Fiyatlandırma</span>
          </h1>
          <p className="page-description">Hammadde bazında tedarikçi birim fiyat matrisi ve maliyet karşılaştırması.</p>
        </div>

        <button className="btn btn-primary" onClick={handleOpenAddModal}>
          <Plus size={18} />
          <span>Fiyat Bağlantısı Ekle</span>
        </button>
      </div>

      <DataTable
        data={pricingList}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        searchPlaceholder="Tedarikçi veya hammadde ara..."
        actions={(p) => (
          <>
            <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(p)}><Edit size={16} /></button>
            <button className="btn btn-danger btn-icon" onClick={() => handleDelete(p.id)}><Trash2 size={16} /></button>
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingItem ? 'Tedarikçi Fiyatı Düzenle' : 'Yeni Tedarikçi Fiyatı Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tedarikçi *</label>
                  <select className="form-select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} disabled={!!editingItem} required>
                    <option value="">Seçiniz...</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Hammadde *</label>
                  <select className="form-select" value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} disabled={!!editingItem} required>
                    <option value="">Seçiniz...</option>
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>{ing.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Birim Fiyat (TL) *</label>
                  <input type="number" step="0.01" min="0.01" className="form-input" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Birim *</label>
                  <input type="text" className="form-input" value={unitCode} onChange={(e) => setUnitCode(e.target.value)} required />
                </div>
              </div>

              <div className="form-group" style={{ paddingTop: '0.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 600 }}>
                  <input type="checkbox" checked={isPreferred} onChange={(e) => setIsPreferred(e.target.checked)} />
                  Tercih Edilen Tedarikçi
                </label>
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

export default SupplierIngredientPricingView;
