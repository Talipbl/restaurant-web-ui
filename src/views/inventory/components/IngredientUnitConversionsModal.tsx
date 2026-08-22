import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import { Scale, Plus, Trash2, Power, AlertCircle, Loader2 } from 'lucide-react';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import UnitSelect from '../../../components/common/UnitSelect';
import {
  ingredientService,
  type IngredientDto,
  type IngredientUnitConversionDto,
} from '../../../api/services';
import { ingredientUnitConversionSchema } from '../../../schemas/inventory';

export interface IngredientUnitConversionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: IngredientDto | null;
  onUpdated?: () => void;
}

export const IngredientUnitConversionsModal: React.FC<IngredientUnitConversionsModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  onUpdated,
}) => {
  const { l } = useLocalization();
  const [conversions, setConversions] = useState<IngredientUnitConversionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromUnitCode, setFromUnitCode] = useState('');
  const [conversionFactor, setConversionFactor] = useState<number | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const fetchConversions = async () => {
    if (!ingredient) return;
    setLoading(true);
    try {
      const data = await ingredientService.getUnitConversions(ingredient.id);
      setConversions(data || []);
    } catch {
      setConversions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && ingredient) {
      fetchConversions();
      setFromUnitCode('');
      setConversionFactor('');
      setFieldError(null);
    }
  }, [isOpen, ingredient]);

  if (!isOpen || !ingredient) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    const parsed = ingredientUnitConversionSchema.safeParse({
      fromUnitCode: fromUnitCode.trim(),
      toUnitCode: ingredient.baseUnitCode,
      conversionFactor: typeof conversionFactor === 'number' ? conversionFactor : parseFloat(conversionFactor as string) || 0,
      isForPurchase: true,
      isForRecipe: true,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Dönüşüm bilgileri geçersiz.');
      return;
    }

    if (fromUnitCode.trim().toLowerCase() === String(ingredient.baseUnitCode).toLowerCase()) {
      setFieldError('Kaynak birim ile ana birim aynı olamaz.');
      return;
    }

    setSubmitting(true);
    try {
      const newConv = await ingredientService.addUnitConversion(ingredient.id, {
        fromUnitCode: fromUnitCode.trim(),
        toUnitCode: String(ingredient.baseUnitCode),
        conversionFactor: parsed.data.conversionFactor,
      });
      setConversions(newConv.unitConversions || []);
      setFromUnitCode('');
      setConversionFactor('');
      if (onUpdated) onUpdated();
    } catch (err: any) {
      setFieldError(err?.message || 'Birim dönüşümü eklenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (conv: IngredientUnitConversionDto) => {
    const convId = conv.id || conv.unitCode;
    try {
      const updated = conv.isActive
        ? await ingredientService.deactivateUnitConversion(ingredient.id, convId)
        : await ingredientService.activateUnitConversion(ingredient.id, convId);
      setConversions((prev) =>
        prev.map((c) => ((c.id && c.id === convId) || c.unitCode === convId ? updated : c))
      );
      if (onUpdated) onUpdated();
    } catch (err: any) {
      alert(err?.message || 'Durum değiştirilemedi.');
    }
  };

  const handleDelete = async (conv: IngredientUnitConversionDto) => {
    const convId = conv.id || conv.unitCode;
    if (window.confirm('Bu dönüşüm kuralını silmek istediğinize emin misiniz?')) {
      try {
        await ingredientService.deleteUnitConversion(ingredient.id, convId);
        setConversions((prev) =>
          prev.filter((c) => (c.id ? c.id !== convId : c.unitCode !== convId))
        );
        if (onUpdated) onUpdated();
      } catch (err: any) {
        alert(err?.message || 'Silme işlemi başarısız.');
      }
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-[620px]">
      <ModalHeader
        title={`${ingredient.name} - Birim Dönüşümleri`}
        subtitle={`Ana Stok Birimi: ${ingredient.baseUnitCode}`}
        icon={Scale}
        onClose={onClose}
      />

      <ModalBody>
        <div className="space-y-4">
          {/* Ekleme Formu */}
          <form onSubmit={handleAdd} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
            <div className="text-xs font-bold text-slate-900">{l('AddNewConversion', 'Yeni Dönüşüm Ekle')}</div>

            {fieldError && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-1.5 font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Kaynak Birim
                </label>
                <UnitSelect
                  value={fromUnitCode}
                  onChange={(val) => setFromUnitCode(val)}
                  selectClassName="py-2 text-xs rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Çarpan Faktörü
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.00001"
                  value={conversionFactor}
                  onChange={(e) =>
                    setConversionFactor(
                      e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                    )
                  }
                  placeholder="0.001"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Hedef Birim
                </label>
                <input
                  type="text"
                  value={ingredient.baseUnitCode}
                  disabled
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-100 text-slate-600 font-semibold"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{submitting ? 'Ekleniyor...' : 'Ekle'}</span>
              </button>
            </div>
          </form>

          {/* Dönüşüm Tablosu */}
          {loading ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>{l('LoadingConversions', 'Dönüşümler yükleniyor...')}</span>
            </div>
          ) : conversions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
              Henüz birim dönüşümü tanımlanmamış.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="p-3">{l('ConversionFormula', 'Dönüşüm Formülü')}</th>
                    <th className="p-3">{l('Multiplier', 'Çarpan')}</th>
                    <th className="p-3">Durum</th>
                    <th className="p-3 text-right">{l('Transaction', 'İşlem')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {conversions.map((conv, idx) => (
                    <tr key={conv.id || conv.unitCode || idx}>
                      <td className="p-3 font-semibold text-slate-900">
                        1 {conv.fromUnitCode || conv.unitCode} = {conv.conversionFactor}{' '}
                        {conv.toUnitCode || ingredient.baseUnitCode}
                      </td>
                      <td className="p-3 font-mono text-slate-600">{conv.conversionFactor}</td>
                      <td className="p-3">
                        <StatusBadge
                          status={conv.isActive !== false ? 'active' : 'passive'}
                          size="sm"
                          label={conv.isActive !== false ? 'Aktif' : 'Pasif'}
                        />
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggle(conv)}
                            className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            title={conv.isActive !== false ? 'Pasife Al' : 'Aktifleştir'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(conv)}
                            className="p-1 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
        onCancel={onClose}
        cancelText="Kapat"
        noteText="Birim dönüşümleri satın alma ve reçete sarfiyat hesaplarında otomatik kullanılır."
      />
    </Modal>
  );
};

export default IngredientUnitConversionsModal;
