import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Utensils,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  TrendingDown,
  TrendingUp,
  Package,
  Layers,
  FileText,
  AlertCircle,
  Loader2,
  HelpCircle,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  productionOrderService,
  type ProducibleRecipeDto,
  type PreviewProductionOrderDto,
  type ProductionOrderDto,
  type CreateProductionOrderDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import queryClient from '../../../api/queryClient';

interface CreateProductionOrderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (created: ProductionOrderDto) => void;
}

export const CreateProductionOrderDrawer: React.FC<CreateProductionOrderDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [recipes, setRecipes] = useState<ProducibleRecipeDto[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(false);

  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [targetQuantity, setTargetQuantity] = useState<number | string>(1);
  const [actualQuantity, setActualQuantity] = useState<number | string>(1);
  const [notes, setNotes] = useState('');

  // Preview State
  const [preview, setPreview] = useState<PreviewProductionOrderDto | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Load Producible Recipes when drawer opens
  useEffect(() => {
    if (!isOpen) return;

    setRecipesLoading(true);
    setGeneralError(null);
    setErrors({});
    setSelectedRecipeId('');
    setTargetQuantity(1);
    setActualQuantity(1);
    setNotes('');
    setPreview(null);

    productionOrderService
      .getProducibleRecipes()
      .then((data) => {
        const list = Array.isArray(data) ? data : (data as any)?.items || [];
        setRecipes(list);
      })
      .catch((err) => {
        const parsed = parseApiError(err, 'Üretilebilir reçeteler yüklenemedi.');
        setGeneralError(parsed.message);
      })
      .finally(() => {
        setRecipesLoading(false);
      });
  }, [isOpen]);

  const selectedRecipe = useMemo(() => {
    return recipes.find((r) => r.id === selectedRecipeId || r.recipeId === selectedRecipeId);
  }, [recipes, selectedRecipeId]);

  // Trigger preview when recipe or target quantity changes
  useEffect(() => {
    const numTarget = typeof targetQuantity === 'number' ? targetQuantity : parseFloat(targetQuantity);

    if (!selectedRecipeId || isNaN(numTarget) || numTarget <= 0) {
      setPreview(null);
      return;
    }

    setPreviewLoading(true);
    setGeneralError(null);

    const timer = setTimeout(() => {
      productionOrderService
        .preview({
          recipeId: selectedRecipeId,
          targetQuantity: numTarget,
        })
        .then((data) => {
          setPreview(data);
        })
        .catch((err) => {
          const parsed = parseApiError(err, 'Gereksinim önizlemesi hesaplanamadı.');
          setGeneralError(parsed.message);
          setPreview(null);
        })
        .finally(() => {
          setPreviewLoading(false);
        });
    }, 250);

    return () => clearTimeout(timer);
  }, [selectedRecipeId, targetQuantity]);

  // Sync actual quantity default when target quantity changes if user hasn't modified it
  const handleTargetQuantityChange = (val: string) => {
    setTargetQuantity(val === '' ? '' : parseFloat(val));
    setActualQuantity(val === '' ? '' : parseFloat(val));
  };

  // Verim Farkı Hesabı (targetQuantity - actualQuantity)
  const yieldVariance = useMemo(() => {
    const numTarget = typeof targetQuantity === 'number' ? targetQuantity : parseFloat(targetQuantity) || 0;
    const numActual = typeof actualQuantity === 'number' ? actualQuantity : parseFloat(actualQuantity) || 0;
    return numTarget - numActual;
  }, [targetQuantity, actualQuantity]);

  // Tahmini Çıktı Birim Maliyeti (totalEstimatedCost / actualQuantity)
  const actualUnitCost = useMemo(() => {
    const numActual = typeof actualQuantity === 'number' ? actualQuantity : parseFloat(actualQuantity) || 0;
    if (!preview || numActual <= 0) return 0;
    return preview.totalEstimatedCost / numActual;
  }, [preview, actualQuantity]);

  // Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!selectedRecipeId) {
      errs.recipeId = 'Lütfen üretilecek reçeteyi seçiniz.';
    }

    const numTarget = typeof targetQuantity === 'number' ? targetQuantity : parseFloat(targetQuantity);
    if (isNaN(numTarget) || numTarget <= 0) {
      errs.targetQuantity = 'Hedef miktar 0’dan büyük olmalıdır.';
    }

    const numActual = typeof actualQuantity === 'number' ? actualQuantity : parseFloat(actualQuantity);
    if (isNaN(numActual) || numActual <= 0) {
      errs.actualQuantity = 'Fiili üretilen miktar 0’dan büyük olmalıdır.';
    }

    if (preview && !preview.isAllSufficient) {
      errs.stock = 'Bileşen stokları yetersiz olduğundan üretim emri kaydedilemez.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Order
  const handleExecuteCreate = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    setGeneralError(null);
    try {
      const payload: CreateProductionOrderDto = {
        recipeId: selectedRecipeId,
        targetQuantity: Number(targetQuantity),
        actualQuantity: Number(actualQuantity),
        notes: notes.trim() || undefined,
      };

      const created = await productionOrderService.create(payload);
      setIsConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['production-orders'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });
      queryClient.invalidateQueries({ queryKey: ['stock-transactions'] });
      onSuccess(created);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Üretim emri oluşturulamadı.');
      setGeneralError(parsed.message);
      setIsConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const isFormValid = Boolean(
    selectedRecipeId &&
      preview &&
      preview.isAllSufficient &&
      Number(targetQuantity) > 0 &&
      Number(actualQuantity) > 0
  );

  const footer = (
    <div className="flex items-center justify-end gap-3 w-full">
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="btn btn-secondary text-xs"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={() => {
          if (validateForm()) {
            setIsConfirmOpen(true);
          }
        }}
        disabled={submitting || !isFormValid}
        className={`btn btn-primary text-xs shadow-sm ${
          isFormValid
            ? 'bg-emerald-600 hover:bg-emerald-500'
            : 'opacity-50 cursor-not-allowed bg-slate-400'
        }`}
      >
        <Utensils size={15} />
        <span>{l('SaveProductionAndPostToStock', 'Üretimi Kaydet ve Stoğa İşle')}</span>
      </button>
    </div>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={l('NewProductionOrder', 'Yeni Üretim Emri')}
        subtitle={l('CreateBatchOrSemiFinishedProductionFromRecipe', 'Reçeteden toplu veya yarı mamul üretim kaydı oluşturun.')}
        icon={Utensils}
        placement="right"
        widthClass="max-w-3xl"
        footer={footer}
      >
        <div className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="font-medium leading-relaxed">{generalError}</span>
            </div>
          )}

          {/* 1. Recipe & Target Selection */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              1. Üretilecek Reçete ve Miktar Belirleme
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              {/* Recipe Selector */}
              <div className="sm:col-span-8">
                <label htmlFor="producible-recipe-select" className="block text-xs font-semibold text-slate-700 mb-1">
                  Üretilebilir Reçete Seçiniz <span className="text-rose-500">*</span>
                </label>
                {recipesLoading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>{l('LoadingRecipes', 'Reçeteler listeleniyor...')}</span>
                  </div>
                ) : (
                  <select
                    id="producible-recipe-select"
                    value={selectedRecipeId}
                    disabled={submitting}
                    onChange={(e) => setSelectedRecipeId(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs bg-white text-slate-900 focus:outline-none ${
                      errors.recipeId ? 'border-rose-400' : 'border-slate-300 focus:border-emerald-500'
                    }`}
                  >
                    <option value="">{l('ChooseProducibleRecipe', '-- Üretilebilir Reçete Seçiniz --')}</option>
                    {recipes.map((r) => (
                      <option key={r.id || r.recipeId} value={r.id || r.recipeId}>
                        {r.name} {r.code ? `(${r.code})` : ''} → Çıktı: {r.outputIngredientName} ({r.outputUnitCode})
                      </option>
                    ))}
                  </select>
                )}
                {errors.recipeId && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.recipeId}</p>
                )}
              </div>

              {/* Target Quantity Input */}
              <div className="sm:col-span-4">
                <label htmlFor="target-quantity-input" className="block text-xs font-semibold text-slate-700 mb-1">
                  Hedef Miktar ({selectedRecipe?.outputUnitCode || 'Porsiyon'}) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="target-quantity-input"
                  type="number"
                  min="0.01"
                  step="any"
                  value={targetQuantity}
                  disabled={submitting || !selectedRecipeId}
                  onChange={(e) => handleTargetQuantityChange(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none ${
                    errors.targetQuantity
                      ? 'border-rose-400'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                {errors.targetQuantity && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.targetQuantity}</p>
                )}
              </div>
            </div>

            {/* Selected Recipe Output Summary Badge */}
            {selectedRecipe && (
              <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Package size={16} className="text-emerald-600" />
                  <span>
                    Üretilecek Çıktı: <strong>{selectedRecipe.outputIngredientName}</strong>
                  </span>
                </div>
                <span className="font-mono text-slate-500 text-[11px]">
                  Birim: <strong>{selectedRecipe.outputUnitCode}</strong>
                </span>
              </div>
            )}
          </div>

          {/* 2. Live Requirements & Stock Sufficiency Preview */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                2. Canlı Bileşen Gereksinimi ve Stok Yeterlilik Önizlemesi
              </span>
              {previewLoading && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                  <Loader2 size={13} className="animate-spin" />
                  <span>{l('Calculating', 'Hesaplanıyor...')}</span>
                </div>
              )}
            </div>

            {!selectedRecipeId ? (
              <div className="py-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Bileşen gereksinimlerini görmek için lütfen bir reçete seçiniz.
              </div>
            ) : previewLoading && !preview ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                Gereksinimler hesaplanıyor...
              </div>
            ) : preview ? (
              <div className="space-y-3">
                {/* Stock Insufficiency Warning Banner */}
                {!preview.isAllSufficient && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-3 shadow-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">{l('InsufficientComponentStock', 'Yetersiz Bileşen Stoğu!')}</span>
                      <p className="text-rose-800 text-[11px] mt-0.5">
                        Üretim için gerekli bazı hammaddeler şube stoğunda yetersizdir. Kırmızı ile işaretlenen eksik malzemeleri tedarik etmeden üretim kaydedilemez.
                      </p>
                    </div>
                  </div>
                )}

                {/* Requirements Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">{l('ComponentIngredient', 'Bileşen (Hammadde)')}</th>
                        <th className="px-3 py-2.5 text-right">{l('NetRequirement', 'Net İhtiyaç')}</th>
                        <th className="px-3 py-2.5 text-center">Fire</th>
                        <th className="px-3 py-2.5 text-right font-bold text-slate-900">{l('GrossRequirement', 'Brüt İhtiyaç')}</th>
                        <th className="px-3 py-2.5 text-right">Mevcut Stok</th>
                        <th className="px-3 py-2.5 text-center">Durum</th>
                        <th className="px-3 py-2.5 text-right">Tahmini Maliyet</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(preview.requirements || []).map((req) => (
                        <tr
                          key={req.ingredientDefinitionId}
                          className={`transition-colors ${
                            !req.isSufficient ? 'bg-rose-50/60' : 'hover:bg-slate-50/50'
                          }`}
                        >
                          {/* Ingredient Info */}
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-slate-900 block">{req.ingredientName}</span>
                            {req.ingredientCode && (
                              <span className="font-mono text-[10px] text-slate-400 block">
                                {req.ingredientCode}
                              </span>
                            )}
                          </td>

                          {/* Net Quantity */}
                          <td className="px-3 py-2.5 text-right text-slate-600">
                            {req.netQuantity.toFixed(3)} {req.unitCode}
                          </td>

                          {/* Waste Percentage */}
                          <td className="px-3 py-2.5 text-center text-slate-500 font-mono text-[11px]">
                            %{req.wastePercentage || 0}
                          </td>

                          {/* Gross Quantity */}
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {req.grossQuantity.toFixed(3)} {req.unitCode}
                          </td>

                          {/* Current Stock */}
                          <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                            {req.currentStock.toFixed(3)} {req.unitCode}
                          </td>

                          {/* Sufficiency Badge */}
                          <td className="px-3 py-2.5 text-center">
                            {req.isSufficient ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 size={10} />
                                <span>Yeterli</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                <XCircle size={10} />
                                <span>
                                  Eksik: {(req.missingQuantity || (req.grossQuantity - req.currentStock)).toFixed(2)} {req.unitCode}
                                </span>
                              </span>
                            )}
                          </td>

                          {/* Cost */}
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                            ₺{req.totalCost.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Total Preview Cost */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">{l('TotalEstimatedComponentConsumptionCost', 'Toplam Tahmini Bileşen Tüketim Maliyeti:')}</span>
                  <strong className="text-sm font-black text-slate-900">
                    ₺{preview.totalEstimatedCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Actual Output Quantity & Yield Variance */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              3. Fiili Gerçekleşen Üretim ve Verim Farkı
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              {/* Actual Output Quantity Input */}
              <div>
                <label htmlFor="actual-quantity-input" className="block text-xs font-semibold text-slate-700 mb-1">
                  Fiili Üretilen Çıktı Miktarı ({selectedRecipe?.outputUnitCode || 'Birim'}) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="actual-quantity-input"
                  type="number"
                  min="0.01"
                  step="any"
                  value={actualQuantity}
                  disabled={submitting || !selectedRecipeId}
                  onChange={(e) => setActualQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-black text-slate-900 focus:outline-none ${
                    errors.actualQuantity
                      ? 'border-rose-400'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                {errors.actualQuantity && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.actualQuantity}</p>
                )}
                <span className="text-[11px] text-slate-400 block mt-1">
                  Stoğa fiilen eklenecek ara ürün / mamul miktarı.
                </span>
              </div>

              {/* Yield Variance & Unit Cost Card */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">{l('YieldDifferenceTargetVsActual', 'Verim Farkı (Hedef - Fiili):')}</span>
                  <span
                    className={`font-mono font-bold px-2 py-0.5 rounded-md text-xs ${
                      yieldVariance === 0
                        ? 'bg-slate-200 text-slate-800'
                        : yieldVariance < 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {yieldVariance > 0 ? `+${yieldVariance.toFixed(2)} (Eksik)` : yieldVariance < 0 ? `${yieldVariance.toFixed(2)} (Ekstra)` : '0.00 (Tam Verim)'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-500">{l('ActualUnitCost', 'Gerçekleşen Birim Maliyet:')}</span>
                  <strong className="text-xs font-black text-slate-900">
                    ₺{actualUnitCost.toFixed(2)} / {selectedRecipe?.outputUnitCode || 'Birim'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Production Notes */}
            <div>
              <label htmlFor="production-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Üretim Notu / Açıklama
              </label>
              <input
                id="production-notes"
                type="text"
                placeholder={l('ExampleBatchNote', 'Örn: Sabah partisi 1. postası...')}
                value={notes}
                disabled={submitting}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </Drawer>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={l('SaveProductionAndPostToStock', 'Üretimi Kaydet ve Stoğa İşle')}
        message={
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              <strong>{selectedRecipe?.name}</strong> reçetesi için <strong>{actualQuantity} {selectedRecipe?.outputUnitCode}</strong> çıktı stoğa eklenecektir.
            </p>
            <p>
              Tüketilen bileşenler hammadde stoklarından anında düşülecektir.
            </p>
            <p className="font-bold text-slate-700">
              Bu işlem resmi ve tek seferlik olup geri alınamaz. Onaylıyor musunuz?
            </p>
          </div>
        }
        confirmText="Evet, Üretimi Stoğa İşle"
        cancelText="Vazgeç"
        variant="info"
        loading={submitting}
        onConfirm={handleExecuteCreate}
        onClose={() => setIsConfirmOpen(false)}
      />
    </>
  );
};

export default CreateProductionOrderDrawer;
