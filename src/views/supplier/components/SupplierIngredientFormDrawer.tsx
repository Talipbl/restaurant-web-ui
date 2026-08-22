import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DollarSign,
  Calendar,
  AlertCircle,
  Loader2,
  Package,
  Truck,
  Scale,
  Clock,
  ShoppingCart,
  Percent,
  CheckCircle2,
  X,
  Info,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';
import {
  supplierIngredientService,
  supplierService,
  ingredientService,
  type SupplierIngredientDto,
  type SupplierDto,
  type IngredientDto,
  type CreateSupplierIngredientDto,
  type UpdateSupplierIngredientDto,
} from '../../../api/services';
import { supplierIngredientSchema } from '../../../schemas/supplierIngredient';
import { parseApiError } from '../../../utils/apiErrorHandler';
import queryClient from '../../../api/queryClient';

export interface SupplierIngredientFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  item?: SupplierIngredientDto | null;
  fixedSupplierId?: string;
  fixedSupplierTitle?: string;
  fixedIngredientId?: string;
  fixedIngredientName?: string;
  onSuccess: (saved: SupplierIngredientDto, mode: 'create' | 'edit') => void;
  onErrorToast?: (msg: string) => void;
}

interface FormState {
  supplierId: string;
  ingredientDefinitionId: string;
  purchaseUnitCode: string;
  unitPrice: number | '';
  taxRate: number | '';
  currency: string;
  validFrom: string;
  validTo: string;
  minimumOrderQuantity: number | '';
  leadTimeDays: number | '';
  supplierProductCode: string;
  isActive: boolean;
}

const getTodayDateString = () => new Date().toISOString().slice(0, 10);

const DEFAULT_FORM: FormState = {
  supplierId: '',
  ingredientDefinitionId: '',
  purchaseUnitCode: '',
  unitPrice: 0,
  taxRate: 1,
  currency: 'TRY',
  validFrom: getTodayDateString(),
  validTo: '',
  minimumOrderQuantity: '',
  leadTimeDays: '',
  supplierProductCode: '',
  isActive: true,
};

export const SupplierIngredientFormDrawer: React.FC<SupplierIngredientFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  item,
  fixedSupplierId,
  fixedSupplierTitle,
  fixedIngredientId,
  fixedIngredientName,
  onSuccess,
  onErrorToast,
}) => {
  const { l } = useLocalization();
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [initialForm, setInitialForm] = useState<FormState>(DEFAULT_FORM);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientDto | null>(null);
  const [loadingLookups, setLoadingLookups] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const isCreate = mode === 'create';

  // Load lookups when opened
  useEffect(() => {
    if (!isOpen) return;

    const loadLookups = async () => {
      setLoadingLookups(true);
      try {
        const [supRes, ingRes] = await Promise.all([
          supplierService.getList({ isActive: true, maxResultCount: 200 }),
          ingredientService.getList({ isActive: true, maxResultCount: 500 }),
        ]);
        setSuppliers(supRes.items || []);
        setIngredients(ingRes.items || []);
      } catch (err: any) {
        // non-blocking
      } finally {
        setLoadingLookups(false);
      }
    };

    loadLookups();
  }, [isOpen]);

  // Set initial form state
  useEffect(() => {
    if (!isOpen) return;

    setFieldErrors({});
    setGeneralError(null);

    if (mode === 'edit' && item) {
      const editState: FormState = {
        supplierId: item.supplierId,
        ingredientDefinitionId: item.ingredientDefinitionId,
        purchaseUnitCode: item.purchaseUnitCode,
        unitPrice: item.unitPrice ?? 0,
        taxRate: item.taxRate ?? 0,
        currency: item.currency || 'TRY',
        validFrom: item.validFrom ? item.validFrom.slice(0, 10) : getTodayDateString(),
        validTo: item.validTo ? item.validTo.slice(0, 10) : '',
        minimumOrderQuantity: item.minimumOrderQuantity ?? '',
        leadTimeDays: item.leadTimeDays ?? '',
        supplierProductCode: item.supplierProductCode || '',
        isActive: item.isActive ?? true,
      };
      setForm(editState);
      setInitialForm(editState);
    } else {
      const targetSupplierId = fixedSupplierId || '';
      const targetIngredientId = fixedIngredientId || '';
      const createState: FormState = {
        ...DEFAULT_FORM,
        supplierId: targetSupplierId,
        ingredientDefinitionId: targetIngredientId,
        validFrom: getTodayDateString(),
      };
      setForm(createState);
      setInitialForm(createState);
    }
  }, [isOpen, mode, item, fixedSupplierId, fixedIngredientId]);

  // Fetch full ingredient detail to get unit conversions if needed
  useEffect(() => {
    const ingId = form.ingredientDefinitionId || fixedIngredientId;
    if (!ingId) {
      setSelectedIngredient(null);
      return;
    }

    // Try finding in preloaded ingredients first
    const found = ingredients.find((i) => i.ingredientDefinitionId === ingId);
    if (found && found.unitConversions) {
      setSelectedIngredient(found);
      if (!form.purchaseUnitCode && found.baseUnitCode) {
        setForm((prev) => ({ ...prev, purchaseUnitCode: found.baseUnitCode || '' }));
      }
      return;
    }

    // Otherwise fetch detail
    let isCancelled = false;
    ingredientService
      .get(ingId)
      .then((fullIng) => {
        if (isCancelled) return;
        setSelectedIngredient(fullIng);
        if (!form.purchaseUnitCode && fullIng.baseUnitCode) {
          setForm((prev) => ({ ...prev, purchaseUnitCode: fullIng.baseUnitCode || '' }));
        }
      })
      .catch(() => {
        // ignore
      });

    return () => {
      isCancelled = true;
    };
  }, [form.ingredientDefinitionId, fixedIngredientId, ingredients]);

  // Available purchase units: base unit + conversions with isForPurchase === true
  const allowedPurchaseUnits = useMemo(() => {
    if (!selectedIngredient) return [];
    const units: { code: string; label: string; isBase: boolean }[] = [];
    const seenCodes = new Set<string>();

    if (selectedIngredient.baseUnitCode) {
      const bCode = selectedIngredient.baseUnitCode.trim();
      units.push({
        code: bCode,
        label: `${bCode} (Ana Birim)`,
        isBase: true,
      });
      seenCodes.add(bCode.toLowerCase());
    }

    if (selectedIngredient.unitConversions) {
      selectedIngredient.unitConversions.forEach((uc) => {
        const uCode = (uc.unitCode || uc.fromUnitCode || uc.toUnitCode || '').trim();
        if (
          uc.isForPurchase &&
          uCode &&
          !seenCodes.has(uCode.toLowerCase())
        ) {
          units.push({
            code: uCode,
            label: `${uCode} (${uc.conversionFactor} ${selectedIngredient.baseUnitCode})`,
            isBase: false,
          });
          seenCodes.add(uCode.toLowerCase());
        }
      });
    }
    return units;
  }, [selectedIngredient]);

  const isDirty = useCallback(() => {
    return (
      form.supplierId !== initialForm.supplierId ||
      form.ingredientDefinitionId !== initialForm.ingredientDefinitionId ||
      form.purchaseUnitCode !== initialForm.purchaseUnitCode ||
      form.unitPrice !== initialForm.unitPrice ||
      form.taxRate !== initialForm.taxRate ||
      form.currency !== initialForm.currency ||
      form.validFrom !== initialForm.validFrom ||
      form.validTo !== initialForm.validTo ||
      form.minimumOrderQuantity !== initialForm.minimumOrderQuantity ||
      form.leadTimeDays !== initialForm.leadTimeDays ||
      form.supplierProductCode !== initialForm.supplierProductCode ||
      form.isActive !== initialForm.isActive
    );
  }, [form, initialForm]);

  useUnsavedChangesWarning(isOpen && isDirty());

  const handleRequestClose = () => {
    if (submitting) return;
    if (isDirty()) {
      const confirmed = window.confirm(
        'Kaydedilmemiş fiyat değişiklikleriniz var. Çıkmak istediğinize emin misiniz?'
      );
      if (!confirmed) return;
    }
    onClose();
  };

  const validate = (): boolean => {
    const payload = {
      supplierId: form.supplierId.trim(),
      ingredientDefinitionId: form.ingredientDefinitionId.trim(),
      purchaseUnitCode: form.purchaseUnitCode.trim(),
      unitPrice: form.unitPrice === '' ? Number.NaN : Number(form.unitPrice),
      taxRate: form.taxRate === '' ? Number.NaN : Number(form.taxRate),
      currency: form.currency.trim() || 'TRY',
      validFrom: form.validFrom.trim(),
      validTo: form.validTo.trim() || null,
      minimumOrderQuantity:
        form.minimumOrderQuantity === '' ? null : Number(form.minimumOrderQuantity),
      leadTimeDays: form.leadTimeDays === '' ? null : Number(form.leadTimeDays),
      supplierProductCode: form.supplierProductCode.trim() || null,
      isActive: form.isActive,
    };

    const result = supplierIngredientSchema.safeParse(payload);
    if (result.success) {
      // Also verify that purchaseUnitCode is in allowed units if units list is loaded
      if (
        allowedPurchaseUnits.length > 0 &&
        !allowedPurchaseUnits.some(
          (u) => u.code.toLowerCase() === payload.purchaseUnitCode.toLowerCase()
        )
      ) {
        setFieldErrors({
          purchaseUnitCode: 'Seçilen alış birimi, malzemenin satın alma için izin verilen birimlerinden biri olmalıdır.',
        });
        return false;
      }

      setFieldErrors({});
      return true;
    }

    const errs: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as string;
      if (!errs[field]) errs[field] = issue.message;
    }
    setFieldErrors(errs);
    return false;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;
    setGeneralError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      let saved: SupplierIngredientDto;
      const commonInput = {
        purchaseUnitCode: form.purchaseUnitCode.trim(),
        unitPrice: Number(form.unitPrice),
        taxRate: Number(form.taxRate),
        currency: form.currency.trim(),
        validFrom: form.validFrom.trim(),
        validTo: form.validTo.trim() || null,
        minimumOrderQuantity:
          form.minimumOrderQuantity === '' ? null : Number(form.minimumOrderQuantity),
        leadTimeDays: form.leadTimeDays === '' ? null : Number(form.leadTimeDays),
        supplierProductCode: form.supplierProductCode.trim() || null,
      };

      if (isCreate) {
        const createPayload: CreateSupplierIngredientDto = {
          ...commonInput,
          supplierId: form.supplierId.trim(),
          ingredientDefinitionId: form.ingredientDefinitionId.trim(),
          isActive: form.isActive,
        };
        saved = await supplierIngredientService.create(createPayload);
      } else {
        const updatePayload: UpdateSupplierIngredientDto = {
          ...commonInput,
          isActive: form.isActive,
        };
        saved = await supplierIngredientService.update(item!.id, updatePayload);
      }

      queryClient.invalidateQueries({ queryKey: ['supplier-ingredients'] });
      queryClient.invalidateQueries({ queryKey: ['supplier-pricing'] });
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['ingredients'] });

      onSuccess(saved, mode);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(
        err,
        isCreate ? 'Fiyat kaydı oluşturulamadı.' : 'Fiyat kaydı güncellenemedi.'
      );
      const valErrors =
        err?.validationErrors || err?.response?.data?.error?.validationErrors || parsed.validationErrors;

      if (Array.isArray(valErrors) && valErrors.length > 0) {
        const fieldErrs: Record<string, string> = {};
        for (const ve of valErrors) {
          const members: string[] = ve.members || [];
          const member = members[0]?.toLowerCase() || '';
          if (member && ve.message) fieldErrs[member] = ve.message;
        }
        if (Object.keys(fieldErrs).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...fieldErrs }));
        }
      }

      setGeneralError(parsed.message);
      if (onErrorToast) onErrorToast(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const currentSupplierTitle =
    fixedSupplierTitle ||
    suppliers.find((s) => s.id === form.supplierId)?.title ||
    'Tedarikçi';

  const currentIngredientName =
    fixedIngredientName ||
    ingredients.find((i) => i.id === form.ingredientDefinitionId)?.name ||
    'Malzeme';

  const drawerFooter = (
    <div className="flex items-center justify-end gap-3 w-full">
      <button
        type="button"
        onClick={handleRequestClose}
        disabled={submitting}
        className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-all cursor-pointer"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={() => handleSubmit()}
        disabled={submitting || loadingLookups}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <span>{isCreate ? 'Fiyatı Kaydet' : 'Değişiklikleri Kaydet'}</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={isCreate ? 'Yeni Tedarikçi Fiyatı Ekle' : 'Tedarikçi Fiyatını Düzenle'}
      subtitle={`${currentSupplierTitle} — ${currentIngredientName}`}
      icon={DollarSign}
      placement="right"
      widthClass="max-w-xl"
      footer={drawerFooter}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General error banner */}
        {generalError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <span className="font-bold block">{l('TransactionFailed', 'İşlem Başarısız')}</span>
              <p className="text-rose-700 text-[11px] leading-relaxed mt-0.5">{generalError}</p>
            </div>
          </div>
        )}

        {/* 1. Tedarikçi & Malzeme Seçimi */}
        <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
          <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
            <Truck size={14} className="text-emerald-600" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Tedarikçi & Malzeme Eşleşmesi
            </span>
          </div>

          {/* Supplier Select or Badge */}
          {fixedSupplierId ? (
            <div>
              <span className="text-xs font-semibold text-slate-600 block mb-1">{l('Supplier', 'Tedarikçi:')}</span>
              <div className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900 flex items-center justify-between">
                <span>{fixedSupplierTitle || 'Seçili Tedarikçi'}</span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Sabit
                </span>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="supplier-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Tedarikçi <span className="text-rose-500">*</span>
              </label>
              <select
                id="supplier-select"
                value={form.supplierId}
                disabled={!isCreate || submitting || loadingLookups}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, supplierId: e.target.value }));
                  if (fieldErrors.supplierId) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.supplierId;
                      return next;
                    });
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 focus:outline-none disabled:bg-slate-100 disabled:cursor-not-allowed ${fieldErrors.supplierId
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
              >
                <option value="">{l('ChooseSupplier', '-- Tedarikçi Seçiniz --')}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} {s.code ? `(${s.code})` : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.supplierId && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.supplierId}</span>
                </p>
              )}
            </div>
          )}

          {/* Ingredient Select or Badge */}
          {fixedIngredientId ? (
            <div>
              <span className="text-xs font-semibold text-slate-600 block mb-1">Hammadde / Malzeme:</span>
              <div className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900 flex items-center justify-between">
                <span>{fixedIngredientName || 'Seçili Malzeme'}</span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Sabit
                </span>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="ingredient-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Hammadde / Malzeme <span className="text-rose-500">*</span>
              </label>
              <select
                id="ingredient-select"
                value={form.ingredientDefinitionId}
                disabled={!isCreate || submitting || loadingLookups}
                onChange={(e) => {
                  const val = e.target.value;
                  const ing = ingredients.find((i) => i.ingredientDefinitionId === val);
                  setForm((prev) => ({
                    ...prev,
                    ingredientDefinitionId: val,
                    purchaseUnitCode: ing?.baseUnitCode || '',
                  }));
                  if (fieldErrors.ingredientDefinitionId) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.ingredientDefinitionId;
                      return next;
                    });
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 focus:outline-none disabled:bg-slate-100 disabled:cursor-not-allowed ${fieldErrors.ingredientDefinitionId
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
              >
                <option value="">{l('ChooseMaterial', '-- Malzeme Seçiniz --')}</option>
                {ingredients.map((i) => (
                  <option key={i.ingredientDefinitionId} value={i.ingredientDefinitionId}>
                    {i.name} ({i.baseUnitCode}) {i.code ? `- ${i.code}` : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.ingredientDefinitionId && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.ingredientDefinitionId}</span>
                </p>
              )}
            </div>
          )}

          {/* Supplier Product Code */}
          <div>
            <label htmlFor="supplier-product-code" className="block text-xs font-semibold text-slate-700 mb-1">
              Tedarikçi Ürün / Katalog Kodu <span className="text-slate-400 font-normal">(opsiyonel)</span>
            </label>
            <input
              id="supplier-product-code"
              type="text"
              placeholder={l('ExampleSupplierItemCode', 'Örn: TED-UN-50KG')}
              value={form.supplierProductCode}
              disabled={submitting}
              onChange={(e) => setForm((prev) => ({ ...prev, supplierProductCode: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
            />
          </div>
        </section>

        {/* 2. Fiyat ve Birim Bilgileri */}
        <section className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
            <DollarSign size={14} className="text-emerald-600" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Fiyat, Vergi & Alış Birimi
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Purchase Unit Code */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="purchase-unit" className="block text-xs font-semibold text-slate-700">
                  Alış Birimi <span className="text-rose-500">*</span>
                </label>
                {selectedIngredient?.baseUnitCode && (
                  <span className="text-[10px] text-slate-400">
                    Ana: <strong>{selectedIngredient.baseUnitCode}</strong>
                  </span>
                )}
              </div>

              <select
                id="purchase-unit"
                value={form.purchaseUnitCode}
                disabled={submitting || !selectedIngredient}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, purchaseUnitCode: e.target.value }));
                  if (fieldErrors.purchaseUnitCode) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.purchaseUnitCode;
                      return next;
                    });
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 focus:outline-none disabled:bg-slate-100 ${fieldErrors.purchaseUnitCode
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
              >
                {!selectedIngredient ? (
                  <option value="">{l('SelectMaterialFirst', '-- Önce Malzeme Seçiniz --')}</option>
                ) : (
                  <>
                    <option value="">{l('SelectPurchaseUnit', '-- Alış Birimi Seçiniz --')}</option>
                    {allowedPurchaseUnits.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.label}
                      </option>
                    ))}
                  </>
                )}
              </select>

              {fieldErrors.purchaseUnitCode ? (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.purchaseUnitCode}</span>
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
                  <Info className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{l('OnlyBaseOrPurchaseConversionUnitsSelectable', 'Yalnızca ana birim veya satın almaya izin verilen dönüşüm birimleri seçilebilir.')}</span>
                </p>
              )}
            </div>

            {/* Currency */}
            <div>
              <label htmlFor="currency-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Para Birimi <span className="text-rose-500">*</span>
              </label>
              <select
                id="currency-select"
                value={form.currency}
                disabled={submitting}
                onChange={(e) => setForm((prev) => ({ ...prev, currency: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="TRY">TRY (₺)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            {/* Unit Price (KDV Hariç) */}
            <div>
              <label htmlFor="unit-price" className="block text-xs font-semibold text-slate-700 mb-1">
                Birim Fiyat (KDV Hariç) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="unit-price"
                  type="number"
                  step="0.0001"
                  min="0"
                  placeholder="0.00"
                  value={form.unitPrice}
                  disabled={submitting}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                    setForm((prev) => ({ ...prev, unitPrice: val }));
                    if (fieldErrors.unitPrice) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.unitPrice;
                        return next;
                      });
                    }
                  }}
                  className={`w-full pl-3.5 pr-12 py-2.5 rounded-xl border text-sm font-bold bg-white text-slate-900 focus:outline-none ${fieldErrors.unitPrice
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                  {form.currency}
                </span>
              </div>
              {fieldErrors.unitPrice && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.unitPrice}</span>
                </p>
              )}
            </div>

            {/* Tax Rate (%) */}
            <div>
              <label htmlFor="tax-rate" className="block text-xs font-semibold text-slate-700 mb-1">
                KDV Oranı (%) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="tax-rate"
                  type="number"
                  min="0"
                  max="100"
                  placeholder={l('ExampleOneTenTwenty', 'Örn: 1, 10, 20')}
                  value={form.taxRate}
                  disabled={submitting}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                    setForm((prev) => ({ ...prev, taxRate: val }));
                    if (fieldErrors.taxRate) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.taxRate;
                        return next;
                      });
                    }
                  }}
                  className={`w-full pl-3.5 pr-8 py-2.5 rounded-xl border text-sm font-bold bg-white text-slate-900 focus:outline-none ${fieldErrors.taxRate
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                />
                <Percent size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
              {fieldErrors.taxRate && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.taxRate}</span>
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Geçerlilik Tarihi ve Koşullar */}
        <section className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
            <Calendar size={14} className="text-emerald-600" />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Geçerlilik & Sipariş Koşulları
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Valid From */}
            <div>
              <label htmlFor="valid-from" className="block text-xs font-semibold text-slate-700 mb-1">
                Geçerlilik Başlangıç <span className="text-rose-500">*</span>
              </label>
              <input
                id="valid-from"
                type="date"
                value={form.validFrom}
                disabled={submitting}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, validFrom: e.target.value }));
                  if (fieldErrors.validFrom) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.validFrom;
                      return next;
                    });
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-white text-slate-900 focus:outline-none ${fieldErrors.validFrom
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
              />
              {fieldErrors.validFrom && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.validFrom}</span>
                </p>
              )}
            </div>

            {/* Valid To */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="valid-to" className="block text-xs font-semibold text-slate-700">
                  Geçerlilik Bitiş
                </label>
                <span className="text-[10px] text-slate-400">{l('EmptyMeansOpenEnded', 'Boş = Açık Uçlu')}</span>
              </div>
              <input
                id="valid-to"
                type="date"
                value={form.validTo}
                disabled={submitting}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, validTo: e.target.value }));
                  if (fieldErrors.validTo) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.validTo;
                      return next;
                    });
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium bg-white text-slate-900 focus:outline-none ${fieldErrors.validTo
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
              />
              {fieldErrors.validTo && (
                <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fieldErrors.validTo}</span>
                </p>
              )}
            </div>

            {/* Minimum Order Quantity */}
            <div>
              <label htmlFor="min-order-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                Minimum Sipariş Miktarı <span className="text-slate-400 font-normal">(opsiyonel)</span>
              </label>
              <div className="relative">
                <input
                  id="min-order-qty"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={l('ExampleTen', 'Örn: 10')}
                  value={form.minimumOrderQuantity}
                  disabled={submitting}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : parseFloat(e.target.value);
                    setForm((prev) => ({ ...prev, minimumOrderQuantity: val }));
                  }}
                  className="w-full pl-3.5 pr-14 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                  {form.purchaseUnitCode || 'birim'}
                </span>
              </div>
            </div>

            {/* Lead Time (Days) */}
            <div>
              <label htmlFor="lead-time-days" className="block text-xs font-semibold text-slate-700 mb-1">
                Teslim Süresi (Gün) <span className="text-slate-400 font-normal">(opsiyonel)</span>
              </label>
              <div className="relative">
                <input
                  id="lead-time-days"
                  type="number"
                  min="0"
                  placeholder={l('ExampleTwo', 'Örn: 2')}
                  value={form.leadTimeDays}
                  disabled={submitting}
                  onChange={(e) => {
                    const val = e.target.value === '' ? '' : parseInt(e.target.value, 10);
                    setForm((prev) => ({ ...prev, leadTimeDays: val }));
                  }}
                  className="w-full pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
                <Clock size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Active / Passive toggle */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-800 block">{l('PriceLineStatus', 'Fiyat Satırı Durumu')}</span>
              <span className="text-[11px] text-slate-500">{l('InactivePricesExcludedFromOrderSuggestions', 'Pasif fiyatlar sipariş önermelerinde dikkate alınmaz.')}</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                disabled={submitting}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
            </label>
          </div>
        </section>
      </form>
    </Drawer>
  );
};

export default SupplierIngredientFormDrawer;
