import React, { useState, useEffect } from 'react';
import {
  Package,
  Save,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Building2,
  DollarSign,
  Info,
  Scale,
  Calendar,
  Layers,
  Sparkles,
  Loader2,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import FormField from '../../components/common/FormField';
import PageHeader from '../../components/common/PageHeader';
import Toast from '../../components/common/Toast';
import {
  ingredientService,
  supplierService,
  type IngredientDto,
  type SupplierDto,
  type CreateIngredientDto,
  type UpdateIngredientDto,
} from '../../api/services';
import { UNITS } from '../../constants/units';
import { parseApiError } from '../../utils/apiErrorHandler';
import { ingredientSchema } from '../../schemas/inventory';

const ALLERGEN_OPTIONS = [
  'Gluten',
  'Süt ve Süt Ürünleri (Laktoz)',
  'Yumurta',
  'Fıstık / Yer Fıstığı',
  'Ağaç Fıstıkları (Ceviz, Fındık, Badem vb.)',
  'Soya',
  'Balık',
  'Kabuklular (Karides, Yengeç vb.)',
  'Kereviz',
  'Hardal',
  'Susam',
  'Kükürt Dioksit / Sülfitler',
  'Acı Bakla',
  'Yumuşakçalar (Ahtapot, Kalamar vb.)',
];

export const IngredientFormView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { id?: string };
  const ingredientId = params?.id;
  const isEditMode = Boolean(ingredientId);

  const { isBranchSelected, currentOu, accessibleOus } = useRestaurant();

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [baseUnitCode, setBaseUnitCode] = useState('kg');
  const [unitCost, setUnitCost] = useState<number | ''>('');
  const [currency, setCurrency] = useState('TRY');
  const [reorderPoint, setReorderPoint] = useState<number | ''>('');
  const [targetStockLevel, setTargetStockLevel] = useState<number | ''>('');
  const [preferredSupplierId, setPreferredSupplierId] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState<number | ''>('');
  const [wastePercentage, setWastePercentage] = useState<number | ''>('');
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [calories, setCalories] = useState<number | ''>('');
  const [protein, setProtein] = useState<number | ''>('');
  const [carbohydrates, setCarbohydrates] = useState<number | ''>('');
  const [fat, setFat] = useState<number | ''>('');
  const [selectedOuIds, setSelectedOuIds] = useState<string[]>([]);

  // Aux state
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, [ingredientId]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const suppRes = await supplierService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] }));
      setSuppliers(suppRes.items || []);

      if (ingredientId) {
        const data = await ingredientService.get(ingredientId);
        setName(data.name || '');
        setCode(data.code || '');
        setDescription(data.description || '');
        setBaseUnitCode(data.baseUnitCode || 'kg');
        setUnitCost(data.unitCost ?? '');
        setCurrency(data.currency || 'TRY');
        setReorderPoint(data.reorderPoint ?? '');
        setTargetStockLevel(data.targetStockLevel ?? '');
        setPreferredSupplierId(data.preferredSupplierId || '');
        setLeadTimeDays(data.leadTimeDays ?? '');
        setWastePercentage(data.wastePercentage ?? '');
        setSelectedAllergens(data.allergenNames || data.allergens || []);
        setCalories(data.caloriesPerBaseUnit ?? data.calories ?? '');
        setProtein(data.proteinPerBaseUnit ?? data.protein ?? '');
        setCarbohydrates(data.carbsPerBaseUnit ?? data.carbohydrates ?? '');
        setFat(data.fatPerBaseUnit ?? data.fat ?? '');
        setSelectedOuIds(data.organizationUnitIds || (currentOu ? [currentOu.id] : []));
      } else {
        // Create mode default branch
        if (currentOu && !selectedOuIds.includes(currentOu.id)) {
          setSelectedOuIds([currentOu.id]);
        }
      }
    } catch (err: any) {
      const parsed = parseApiError(err, 'Hammadde bilgileri yüklenemedi.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAllergen = (allergen: string) => {
    setSelectedAllergens((prev) =>
      prev.includes(allergen) ? prev.filter((a) => a !== allergen) : [...prev, allergen]
    );
  };

  const handleToggleOu = (ouId: string) => {
    setSelectedOuIds((prev) =>
      prev.includes(ouId) ? prev.filter((id) => id !== ouId) : [...prev, ouId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Client-side schema validation
    const parsedCost = unitCost === '' ? 0 : Number(unitCost);
    const parsedReorder = reorderPoint === '' ? 0 : Number(reorderPoint);
    const parsedTarget = targetStockLevel === '' ? undefined : Number(targetStockLevel);
    const parsedLead = leadTimeDays === '' ? undefined : Number(leadTimeDays);
    const parsedWaste = wastePercentage === '' ? undefined : Number(wastePercentage);
    const parsedCalories = calories === '' ? undefined : Number(calories);
    const parsedProtein = protein === '' ? undefined : Number(protein);
    const parsedCarbs = carbohydrates === '' ? undefined : Number(carbohydrates);
    const parsedFat = fat === '' ? undefined : Number(fat);

    const validationResult = ingredientSchema.safeParse({
      name: name.trim(),
      code: code.trim() || undefined,
      description: description.trim() || undefined,
      baseUnitCode,
      unitCost: parsedCost,
      currency,
      reorderPoint: parsedReorder,
      targetStockLevel: parsedTarget,
      preferredSupplierId: preferredSupplierId || undefined,
      leadTimeDays: parsedLead,
      wastePercentage: parsedWaste,
      allergenNames: selectedAllergens,
      caloriesPerBaseUnit: parsedCalories,
      proteinPerBaseUnit: parsedProtein,
      carbsPerBaseUnit: parsedCarbs,
      fatPerBaseUnit: parsedFat,
      allergens: selectedAllergens,
      calories: parsedCalories,
      protein: parsedProtein,
      carbohydrates: parsedCarbs,
      fat: parsedFat,
      organizationUnitIds: selectedOuIds.length > 0 ? selectedOuIds : undefined,
    });

    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      validationResult.error.issues.forEach((issue) => {
        const path = issue.path[0] as string;
        errors[path] = issue.message;
      });
      setFieldErrors(errors);
      setError('Lütfen formdaki zorunlu alanları ve doğrulama hatalarını kontrol ediniz.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditMode && ingredientId) {
        // IMPORTANT: In UpdateIngredientDto, DO NOT send unitConversions (conversions are managed separately via dedicated sub-endpoints)
        const updatePayload: UpdateIngredientDto = {
          name: name.trim(),
          description: description.trim() || undefined,
          unitCost: parsedCost,
          currency,
          reorderPoint: parsedReorder,
          targetStockLevel: parsedTarget,
          preferredSupplierId: preferredSupplierId || undefined,
          leadTimeDays: parsedLead,
          wastePercentage: parsedWaste,
          allergenNames: selectedAllergens,
          caloriesPerBaseUnit: parsedCalories,
          proteinPerBaseUnit: parsedProtein,
          carbsPerBaseUnit: parsedCarbs,
          fatPerBaseUnit: parsedFat,
          organizationUnitIds: selectedOuIds,
        };

        await ingredientService.update(ingredientId, updatePayload);
        setToast({ message: `"${name}" başarıyla güncellendi.`, type: 'success' });
      } else {
        const createPayload: CreateIngredientDto = {
          name: name.trim(),
          code: code.trim() || undefined,
          description: description.trim() || undefined,
          baseUnitCode,
          unitCost: parsedCost,
          currency,
          reorderPoint: parsedReorder,
          targetStockLevel: parsedTarget,
          preferredSupplierId: preferredSupplierId || undefined,
          leadTimeDays: parsedLead,
          wastePercentage: parsedWaste,
          allergenNames: selectedAllergens,
          caloriesPerBaseUnit: parsedCalories,
          proteinPerBaseUnit: parsedProtein,
          carbsPerBaseUnit: parsedCarbs,
          fatPerBaseUnit: parsedFat,
          organizationUnitIds: selectedOuIds.length > 0 ? selectedOuIds : (currentOu ? [currentOu.id] : undefined),
        };

        await ingredientService.create(createPayload);
        setToast({ message: `"${name}" hammadde kaydı oluşturuldu.`, type: 'success' });
      }

      setTimeout(() => {
        navigate({ to: '/ingredients' });
      }, 600);
    } catch (err: any) {
      const parsed = parseApiError(err, isEditMode ? 'Hammadde güncellenemedi.' : 'Hammadde oluşturulamadı.');
      setError(`${parsed.title}: ${parsed.message}`);
      if (parsed.validationErrors && Object.keys(parsed.validationErrors).length > 0) {
        setFieldErrors(
          parsed.validationErrors.reduce<Record<string, string>>((errors, validationError) => {
            for (const member of validationError.members) errors[member] = validationError.message;
            return errors;
          }, {})
        );
      }
    } finally {
      setSubmitting(false);
    }

  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={() => navigate({ to: '/ingredients' })}
            title="Listeye Dön"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Package className="text-emerald-600" size={22} />
              <span>{isEditMode ? `Hammadde Düzenle: ${name || '...'}` : 'Yeni Hammadde Ekle'}</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditMode
                ? 'Temel bilgileri, maliyet parametrelerini, besin ve şube kapsamını güncelleyin.'
                : 'Envanter ve reçetelerde kullanılmak üzere yeni bir hammadde tanımı oluşturun.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate({ to: '/ingredients' })}
            disabled={submitting}
          >
            Vazgeç
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={submitting || loading}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Kaydediliyor...</span>
              </>
            ) : (
              <>
                <Save size={16} />
                <span>{isEditMode ? 'Değişiklikleri Kaydet' : 'Hammaddeyi Kaydet'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-xs text-slate-500">Hammadde bilgileri yükleniyor...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* General Error Banner */}
          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3 shadow-2xs">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">İşlem Başarısız</span>
                <p className="text-xs text-rose-700 font-normal">{error}</p>
              </div>
            </div>
          )}

          {/* 1. Genel Bilgiler */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <Package size={17} className="text-emerald-600" />
              <span>1. Genel Bilgiler & Kimlik</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <FormField label="Hammadde Adı" htmlFor="name" required error={fieldErrors.name}>
                <input
                  id="name"
                  type="text"
                  placeholder="Örn: Un (Tip 550), Domates Salçası, Zeytinyağı"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FormField>

              <FormField label="Malzeme / Stok Kodu" htmlFor="code" error={fieldErrors.code}>
                <input
                  id="code"
                  type="text"
                  placeholder="Örn: ING-UN-001"
                  disabled={isEditMode}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono transition-all focus:outline-none ${
                    isEditMode
                      ? 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed'
                      : 'bg-white text-slate-900 border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </FormField>

              <FormField label="Ana Ölçü Birimi" htmlFor="baseUnitCode" required error={fieldErrors.baseUnitCode}>
                <select
                  id="baseUnitCode"
                  disabled={isEditMode}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-all focus:outline-none cursor-pointer ${
                    isEditMode
                      ? 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed'
                      : 'bg-white text-slate-900 border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  value={baseUnitCode}
                  onChange={(e) => setBaseUnitCode(e.target.value)}
                >
                  {UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.name} ({u.code})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Açıklama / Notlar" htmlFor="description">
                <textarea
                  id="description"
                  rows={2}
                  placeholder="Kullanım alanı veya saklama koşulları hakkında notlar..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {/* 2. Stok & Maliyet Parametreleri */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <DollarSign size={17} className="text-emerald-600" />
              <span>2. Stok & Maliyet Parametreleri</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <FormField label="Birim Alış Maliyeti" htmlFor="unitCost" required error={fieldErrors.unitCost}>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">₺</span>
                  <input
                    id="unitCost"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </div>
              </FormField>

              <FormField label="Yeniden Sipariş Noktası (Kritik Stok)" htmlFor="reorderPoint" error={fieldErrors.reorderPoint}>
                <input
                  id="reorderPoint"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Örn: 10"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  value={reorderPoint}
                  onChange={(e) => setReorderPoint(e.target.value === '' ? '' : parseFloat(e.target.value))}
                />
              </FormField>

              <FormField label="Hedef Stok Seviyesi" htmlFor="targetStockLevel" error={fieldErrors.targetStockLevel}>
                <input
                  id="targetStockLevel"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Örn: 50"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  value={targetStockLevel}
                  onChange={(e) => setTargetStockLevel(e.target.value === '' ? '' : parseFloat(e.target.value))}
                />
              </FormField>
            </div>
          </div>

          {/* 3. Tedarik & Operasyon */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 size={17} className="text-emerald-600" />
              <span>3. Tedarik & Operasyon Bilgileri</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <FormField label="Tercih Edilen Tedarikçi" htmlFor="preferredSupplierId">
                <select
                  id="preferredSupplierId"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                  value={preferredSupplierId}
                  onChange={(e) => setPreferredSupplierId(e.target.value)}
                >
                  <option value="">Tedarikçi Seçilmedi</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code || 'KODSUZ'})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Tedarik Teslim Süresi (Gün)" htmlFor="leadTimeDays" error={fieldErrors.leadTimeDays}>
                <input
                  id="leadTimeDays"
                  type="number"
                  min="0"
                  placeholder="Örn: 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                />
              </FormField>

              <FormField label="Fire / Zayiat Oranı (%)" htmlFor="wastePercentage" error={fieldErrors.wastePercentage}>
                <div className="relative">
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">%</span>
                  <input
                    id="wastePercentage"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="Örn: 5.0"
                    className="w-full pr-8 pl-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    value={wastePercentage}
                    onChange={(e) => setWastePercentage(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </div>
              </FormField>
            </div>
          </div>

          {/* 4. Alerjen & Besin Değerleri */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <Info size={17} className="text-indigo-600" />
              <span>4. Alerjen & Besin Değerleri</span>
            </h3>

            {/* Alerjen Seçimi */}
            <div>
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2.5">
                İçerdiği Alerjenler ({selectedAllergens.length} Seçili)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                {ALLERGEN_OPTIONS.map((alg) => {
                  const isChecked = selectedAllergens.includes(alg);
                  return (
                    <label
                      key={alg}
                      className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs font-semibold transition-all ${
                        isChecked
                          ? 'bg-amber-100/80 text-amber-950 border border-amber-300 shadow-2xs'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleAllergen(alg)}
                        className="rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                      <span>{alg}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Besin Değerleri (Baz Birim Başına) */}
            <div>
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-2.5">
                Besin Değerleri (Baz Birim Başına: {baseUnitCode})
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <FormField label="Kalori (kcal)" htmlFor="calories">
                  <input
                    id="calories"
                    type="number"
                    min="0"
                    placeholder="0"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </FormField>

                <FormField label="Protein (g)" htmlFor="protein">
                  <input
                    id="protein"
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="0.0"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </FormField>

                <FormField label="Karbonhidrat (g)" htmlFor="carbohydrates">
                  <input
                    id="carbohydrates"
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="0.0"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900"
                    value={carbohydrates}
                    onChange={(e) => setCarbohydrates(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </FormField>

                <FormField label="Yağ (g)" htmlFor="fat">
                  <input
                    id="fat"
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="0.0"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900"
                    value={fat}
                    onChange={(e) => setFat(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  />
                </FormField>
              </div>
            </div>
          </div>

          {/* 5. Şube Kapsamı */}
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 size={17} className="text-emerald-600" />
              <span>5. Şube Kapsamı</span>
            </h3>

            <p className="text-xs text-slate-500 leading-relaxed">
              Bu malzemenin stok takibinin yapılacağı şubeleri seçiniz. Herhangi bir şube seçilmezse malzeme otomatik olarak aktif şubenize tahsis edilir.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {accessibleOus.map((ou) => {
                const isSelected = selectedOuIds.includes(ou.id);
                return (
                  <div
                    key={ou.id}
                    onClick={() => handleToggleOu(ou.id)}
                    className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-50/70 border-emerald-500 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-900">{ou.displayName}</span>
                    </div>

                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Actions */}
          <div className="flex items-center justify-end gap-3 pt-4">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate({ to: '/ingredients' })}
              disabled={submitting}
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Kaydediliyor...' : isEditMode ? 'Değişiklikleri Kaydet' : 'Hammaddeyi Kaydet'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default IngredientFormView;
