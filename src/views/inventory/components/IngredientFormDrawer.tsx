import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Package,
  Layers,
  Building2,
  DollarSign,
  Loader2,
  AlertCircle,
  Plus,
  Edit,
  Scale,
  ShieldAlert,
  Calendar,
  Truck,
  Trash2,
  Check,
  Percent,
  Sparkles,
} from 'lucide-react';
import {
  ingredientService,
  supplierService,
  organizationUnitService,
  type IngredientDto,
  type CreateIngredientDto,
  type UpdateIngredientDto,
  type SupplierDto,
  type OrganizationUnitLookupDto,
  type IngredientUnitConversionDto,
} from '../../../api/services';
import { ingredientSchema, ingredientUnitConversionSchema } from '../../../schemas/inventory';
import Drawer from '../../../components/common/Drawer';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface IngredientFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  ingredient?: IngredientDto | null;
  ingredientId?: string | null;
  onSuccess: (ingredient: IngredientDto, mode: 'create' | 'edit') => void;
  onErrorToast?: (message: string) => void;
}

type TabType = 'basic' | 'stock' | 'order' | 'units' | 'nutrition' | 'branches';

interface FormState {
  name: string;
  code: string;
  description: string;
  baseUnitCode: string;
  unitCost: number | '';
  currency: string;
  reorderPoint: number | '';
  targetStockLevel: number | '';
  leadTimeDays: number | '';
  wastePercentage: number | '';
  preferredSupplierId: string;
  allergens: string[];
  calories: number | '';
  protein: number | '';
  carbohydrates: number | '';
  fat: number | '';
  selectedOuIds: string[];
}

const DEFAULT_FORM_STATE: FormState = {
  name: '',
  code: '',
  description: '',
  baseUnitCode: 'kg',
  unitCost: '',
  currency: 'TRY',
  reorderPoint: '',
  targetStockLevel: '',
  leadTimeDays: '',
  wastePercentage: 0,
  preferredSupplierId: '',
  allergens: [],
  calories: '',
  protein: '',
  carbohydrates: '',
  fat: '',
  selectedOuIds: [],
};

const COMMON_ALLERGENS = [
  'Gluten',
  'Süt ve Süt Ürünleri (Laktoz)',
  'Yumurta',
  'Yer Fıstığı',
  'Ağaç Fıstığı (Ceviz, Fındık vb.)',
  'Soya',
  'Balık',
  'Kabuklu Deniz Ürünleri',
  'Susam',
  'Kereviz',
  'Hardal',
  'Kükürt Dioksit / Sülfitler',
];

const STANDARD_UNITS = [
  { code: 'kg', name: 'Kilogram (kg)' },
  { code: 'g', name: 'Gram (g)' },
  { code: 'litre', name: 'Litre (lt)' },
  { code: 'ml', name: 'Mililitre (ml)' },
  { code: 'adet', name: 'Adet' },
  { code: 'porsiyon', name: 'Porsiyon' },
  { code: 'paket', name: 'Paket' },
  { code: 'kutu', name: 'Kutu' },
  { code: 'şişe', name: 'Şişe' },
  { code: 'teneke', name: 'Teneke' },
];

export const IngredientFormDrawer: React.FC<IngredientFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  ingredient,
  ingredientId,
  onSuccess,
  onErrorToast,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('basic');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [form, setForm] = useState<FormState>(DEFAULT_FORM_STATE);
  const [initialForm, setInitialForm] = useState<FormState>(DEFAULT_FORM_STATE);

  // Unit Conversions Local State (Draft conversions during create/edit)
  const [unitConversions, setUnitConversions] = useState<IngredientUnitConversionDto[]>([]);
  const [newConvFromUnit, setNewConvFromUnit] = useState('g');
  const [newConvToUnit, setNewConvToUnit] = useState('kg');
  const [newConvFactor, setNewConvFactor] = useState<number | ''>(0.001);
  const [convError, setConvError] = useState<string | null>(null);

  // Reference Datasets
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);
  const [currentOuId, setCurrentOuId] = useState<string | null>(null);

  // Field Errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const activeIngredientId = ingredientId || ingredient?.id || null;

  // Unsaved changes check
  const isDirty = useCallback((): boolean => {
    return (
      form.name !== initialForm.name ||
      form.code !== initialForm.code ||
      form.description !== initialForm.description ||
      form.baseUnitCode !== initialForm.baseUnitCode ||
      form.unitCost !== initialForm.unitCost ||
      form.currency !== initialForm.currency ||
      form.reorderPoint !== initialForm.reorderPoint ||
      form.targetStockLevel !== initialForm.targetStockLevel ||
      form.leadTimeDays !== initialForm.leadTimeDays ||
      form.wastePercentage !== initialForm.wastePercentage ||
      form.preferredSupplierId !== initialForm.preferredSupplierId ||
      JSON.stringify(form.allergens) !== JSON.stringify(initialForm.allergens) ||
      form.calories !== initialForm.calories ||
      form.protein !== initialForm.protein ||
      form.carbohydrates !== initialForm.carbohydrates ||
      form.fat !== initialForm.fat ||
      JSON.stringify(form.selectedOuIds) !== JSON.stringify(initialForm.selectedOuIds)
    );
  }, [form, initialForm]);

  useUnsavedChangesWarning(isOpen && isDirty());

  const handleRequestClose = useCallback(() => {
    if (submitting) return;
    if (isDirty()) {
      const confirmed = window.confirm(
        'Kaydedilmemiş değişiklikleriniz var. Formu kapatmak istediğinize emin misiniz?'
      );
      if (!confirmed) return;
    }
    onClose();
  }, [isDirty, submitting, onClose]);

  // Load Initial Data
  const loadInitialData = useCallback(async () => {
    setLoadingInitial(true);
    setFieldErrors({});
    setGeneralError(null);
    setActiveTab('basic');
    setConvError(null);

    try {
      const [suppRes, ouCtx] = await Promise.all([
        supplierService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] })),
        organizationUnitService.getContext(true).catch(() => ({
          accessibleOrganizationUnits: [],
          currentOrganizationUnitId: null,
        })),
      ]);

      const activeSupps = suppRes.items || [];
      setSuppliers(activeSupps);

      const ous = ouCtx.accessibleOrganizationUnits || [];
      setOrgUnits(ous);
      setCurrentOuId(ouCtx.currentOrganizationUnitId || null);

      if (mode === 'edit' && activeIngredientId) {
        let freshIngredient = ingredient;
        try {
          const fetched = await ingredientService.get(activeIngredientId);
          if (fetched) freshIngredient = fetched;
        } catch {
          // fallback to props
        }

        if (freshIngredient) {
          const editState: FormState = {
            name: freshIngredient.name || '',
            code: freshIngredient.code || '',
            description: freshIngredient.description || '',
            baseUnitCode: freshIngredient.baseUnitCode || 'kg',
            unitCost: freshIngredient.unitCost ?? 0,
            currency: freshIngredient.currency || 'TRY',
            reorderPoint: freshIngredient.reorderPoint ?? 0,
            targetStockLevel: freshIngredient.targetStockLevel ?? '',
            leadTimeDays: freshIngredient.leadTimeDays ?? '',
            wastePercentage: freshIngredient.wastePercentage ?? 0,
            preferredSupplierId: freshIngredient.preferredSupplierId || '',
            allergens: freshIngredient.allergens || [],
            calories: freshIngredient.calories ?? '',
            protein: freshIngredient.protein ?? '',
            carbohydrates: freshIngredient.carbohydrates ?? '',
            fat: freshIngredient.fat ?? '',
            selectedOuIds: freshIngredient.organizationUnitIds || (ouCtx.currentOrganizationUnitId ? [ouCtx.currentOrganizationUnitId] : []),
          };

          setForm(editState);
          setInitialForm(editState);
          setUnitConversions(freshIngredient.unitConversions || []);
          setNewConvToUnit(freshIngredient.baseUnitCode || 'kg');
        }
      } else {
        // Create Mode
        const defaultOuIds = ouCtx.currentOrganizationUnitId
          ? [ouCtx.currentOrganizationUnitId]
          : ous.map((o) => o.id);

        const freshState: FormState = {
          ...DEFAULT_FORM_STATE,
          code: `ING-${Math.floor(1000 + Math.random() * 9000)}`,
          selectedOuIds: defaultOuIds,
        };

        setForm(freshState);
        setInitialForm(freshState);
        setUnitConversions([]);
        setNewConvToUnit('kg');
      }
    } catch (err) {
      console.error('Failed to load ingredient form data:', err);
    } finally {
      setLoadingInitial(false);
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [mode, activeIngredientId, ingredient]);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, loadInitialData]);

  const handleFieldChange = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'baseUnitCode') {
        setNewConvToUnit(value as string);
      }
      return next;
    });

    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (generalError) {
      setGeneralError(null);
    }
  };

  const toggleAllergen = (allergen: string) => {
    setForm((prev) => {
      const exists = prev.allergens.includes(allergen);
      const nextAllergens = exists
        ? prev.allergens.filter((a) => a !== allergen)
        : [...prev.allergens, allergen];
      return { ...prev, allergens: nextAllergens };
    });
  };

  // Branch Selection Helpers
  const handleSelectAllBranches = () => {
    setForm((prev) => ({ ...prev, selectedOuIds: orgUnits.map((o) => o.id) }));
  };

  const handleClearAllBranches = () => {
    setForm((prev) => ({ ...prev, selectedOuIds: [] }));
  };

  const handleToggleBranch = (ouId: string) => {
    setForm((prev) => {
      const current = prev.selectedOuIds;
      const next = current.includes(ouId)
        ? current.filter((id) => id !== ouId)
        : [...current, ouId];
      return { ...prev, selectedOuIds: next };
    });
  };

  // Conversion add/remove handlers
  const handleAddLocalConversion = () => {
    setConvError(null);
    const parsed = ingredientUnitConversionSchema.safeParse({
      fromUnitCode: newConvFromUnit.trim(),
      toUnitCode: newConvToUnit.trim() || form.baseUnitCode,
      conversionFactor: typeof newConvFactor === 'number' ? newConvFactor : parseFloat(newConvFactor as string) || 0,
      isForPurchase: true,
      isForRecipe: true,
    });

    if (!parsed.success) {
      setConvError(parsed.error.issues[0]?.message || 'Geçersiz dönüşüm bilgisi.');
      return;
    }

    if (newConvFromUnit.trim().toLowerCase() === (newConvToUnit.trim() || form.baseUnitCode).toLowerCase()) {
      setConvError('Kaynak birim ile hedef birim aynı olamaz.');
      return;
    }

    const newConv: IngredientUnitConversionDto = {
      id: `draft-${Date.now()}`,
      unitCode: newConvFromUnit.trim(),
      fromUnitCode: newConvFromUnit.trim(),
      toUnitCode: newConvToUnit.trim() || form.baseUnitCode,
      conversionFactor: parsed.data.conversionFactor,
      isActive: true,
      isForPurchase: true,
      isForRecipe: true,
    };

    setUnitConversions((prev) => [...prev, newConv]);
    setNewConvFromUnit('');
    setNewConvFactor('');
  };

  const handleRemoveLocalConversion = (idx: number) => {
    setUnitConversions((prev) => prev.filter((_, i) => i !== idx));
  };

  // Validate form client-side
  const validateForm = (): boolean => {
    const rawCost = typeof form.unitCost === 'number' ? form.unitCost : parseFloat(form.unitCost as string);
    const rawReorder = typeof form.reorderPoint === 'number' ? form.reorderPoint : parseFloat(form.reorderPoint as string);
    const rawTarget = form.targetStockLevel !== '' ? Number(form.targetStockLevel) : null;
    const rawLeadTime = form.leadTimeDays !== '' ? Number(form.leadTimeDays) : null;
    const rawWaste = form.wastePercentage !== '' ? Number(form.wastePercentage) : 0;
    const rawCalories = form.calories !== '' ? Number(form.calories) : null;
    const rawProtein = form.protein !== '' ? Number(form.protein) : null;
    const rawCarbs = form.carbohydrates !== '' ? Number(form.carbohydrates) : null;
    const rawFat = form.fat !== '' ? Number(form.fat) : null;

    let finalOuIds = [...form.selectedOuIds];
    if (mode === 'create' && finalOuIds.length === 0 && currentOuId) {
      finalOuIds = [currentOuId];
    }

    const payloadToValidate = {
      name: form.name.trim(),
      code: form.code.trim(),
      baseUnitCode: form.baseUnitCode.trim(),
      unitCost: isNaN(rawCost) ? 0 : rawCost,
      currency: form.currency || 'TRY',
      reorderPoint: isNaN(rawReorder) ? 0 : rawReorder,
      targetStockLevel: rawTarget,
      leadTimeDays: rawLeadTime,
      wastePercentage: isNaN(rawWaste) ? 0 : rawWaste,
      description: form.description.trim() || null,
      preferredSupplierId: form.preferredSupplierId || null,
      allergens: form.allergens,
      calories: rawCalories,
      protein: rawProtein,
      carbohydrates: rawCarbs,
      fat: rawFat,
      organizationUnitIds: finalOuIds,
    };

    const parsed = ingredientSchema.safeParse(payloadToValidate);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0] as string;
        if (path && !errs[path]) {
          errs[path] = issue.message;
        }
      });
      setFieldErrors(errs);

      // Auto-switch to tab containing first error
      if (errs.name || errs.code || errs.description) {
        setActiveTab('basic');
      } else if (errs.unitCost || errs.wastePercentage) {
        setActiveTab('stock');
      } else if (errs.reorderPoint || errs.targetStockLevel || errs.leadTimeDays) {
        setActiveTab('order');
      } else if (errs.baseUnitCode) {
        setActiveTab('units');
      } else if (errs.calories || errs.protein || errs.carbohydrates || errs.fat) {
        setActiveTab('nutrition');
      }
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;

    setGeneralError(null);
    if (!validateForm()) return;

    setSubmitting(true);

    const rawCost = typeof form.unitCost === 'number' ? form.unitCost : parseFloat(form.unitCost as string) || 0;
    const rawReorder = typeof form.reorderPoint === 'number' ? form.reorderPoint : parseFloat(form.reorderPoint as string) || 0;
    const rawTarget = form.targetStockLevel !== '' ? Number(form.targetStockLevel) : undefined;
    const rawLeadTime = form.leadTimeDays !== '' ? Number(form.leadTimeDays) : undefined;
    const rawWaste = form.wastePercentage !== '' ? Number(form.wastePercentage) : undefined;
    const rawCalories = form.calories !== '' ? Number(form.calories) : undefined;
    const rawProtein = form.protein !== '' ? Number(form.protein) : undefined;
    const rawCarbs = form.carbohydrates !== '' ? Number(form.carbohydrates) : undefined;
    const rawFat = form.fat !== '' ? Number(form.fat) : undefined;

    let finalOuIds = [...form.selectedOuIds];
    if (mode === 'create' && finalOuIds.length === 0 && currentOuId) {
      finalOuIds = [currentOuId];
    }

    try {
      let resultIngredient: IngredientDto;

      if (mode === 'edit' && activeIngredientId) {
        const updatePayload: UpdateIngredientDto = {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          unitCost: rawCost,
          currency: form.currency || 'TRY',
          reorderPoint: rawReorder,
          targetStockLevel: rawTarget,
          preferredSupplierId: form.preferredSupplierId || undefined,
          leadTimeDays: rawLeadTime,
          wastePercentage: rawWaste,
          allergens: form.allergens,
          calories: rawCalories,
          protein: rawProtein,
          carbohydrates: rawCarbs,
          fat: rawFat,
          organizationUnitIds: finalOuIds,
        };

        resultIngredient = await ingredientService.updateIngredient(activeIngredientId, updatePayload);
      } else {
        const createPayload: CreateIngredientDto = {
          name: form.name.trim(),
          code: form.code.trim(),
          description: form.description.trim() || undefined,
          baseUnitCode: form.baseUnitCode.trim(),
          unitCost: rawCost,
          currency: form.currency || 'TRY',
          reorderPoint: rawReorder,
          targetStockLevel: rawTarget,
          preferredSupplierId: form.preferredSupplierId || undefined,
          leadTimeDays: rawLeadTime,
          wastePercentage: rawWaste,
          allergens: form.allergens,
          calories: rawCalories,
          protein: rawProtein,
          carbohydrates: rawCarbs,
          fat: rawFat,
          organizationUnitIds: finalOuIds,
        };

        resultIngredient = await ingredientService.create(createPayload);
      }

      // Sync unit conversions if new ones were added in create/edit
      if (resultIngredient?.id && unitConversions.length > 0) {
        for (const conv of unitConversions) {
          if (conv.id?.startsWith('draft-')) {
            try {
              await ingredientService.addUnitConversion(resultIngredient.id, {
                fromUnitCode: conv.fromUnitCode || conv.unitCode,
                toUnitCode: conv.toUnitCode || form.baseUnitCode,
                conversionFactor: conv.conversionFactor,
                isForPurchase: conv.isForPurchase ?? true,
                isForRecipe: conv.isForRecipe ?? true,
              });
            } catch (convErr) {
              console.warn('Unit conversion sync warning:', convErr);
            }
          }
        }
      }

      onSuccess(resultIngredient, mode);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err);
      const errCode = err?.code || err?.response?.data?.error?.code;
      const status = err?.status || err?.response?.status;
      const valErrors = err?.validationErrors || err?.response?.data?.error?.validationErrors;

      if (
        errCode === 'DuplicateIngredientCode' ||
        errCode === 'App:Ingredient:DuplicateCode' ||
        (typeof errCode === 'string' && errCode.includes('DuplicateCode'))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          code: 'Bu hammadde kodu zaten başka bir kayıt tarafından kullanılıyor. Lütfen benzersiz bir kod girin.',
        }));
        setActiveTab('basic');
      } else if (Array.isArray(valErrors) && valErrors.length > 0) {
        const newFieldErrors: Record<string, string> = {};
        valErrors.forEach((ve: any) => {
          if (ve.members && ve.members.length > 0) {
            const fieldName = ve.members[0].toLowerCase();
            newFieldErrors[fieldName] = ve.message;
          }
        });
        setFieldErrors((prev) => ({ ...prev, ...newFieldErrors }));
      } else if (status === 400 || status === 422) {
        setGeneralError(parsed.message || 'Lütfen form alanlarını kontrol edip tekrar deneyin.');
      } else {
        setGeneralError(parsed.message || 'İşlem sırasında bir hata oluştu.');
        if (onErrorToast) onErrorToast(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isCreate = mode === 'create';
  const selectedSupplier = suppliers.find((s) => s.id === form.preferredSupplierId);

  // Tabs
  const tabs = [
    {
      id: 'basic' as TabType,
      label: 'Genel Bilgiler',
      icon: Package,
      hasError: !!(fieldErrors.name || fieldErrors.code || fieldErrors.description),
    },
    {
      id: 'stock' as TabType,
      label: 'Stok & Maliyet',
      icon: DollarSign,
      hasError: !!(fieldErrors.unitCost || fieldErrors.wastePercentage),
    },
    {
      id: 'order' as TabType,
      label: 'Sipariş Ayarları',
      icon: Truck,
      hasError: !!(fieldErrors.reorderPoint || fieldErrors.targetStockLevel || fieldErrors.leadTimeDays),
    },
    {
      id: 'units' as TabType,
      label: 'Birimler & Dönüşüm',
      icon: Scale,
      hasError: !!fieldErrors.baseUnitCode,
      badge: unitConversions.length > 0 ? unitConversions.length : undefined,
    },
    {
      id: 'nutrition' as TabType,
      label: 'Alerjen & Besin',
      icon: ShieldAlert,
      hasError: !!(fieldErrors.calories || fieldErrors.protein || fieldErrors.carbohydrates || fieldErrors.fat),
      badge: form.allergens.length > 0 ? form.allergens.length : undefined,
    },
    {
      id: 'branches' as TabType,
      label: 'Şube Kapsamı',
      icon: Building2,
      badge: form.selectedOuIds.length,
    },
  ];

  const drawerFooter = (
    <div className="space-y-3">
      {/* Real-time Summary Card */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/90 shadow-xs flex items-center justify-between gap-4 flex-wrap text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
            <Package className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 truncate">
                {form.name || 'İsimsiz Malzeme'}
              </span>
              {form.code && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-semibold">
                  {form.code}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500 truncate block mt-0.5">
              {form.unitCost !== '' ? `₺${Number(form.unitCost).toFixed(2)}` : 'Maliyet Girilmedi'} /{' '}
              {form.baseUnitCode || 'kg'} • Kritik Limit:{' '}
              {form.reorderPoint !== '' ? `${form.reorderPoint} ${form.baseUnitCode}` : '0'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {form.allergens.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              {form.allergens.length} Alerjen
            </span>
          )}
          {unitConversions.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
              {unitConversions.length} Dönüşüm
            </span>
          )}
          <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {form.selectedOuIds.length} Şube Kapsamı
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={handleRequestClose}
          disabled={submitting}
          className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={submitting || loadingInitial}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Kaydediliyor...</span>
            </>
          ) : (
            <span>{isCreate ? 'Hammaddeyi Kaydet' : 'Değişiklikleri Kaydet'}</span>
          )}
        </button>
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={isCreate ? 'Yeni Malzeme / Hammadde Ekle' : 'Malzeme Detaylarını Düzenle'}
      subtitle={
        isCreate
          ? 'Envanter ve reçetelerde kullanılacak hammadde kartını tanımlayın.'
          : 'Maliyet, tedarik parametreleri ve birim dönüşümlerini güncelleyin.'
      }
      icon={isCreate ? Plus : Edit}
      placement="right"
      widthClass="max-w-2xl"
      footer={drawerFooter}
    >
      {loadingInitial ? (
        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-9 h-9 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Malzeme bilgileri yükleniyor...</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{generalError}</span>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'border-emerald-600 text-emerald-600 bg-emerald-50/50 rounded-t-lg'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.hasError && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                  {tab.badge !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                        tab.badge > 0
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Genel Bilgiler */}
          {activeTab === 'basic' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="ingredient-name" className="block text-xs font-semibold text-slate-700">
                    Malzeme Adı <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.name.length > 200 ? 'text-rose-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {form.name.length} / 200
                  </span>
                </div>
                <input
                  id="ingredient-name"
                  ref={nameInputRef}
                  type="text"
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  disabled={submitting}
                  placeholder="Örn: Un (Baklavalık Tip 1)"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none ${
                    fieldErrors.name
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="ingredient-code" className="block text-xs font-semibold text-slate-700">
                    Stok / Hammadde Kodu <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.code.length > 50 ? 'text-rose-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {form.code.length} / 50
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    id="ingredient-code"
                    type="text"
                    maxLength={50}
                    value={form.code}
                    onChange={(e) => handleFieldChange('code', e.target.value.toUpperCase())}
                    disabled={submitting || (mode === 'edit' && Boolean(ingredient?.code))}
                    placeholder="ING-1001"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
                      fieldErrors.code
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                  {isCreate && (
                    <button
                      type="button"
                      onClick={() =>
                        handleFieldChange('code', `ING-${Math.floor(1000 + Math.random() * 9000)}`)
                      }
                      className="px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 shrink-0 cursor-pointer"
                    >
                      Kod Üret
                    </button>
                  )}
                </div>
                {fieldErrors.code && (
                  <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {fieldErrors.code}
                  </p>
                )}
                <p className="text-[11px] text-slate-400 mt-1">
                  Stok kodu tenant genelinde benzersiz olmalıdır.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="ingredient-desc" className="block text-xs font-semibold text-slate-700">
                    Açıklama & Notlar
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.description.length > 1000 ? 'text-rose-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {form.description.length} / 1000
                  </span>
                </div>
                <textarea
                  id="ingredient-desc"
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) => handleFieldChange('description', e.target.value)}
                  disabled={submitting}
                  placeholder="Hammadde özellikleri, depolama koşulları veya kullanım notları..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 resize-none"
                />
              </div>
            </div>
          )}

          {/* Tab 2: Stok & Maliyet */}
          {activeTab === 'stock' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ingredient-unit-cost" className="block text-xs font-semibold text-slate-700 mb-1">
                    Birim Maliyet <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="ingredient-unit-cost"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.unitCost}
                      onChange={(e) =>
                        handleFieldChange(
                          'unitCost',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      disabled={submitting}
                      placeholder="0.00"
                      className={`w-full pl-3.5 pr-12 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none ${
                        fieldErrors.unitCost
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">
                      {form.currency || 'TL'} / {form.baseUnitCode}
                    </span>
                  </div>
                  {fieldErrors.unitCost && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {fieldErrors.unitCost}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">Birim maliyet negatif olamaz.</p>
                </div>

                <div>
                  <label htmlFor="ingredient-currency" className="block text-xs font-semibold text-slate-700 mb-1">
                    Para Birimi
                  </label>
                  <select
                    id="ingredient-currency"
                    value={form.currency}
                    onChange={(e) => handleFieldChange('currency', e.target.value)}
                    disabled={submitting}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="TRY">Türk Lirası (₺ TRY)</option>
                    <option value="USD">Amerikan Doları ($ USD)</option>
                    <option value="EUR">Euro (€ EUR)</option>
                    <option value="GBP">İngiliz Sterlini (£ GBP)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ingredient-waste" className="block text-xs font-semibold text-slate-700 mb-1">
                    Fire / Hazırlık Kayıp Oranı (%)
                  </label>
                  <div className="relative">
                    <input
                      id="ingredient-waste"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={form.wastePercentage}
                      onChange={(e) =>
                        handleFieldChange(
                          'wastePercentage',
                          e.target.value === '' ? '' : Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))
                        )
                      }
                      disabled={submitting}
                      placeholder="0"
                      className={`w-full pl-3.5 pr-8 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none ${
                        fieldErrors.wastePercentage
                          ? 'border-rose-400 focus:border-rose-500'
                          : 'border-slate-300 focus:border-emerald-500'
                      }`}
                    />
                    <Percent className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>
                  {fieldErrors.wastePercentage && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {fieldErrors.wastePercentage}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">Reçetelerde fire hesabı için kullanılır (%0 - %100).</p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Sipariş Ayarları */}
          {activeTab === 'order' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ingredient-reorder-point" className="block text-xs font-semibold text-slate-700 mb-1">
                    Yeniden Sipariş Noktası (Kritik Limit) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="ingredient-reorder-point"
                      type="number"
                      step="0.001"
                      min="0"
                      value={form.reorderPoint}
                      onChange={(e) =>
                        handleFieldChange(
                          'reorderPoint',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      disabled={submitting}
                      placeholder="0.00"
                      className={`w-full pl-3.5 pr-12 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none ${
                        fieldErrors.reorderPoint
                          ? 'border-rose-400 focus:border-rose-500'
                          : 'border-slate-300 focus:border-emerald-500'
                      }`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                      {form.baseUnitCode}
                    </span>
                  </div>
                  {fieldErrors.reorderPoint && (
                    <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {fieldErrors.reorderPoint}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">Stok bu seviyenin altına indiğinde uyarı üretilir.</p>
                </div>

                <div>
                  <label htmlFor="ingredient-target-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                    Hedef Stok Seviyesi
                  </label>
                  <div className="relative">
                    <input
                      id="ingredient-target-stock"
                      type="number"
                      step="0.001"
                      min="0"
                      value={form.targetStockLevel}
                      onChange={(e) =>
                        handleFieldChange(
                          'targetStockLevel',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      disabled={submitting}
                      placeholder="Örn: 50"
                      className="w-full pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                      {form.baseUnitCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Otomatik sipariş önerilerinde hedeflenen envanter miktarı.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ingredient-supplier" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tercih Edilen Tedarikçi
                  </label>
                  <select
                    id="ingredient-supplier"
                    value={form.preferredSupplierId}
                    onChange={(e) => handleFieldChange('preferredSupplierId', e.target.value)}
                    disabled={submitting}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="">Tedarikçi Seçilmedi</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.code || 'TED'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ingredient-lead-time" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tedarik / Teslimat Süresi (Gün)
                  </label>
                  <input
                    id="ingredient-lead-time"
                    type="number"
                    min="0"
                    value={form.leadTimeDays}
                    onChange={(e) =>
                      handleFieldChange(
                        'leadTimeDays',
                        e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10) || 0)
                      )
                    }
                    disabled={submitting}
                    placeholder="Örn: 2"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Sipariş verildikten sonra şubeye ulaşma gün sayısı.</p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Birimler & Dönüşümler */}
          {activeTab === 'units' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div>
                <label htmlFor="ingredient-base-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                  Temel / Ana Stok Birimi <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    id="ingredient-base-unit"
                    value={form.baseUnitCode}
                    onChange={(e) => handleFieldChange('baseUnitCode', e.target.value)}
                    disabled={submitting || (mode === 'edit' && Boolean(ingredient?.baseUnitCode))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer disabled:bg-slate-100"
                  >
                    {STANDARD_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={10}
                    value={form.baseUnitCode}
                    onChange={(e) => handleFieldChange('baseUnitCode', e.target.value)}
                    disabled={submitting || (mode === 'edit' && Boolean(ingredient?.baseUnitCode))}
                    placeholder="Özel Birim (≤10 karakter)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 disabled:bg-slate-100"
                  />
                </div>
                {fieldErrors.baseUnitCode && (
                  <p className="mt-1 text-xs text-rose-600 flex items-center gap-1 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {fieldErrors.baseUnitCode}
                  </p>
                )}
                <p className="text-[11px] text-slate-400 mt-1">
                  Envanter ve maliyet hesapları bu ana birim üzerinden yürütülür.
                </p>
              </div>

              {/* Birim Dönüşüm Çarpanları */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                    <Scale className="w-4 h-4 text-emerald-600" />
                    <span>Malzemeye Özel Birim Dönüşüm Oranları</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Örn: 1 g = 0.001 {form.baseUnitCode}
                  </span>
                </div>

                {convError && (
                  <div className="p-2 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{convError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Kaynak Birim
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={newConvFromUnit}
                      onChange={(e) => setNewConvFromUnit(e.target.value)}
                      placeholder="Örn: g"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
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
                      value={newConvFactor}
                      onChange={(e) =>
                        setNewConvFactor(e.target.value === '' ? '' : parseFloat(e.target.value) || 0)
                      }
                      placeholder="0.001"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Hedef Ana Birim
                    </label>
                    <input
                      type="text"
                      value={form.baseUnitCode}
                      disabled
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-100 text-slate-600 font-semibold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddLocalConversion}
                    className="w-full px-3 py-2 rounded-lg bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Dönüşüm Ekle</span>
                  </button>
                </div>

                {unitConversions.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl overflow-hidden mt-3 bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-500 font-semibold">
                          <th className="p-2.5">Dönüşüm Tanımı</th>
                          <th className="p-2.5">Çarpan</th>
                          <th className="p-2.5 text-right">İşlem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {unitConversions.map((c, idx) => (
                          <tr key={c.id || idx}>
                            <td className="p-2.5 font-medium text-slate-800">
                              1 {c.fromUnitCode || c.unitCode} = {c.conversionFactor}{' '}
                              {c.toUnitCode || form.baseUnitCode}
                            </td>
                            <td className="p-2.5 font-mono text-slate-600">{c.conversionFactor}</td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveLocalConversion(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                title="Sil"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic text-center py-2">
                    Henüz özel birim dönüşümü eklenmedi.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Tab 5: Alerjen & Besin */}
          {activeTab === 'nutrition' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              {/* Alerjen Seçimi */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  İçerdiği Alerjenler ({form.allergens.length} Seçili)
                </label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_ALLERGENS.map((allergen) => {
                    const isSelected = form.allergens.includes(allergen);
                    return (
                      <button
                        key={allergen}
                        type="button"
                        onClick={() => toggleAllergen(allergen)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/15 text-amber-900 border-amber-400 font-semibold shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-amber-700" />}
                        <span>{allergen}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Besin Değerleri (100g veya 1 porsiyon) */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  Besin Değerleri (100g / 100ml için)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Kalori (kcal)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.calories}
                      onChange={(e) =>
                        handleFieldChange(
                          'calories',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Protein (g)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.protein}
                      onChange={(e) =>
                        handleFieldChange(
                          'protein',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Karbonhidrat (g)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.carbohydrates}
                      onChange={(e) =>
                        handleFieldChange(
                          'carbohydrates',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Yağ (g)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.fat}
                      onChange={(e) =>
                        handleFieldChange(
                          'fat',
                          e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      placeholder="0"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 6: Şube Kapsamı */}
          {activeTab === 'branches' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">Şube Stok Kaydı Açma Kapsamı</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Bu malzemenin stok takibinin yapılacağı şubeleri seçin.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllBranches}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                  >
                    Tümünü Seç
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={handleClearAllBranches}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-700 hover:underline cursor-pointer"
                  >
                    Temizle
                  </button>
                </div>
              </div>

              {form.selectedOuIds.length === 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-semibold">Şube seçilmediğinde:</span> Stok kaydı yalnız şu anda aktif olduğunuz şubede açılır.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                {orgUnits.map((ou) => {
                  const isChecked = form.selectedOuIds.includes(ou.id);
                  const isCurrent = ou.id === currentOuId;
                  return (
                    <label
                      key={ou.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleBranch(ou.id)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate">{ou.displayName}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                              Mevcut Şube
                            </span>
                          )}
                        </div>
                        {ou.code && (
                          <span className="text-[10px] font-mono text-slate-400 block">
                            {ou.code}
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};

export default IngredientFormDrawer;
