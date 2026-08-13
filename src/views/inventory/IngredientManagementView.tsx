import React, { useState, useEffect } from 'react';
import { Package, Plus, Edit, Trash2, Scale, Power, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { ingredientService, type IngredientDto, type IngredientUnitConversionDto } from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';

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
        await ingredientService.updateIngredient(editingIngredient.id, {
          name,
          unitCost,
          currency: 'TRY',
          reorderPoint,
          targetStockLevel,
        });
      } else {
        await ingredientService.addIngredient({
          name,
          code,
          baseUnitCode,
          unitCost,
          currency: 'TRY',
          reorderPoint,
          targetStockLevel,
        });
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

  const totalCount = ingredients.length;
  const lowStockCount = ingredients.filter((i) => i.isBelowReorderPoint || i.currentStock <= i.reorderPoint).length;
  const sufficientStockCount = totalCount - lowStockCount;

  const columns: Column<IngredientDto>[] = [
    {
      key: 'code',
      title: l('Code', 'Kod', 'Shared'),
      sortable: true,
      render: (i) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {i.code || '-'}
        </span>
      ),
    },
    {
      key: 'name',
      title: l('Name', 'Hammadde Adı', 'Shared'),
      sortable: true,
      render: (i) => <span className="font-bold text-slate-900">{i.name}</span>,
    },
    {
      key: 'baseUnitCode',
      title: l('Unit', 'Birim', 'Shared'),
      sortable: true,
      render: (i) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
          {i.baseUnitCode}
        </span>
      ),
    },
    {
      key: 'unitCost',
      title: l('CostPerUnit', 'Birim Maliyet', 'Inventory'),
      sortable: true,
      render: (i) => <span className="font-semibold text-slate-900">{(i.unitCost ?? 0).toFixed(2)} TL</span>,
    },
    {
      key: 'currentStock',
      title: l('CurrentStock', 'Mevcut Stok', 'Inventory'),
      sortable: true,
      render: (i) => {
        const isLow = i.isBelowReorderPoint || i.currentStock <= i.reorderPoint;
        return (
          <span className={`font-bold ${isLow ? 'text-rose-600' : 'text-slate-900'}`}>
            {i.currentStock} {i.baseUnitCode}
          </span>
        );
      },
    },
    {
      key: 'reorderPoint',
      title: l('MinStockLevel', 'Kritik Limit', 'Inventory'),
      render: (i) => (
        <span className="text-xs text-slate-500 font-medium">
          {i.reorderPoint} {i.baseUnitCode}
        </span>
      ),
    },
    {
      key: 'status',
      title: l('Status', 'Durum', 'Shared'),
      render: (i) => {
        const isLow = i.isBelowReorderPoint || i.currentStock <= i.reorderPoint;
        return (
          <StatusBadge
            status={isLow ? 'warning' : 'active'}
            label={isLow ? 'Düşük Stok' : 'Stok Yeterli'}
          />
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sayfa Üst Bilgisi */}
      <PageHeader
        title={l('Ingredients', 'Hammadde Yönetimi', 'Inventory')}
        description="Stok kalemleri, birim maliyetleri ve dönüşüm oranları."
        icon={Package}
        actions={
          isGranted('Inventory.Ingredients.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>{l('AddIngredient', 'Yeni Hammadde Ekle', 'Inventory')}</span>
            </button>
          )
        }
      />

      {/* Özet İstatistik Kartları */}
      <StatsGrid columns={3}>
        <StatCard
          title="Toplam Hammadde"
          value={totalCount}
          icon={Package}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Stok Yeterli Kalemler"
          value={sufficientStockCount}
          icon={CheckCircle2}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Kritik / Düşük Stok"
          value={lowStockCount}
          icon={AlertTriangle}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
      </StatsGrid>

      {/* Veri Tablosu */}
      <DataTable
        data={ingredients}
        columns={columns}
        keyExtractor={(i) => i.id}
        loading={loading}
        searchPlaceholder="Hammadde adı veya kod ara..."
        actions={(i) => (
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => handleOpenConversionsModal(i)}
              title="Birim Dönüşümleri"
            >
              <Scale size={16} />
            </button>
            {isGranted('Inventory.Ingredients.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(i)}
                title="Düzenle"
              >
                <Edit size={16} />
              </button>
            )}
            {isGranted('Inventory.Ingredients.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(i.id)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      />

      {/* Hammadde Ekle / Düzenle Modalı - Modal */}
      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidthClass="max-w-[540px]">
          <ModalHeader
            title={editingIngredient ? 'Hammadde Düzenle' : 'Yeni Hammadde Ekle'}
            subtitle="Stok takibi yapılacak hammadde kalem detaylarını girin."
            icon={Package}
            onClose={() => setIsModalOpen(false)}
          />

          <ModalBody>
            <form onSubmit={handleSubmit} id="ingredient-form" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hammadde Adı <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: Un (Baklavalık)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stok Kodu</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={Boolean(editingIngredient)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-700 font-mono text-sm uppercase focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Temel Birim <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={baseUnitCode}
                    onChange={(e) => setBaseUnitCode(e.target.value)}
                    disabled={Boolean(editingIngredient)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="kg">kg (Kilogram)</option>
                    <option value="g">g (Gram)</option>
                    <option value="litre">litre (Litre)</option>
                    <option value="ml">ml (Mililitre)</option>
                    <option value="adet">adet (Adet)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Birim Maliyet (TL) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitCost}
                    onChange={(e) => setUnitCost(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kritik Stok Limiti <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>
            </form>
          </ModalBody>

          <ModalFooter
            onCancel={() => setIsModalOpen(false)}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitText={editingIngredient ? 'Değişiklikleri Kaydet' : 'Hammaddeyi Kaydet'}
          />
        </Modal>
      )}

      {/* Birim Dönüşümleri Modalı - Modal */}
      {conversionIngredient && (
        <Modal
          isOpen={Boolean(conversionIngredient)}
          onClose={() => setConversionIngredient(null)}
          maxWidthClass="max-w-[600px]"
        >
          <ModalHeader
            title={`${conversionIngredient.name} - Birim Dönüşümleri`}
            subtitle="Farklı birimler arası çarpan oranlarını yapılandırın."
            icon={Scale}
            onClose={() => setConversionIngredient(null)}
          />

          <ModalBody>
            <div className="space-y-4">
              <form
                onSubmit={handleAddConversion}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
              >
                <div className="text-xs font-bold text-slate-900">Yeni Dönüşüm Ekle</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Kaynak Birim</label>
                    <input
                      type="text"
                      value={fromUnitCode}
                      onChange={(e) => setFromUnitCode(e.target.value)}
                      placeholder="Örn: g"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hedef Birim</label>
                    <input
                      type="text"
                      value={toUnitCode}
                      onChange={(e) => setToUnitCode(e.target.value)}
                      placeholder="Örn: kg"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Çarpan</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={conversionFactor}
                      onChange={(e) => setConversionFactor(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addingConversion}
                    className="w-full px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition-colors shadow-xs"
                  >
                    Ekle
                  </button>
                </div>
              </form>

              {conversionsLoading ? (
                <div className="text-center py-6 text-slate-500 text-sm">Dönüşümler yükleniyor...</div>
              ) : conversions.length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-sm">
                  Henüz birim dönüşümü eklenmemiş.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs text-slate-900 border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                        <th className="p-3">Kaynak</th>
                        <th className="p-3">Çarpan</th>
                        <th className="p-3">Hedef</th>
                        <th className="p-3">Durum</th>
                        <th className="p-3 text-right">İşlemler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {conversions.map((conv, idx) => (
                        <tr key={conv.id || conv.unitCode || idx}>
                          <td className="p-3 font-semibold">1 {conv.fromUnitCode || conv.unitCode}</td>
                          <td className="p-3">= {conv.conversionFactor}</td>
                          <td className="p-3 font-semibold">{conv.toUnitCode || 'Birim'}</td>
                          <td className="p-3">
                            <StatusBadge status={conv.isActive ? 'active' : 'passive'} size="sm" />
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                className="btn btn-secondary btn-icon"
                                onClick={() => handleToggleConversion(conv.id || '', Boolean(conv.isActive))}
                              >
                                <Power size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-icon"
                                onClick={() => handleDeleteConversion(conv.id || '')}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </ModalBody>

          <ModalFooter
            onCancel={() => setConversionIngredient(null)}
            cancelText="Kapat"
            noteText="Birim dönüşümleri reçete maliyet hesaplamalarında otomatik kullanılır."
          />
        </Modal>
      )}
    </div>
  );
};

export default IngredientManagementView;
