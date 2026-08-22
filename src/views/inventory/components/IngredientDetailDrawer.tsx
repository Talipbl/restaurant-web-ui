import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Layers,
  Scale,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Building2,
  Calendar,
  Clock,
  Trash2,
  Plus,
  Edit,
  Power,
  ShieldAlert,
  Info,
  ShoppingCart,
  ChefHat,
  Loader2,
  Check,
  Globe2,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  ingredientService,
  supplierIngredientService,
  type IngredientDto,
  type IngredientUnitConversionDto,
  type SupplierIngredientDto,
} from '../../../api/services';
import { UNITS } from '../../../constants/units';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { ingredientUnitConversionSchema } from '../../../schemas/inventory';
import SupplierPriceComparisonDrawer from '../../supplier/components/SupplierPriceComparisonDrawer';
import SupplierIngredientFormDrawer from '../../supplier/components/SupplierIngredientFormDrawer';
import Toast from '../../../components/common/Toast';

interface IngredientDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: IngredientDto | null;
  ingredientId?: string;
  onEdit?: (ingredient: IngredientDto) => void;
  onToggleStatus?: (ingredient: IngredientDto) => Promise<void>;
  onRefreshList?: () => void;
}

export const IngredientDetailDrawer: React.FC<IngredientDetailDrawerProps> = ({
  isOpen,
  onClose,
  ingredient,
  ingredientId,
  onEdit,
  onToggleStatus,
  onRefreshList,
}) => {
  const { l } = useLocalization();
  const [currentIngredient, setCurrentIngredient] = useState<IngredientDto | null>(ingredient);
  const [loading, setLoading] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Unit Conversions State
  const [conversions, setConversions] = useState<IngredientUnitConversionDto[]>([]);
  const [conversionsLoading, setConversionsLoading] = useState(false);
  const [fromUnitCode, setFromUnitCode] = useState('');
  const [conversionFactor, setConversionFactor] = useState<number | ''>('');
  const [isForPurchase, setIsForPurchase] = useState(true);
  const [isForRecipe, setIsForRecipe] = useState(true);
  const [addingConversion, setAddingConversion] = useState(false);
  const [convError, setConvError] = useState<string | null>(null);

  // Supplier Pricing State
  const [supplierPrices, setSupplierPrices] = useState<SupplierIngredientDto[]>([]);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isPriceFormOpen, setIsPriceFormOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Deletion confirm
  const [deletingConversionUnit, setDeletingConversionUnit] = useState<string | null>(null);
  const [isDeletingConversion, setIsDeletingConversion] = useState(false);

  const activeId = ingredientId || ingredient?.id;

  const fetchDetail = async () => {
    if (!activeId) return;
    setLoading(true);
    try {
      const data = await ingredientService.get(activeId);
      setCurrentIngredient(data);
      if (data.unitConversions) {
        setConversions(data.unitConversions);
      }
    } catch {
      // fallback to props
    } finally {
      setLoading(false);
    }
  };

  const fetchConversions = async () => {
    if (!activeId) return;
    setConversionsLoading(true);
    try {
      const data = await ingredientService.getUnitConversions(activeId);
      setConversions(data || []);
    } catch {
      setConversions([]);
    } finally {
      setConversionsLoading(false);
    }
  };

  const fetchSupplierPrices = async () => {
    if (!activeId) return;
    setPricingLoading(true);
    try {
      const data = await supplierIngredientService.getList({
        ingredientDefinitionId: activeId,
        maxResultCount: 50,
      });
      setSupplierPrices(data.items || []);
    } catch {
      setSupplierPrices([]);
    } finally {
      setPricingLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeId) {
      fetchDetail();
      fetchConversions();
      fetchSupplierPrices();
      setFromUnitCode('');
      setConversionFactor('');
      setIsForPurchase(true);
      setIsForRecipe(true);
      setConvError(null);
    } else {
      setCurrentIngredient(null);
      setConversions([]);
      setSupplierPrices([]);
    }
  }, [isOpen, activeId]);

  // Metric Factor Autocalculation
  const baseUnit = (currentIngredient?.baseUnitCode || '').toLowerCase();

  const isMetricPair = useMemo(() => {
    const from = fromUnitCode.trim().toLowerCase();
    if (!baseUnit || !from) return { isMetric: false, factor: null };

    if (baseUnit === 'kg' && from === 'g') return { isMetric: true, factor: 0.001 };
    if (baseUnit === 'g' && from === 'kg') return { isMetric: true, factor: 1000 };
    if ((baseUnit === 'lt' || baseUnit === 'litre') && from === 'ml') return { isMetric: true, factor: 0.001 };
    if (baseUnit === 'ml' && (from === 'lt' || from === 'litre')) return { isMetric: true, factor: 1000 };

    return { isMetric: false, factor: null };
  }, [baseUnit, fromUnitCode]);

  useEffect(() => {
    if (isMetricPair.isMetric && isMetricPair.factor !== null) {
      setConversionFactor(isMetricPair.factor);
    }
  }, [isMetricPair]);

  if (!isOpen || !currentIngredient) return null;

  const isLowStock =
    Boolean(currentIngredient.isBelowReorderPoint) ||
    currentIngredient.currentStock <= currentIngredient.reorderPoint;
  const stockValue = (currentIngredient.currentStock || 0) * (currentIngredient.unitCost || 0);

  // Available alternative units (excluding baseUnit and already added units)
  const existingUnitCodes = conversions.map((c) => (c.unitCode || c.fromUnitCode || '').toLowerCase());
  const availableUnits = UNITS.filter(
    (u) =>
      u.code.toLowerCase() !== baseUnit &&
      !existingUnitCodes.includes(u.code.toLowerCase())
  );

  const handleAddConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentIngredient) return;
    setConvError(null);

    const fromCode = fromUnitCode.trim();
    if (!fromCode) {
      setConvError('Lütfen alternatif birim seçiniz.');
      return;
    }

    if (fromCode.toLowerCase() === baseUnit) {
      setConvError('Alternatif birim ana birimle aynı olamaz.');
      return;
    }

    if (existingUnitCodes.includes(fromCode.toLowerCase())) {
      setConvError(`"${fromCode}" birimi bu malzeme için zaten tanımlanmış.`);
      return;
    }

    const rawFactor = isMetricPair.isMetric && isMetricPair.factor !== null
      ? isMetricPair.factor
      : typeof conversionFactor === 'number'
        ? conversionFactor
        : parseFloat(conversionFactor as string);

    if (!rawFactor || rawFactor <= 0) {
      setConvError('Dönüşüm çarpanı 0\'dan büyük geçerli bir sayı olmalıdır.');
      return;
    }

    const parsed = ingredientUnitConversionSchema.safeParse({
      fromUnitCode: fromCode,
      toUnitCode: currentIngredient.baseUnitCode,
      conversionFactor: rawFactor,
      isForPurchase,
      isForRecipe,
    });

    if (!parsed.success) {
      setConvError(parsed.error.issues[0]?.message || 'Dönüşüm bilgileri geçersiz.');
      return;
    }

    setAddingConversion(true);
    try {
      await ingredientService.addUnitConversion(currentIngredient.id, {
        fromUnitCode: fromCode,
        toUnitCode: currentIngredient.baseUnitCode as string,
        conversionFactor: rawFactor,
        isForPurchase,
        isForRecipe,
      });

      setFromUnitCode('');
      setConversionFactor('');
      await fetchConversions();
      await fetchDetail();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      const parsedErr = parseApiError(err, 'Birim dönüşümü eklenemedi.');
      setConvError(`${parsedErr.title}: ${parsedErr.message}`);
    } finally {
      setAddingConversion(false);
    }
  };

  const handleConfirmDeleteConversion = async () => {
    if (!currentIngredient || !deletingConversionUnit) return;
    setIsDeletingConversion(true);
    try {
      await ingredientService.deleteUnitConversion(currentIngredient.id, deletingConversionUnit);
      setDeletingConversionUnit(null);
      await fetchConversions();
      await fetchDetail();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      const parsedErr = parseApiError(err, 'Birim dönüşümü silinemedi.');
      setConvError(`${parsedErr.title}: ${parsedErr.message}`);
    } finally {
      setIsDeletingConversion(false);
    }
  };

  const handleToggleActiveClick = async () => {
    if (!currentIngredient || !onToggleStatus) return;
    setTogglingStatus(true);
    try {
      await onToggleStatus(currentIngredient);
      await fetchDetail();
      if (onRefreshList) onRefreshList();
    } finally {
      setTogglingStatus(false);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={currentIngredient.name}
        subtitle={`${currentIngredient.code ? `[${currentIngredient.code}] • ` : ''}${currentIngredient.baseUnitCode} bazlı hammadde kartı`}
        icon={Package}
        widthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-between gap-4 w-full">
            <div className="flex items-center gap-2">
              <StatusBadge
                status={currentIngredient.isActive ? 'active' : 'passive'}
                label={currentIngredient.isActive ? 'Aktif' : 'Pasif'}
              />
              {isLowStock && (
                <span className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                  Kritik Stok Uyarısı
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {onToggleStatus && (
                <button
                  type="button"
                  className={currentIngredient.isActive ? 'btn btn-secondary text-amber-600' : 'btn btn-secondary text-emerald-600'}
                  onClick={handleToggleActiveClick}
                  disabled={togglingStatus}
                >
                  <Power size={14} />
                  <span>{currentIngredient.isActive ? 'Pasife Al' : 'Aktifleştir'}</span>
                </button>
              )}

              {onEdit && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onEdit(currentIngredient);
                  }}
                >
                  <Edit size={14} />
                  <span>{l('EditMaterial', 'Malzemeyi Düzenle')}</span>
                </button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          {/* 1. Temel Stok ve Maliyet Değeri Kartları */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">Mevcut Stok</span>
              <span className={`text-base font-extrabold block mt-0.5 ${isLowStock ? 'text-rose-600' : 'text-slate-900'}`}>
                {currentIngredient.currentStock} {currentIngredient.baseUnitCode}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">Birim Maliyet</span>
              <span className="text-base font-extrabold text-slate-900 block mt-0.5">
                ₺{(currentIngredient.unitCost ?? 0).toFixed(2)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider block">Kritik / Hedef</span>
              <span className="text-xs font-bold text-slate-700 block mt-1">
                {currentIngredient.reorderPoint} / {currentIngredient.targetStockLevel ?? '-'} {currentIngredient.baseUnitCode}
              </span>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-900 text-white">
              <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">{l('TotalStockValue', 'Toplam Stok Değeri')}</span>
              <span className="text-base font-extrabold text-emerald-400 block mt-0.5">
                ₺{stockValue.toFixed(2)}
              </span>
            </div>
          </div>

          {/* 2. Tedarik & Operasyon Parametreleri */}
          <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Building2 size={15} className="text-emerald-600" />
              <span>Tedarik & Operasyon Bilgileri</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block">{l('PreferredSupplier', 'Tercih Edilen Tedarikçi:')}</span>
                <span className="font-bold text-slate-900 block mt-0.5">
                  {currentIngredient.preferredSupplierName || 'Tanımlanmamış'}
                </span>
              </div>

              <div>
                <span className="text-slate-500 block">{l('LeadTime', 'Tedarik Süresi:')}</span>
                <span className="font-bold text-slate-900 block mt-0.5">
                  {currentIngredient.leadTimeDays ? `${currentIngredient.leadTimeDays} gün` : 'Belirtilmemiş'}
                </span>
              </div>

              <div>
                <span className="text-slate-500 block">{l('WastageRatio', 'Fire / Zayiat Oranı:')}</span>
                <span className="font-bold text-slate-900 block mt-0.5">
                  {currentIngredient.wastePercentage ? `%${currentIngredient.wastePercentage}` : '%0'}
                </span>
              </div>
            </div>

            {currentIngredient.description && (
              <div className="pt-2 border-t border-slate-200 text-xs">
                <span className="text-slate-500 block mb-0.5">{l('Description', 'Açıklama:')}</span>
                <p className="text-slate-700 leading-relaxed font-normal">{currentIngredient.description}</p>
              </div>
            )}
          </div>

          {/* 3. Alerjen & Besin Değerleri */}
          <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Info size={15} className="text-indigo-600" />
              <span>Alerjen & Besin Değerleri (Baz Birim Başına: {currentIngredient.baseUnitCode})</span>
            </h4>

            {(currentIngredient.allergenNames || currentIngredient.allergens) && (currentIngredient.allergenNames || currentIngredient.allergens)!.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-slate-500">Alerjenler:</span>
                {(currentIngredient.allergenNames || currentIngredient.allergens)!.map((alg) => (
                  <span
                    key={alg}
                    className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold"
                  >
                    {alg}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">{l('NoRegisteredAllergens', 'Kayıtlı alerjen bulunmuyor.')}</p>
            )}

            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200 text-center">
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Kalori</span>
                <span className="text-xs font-bold text-slate-800">{currentIngredient.caloriesPerBaseUnit ?? currentIngredient.calories ?? '-'} kcal</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Protein</span>
                <span className="text-xs font-bold text-slate-800">{currentIngredient.proteinPerBaseUnit ?? currentIngredient.protein ?? '-'} g</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Karb.</span>
                <span className="text-xs font-bold text-slate-800">{currentIngredient.carbsPerBaseUnit ?? currentIngredient.carbohydrates ?? '-'} g</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <span className="text-[10px] text-slate-400 block">{l('Fat', 'Yağ')}</span>
                <span className="text-xs font-bold text-slate-800">{currentIngredient.fatPerBaseUnit ?? currentIngredient.fat ?? '-'} g</span>
              </div>
            </div>
          </div>

          {/* 4. Tenant-Geneli Birim Dönüşüm Yönetimi */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Scale size={16} className="text-emerald-600" />
                  <span>{l('UnitConversionManagement', 'Birim Dönüşüm Yönetimi')}</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ana birim: <strong>{currentIngredient.baseUnitCode}</strong>
                </p>
              </div>

              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                {conversions.length} Alternatif Birim
              </span>
            </div>

            {/* Tenant-wide Global Warning Alert */}
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
              <Globe2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold block">{l('TenantWideDefinitionWarning', 'Tenant-Geneli Tanım Uyarısı')}</span>
                <p className="text-slate-600 text-[11px]">
                  Birim dönüşümleri malzeme ana tanımına bağlıdır; burada yapacağınız ekleme veya silme işlemleri tüm şubeleri etkiler.
                </p>
              </div>
            </div>

            {/* Error Alert */}
            {convError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{convError}</span>
              </div>
            )}

            {/* Mevcut Dönüşümler Tablosu */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Alternatif Birim</th>
                    <th className="p-2.5">{l('ConversionFormula', 'Dönüşüm Formülü')}</th>
                    <th className="p-2.5 text-center">{l('Purpose', 'Kullanım Amacı')}</th>
                    <th className="p-2.5 text-center w-12">{l('Remove', 'Kaldır')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {conversionsLoading ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin inline mr-1 text-emerald-600" />
                        Dönüşümler yükleniyor...
                      </td>
                    </tr>
                  ) : conversions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-400">
                        Henüz alternatif birim dönüşümü tanımlanmamış.
                      </td>
                    </tr>
                  ) : (
                    conversions.map((conv) => {
                      const uCode = conv.unitCode || conv.fromUnitCode || '';
                      return (
                        <tr key={conv.id || uCode} className="hover:bg-slate-50/70 transition-colors">
                          <td className="p-2.5 font-bold text-slate-900">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-xs">
                              {uCode}
                            </span>
                          </td>
                          <td className="p-2.5 text-slate-700 font-medium">
                            1 {uCode} = <strong>{conv.conversionFactor}</strong> {currentIngredient.baseUnitCode}
                          </td>
                          <td className="p-2.5 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              {conv.isForPurchase !== false && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
                                  title={l('UsableInPurchaseOrders', 'Satın alma siparişlerinde kullanılabilir')}
                                >
                                  <ShoppingCart size={10} />
                                  <span>{l('Purchasing', 'Satın Alma')}</span>
                                </span>
                              )}
                              {conv.isForRecipe !== false && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200"
                                  title={l('UsableInRecipePortioning', 'Reçete porsiyonlamada kullanılabilir')}
                                >
                                  <ChefHat size={10} />
                                  <span>{l('Recipe', 'Reçete')}</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title={l('RemoveUnitConversion', 'Birim Dönüşümünü Kaldır')}
                              onClick={() => setDeletingConversionUnit(uCode)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Yeni Dönüşüm Ekleme Formu */}
            <form onSubmit={handleAddConversion} className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-3.5">
              <span className="text-xs font-bold text-slate-800 block">
                + Yeni Alternatif Birim Dönüşümü Ekle
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Alternatif Birim Seçimi */}
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Alternatif Birim <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                    value={fromUnitCode}
                    onChange={(e) => {
                      setFromUnitCode(e.target.value);
                      setConvError(null);
                    }}
                  >
                    <option value="">{l('ChooseUnit', 'Birim Seçiniz...')}</option>
                    {availableUnits.map((u) => (
                      <option key={u.code} value={u.code}>
                        {u.name} ({u.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Dönüşüm Çarpanı */}
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Dönüşüm Çarpanı (1 {fromUnitCode || 'Birim'} = ? {currentIngredient.baseUnitCode}) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0.000001"
                      placeholder={l('ExampleDecimalValues', 'Örn: 0.001, 10, 24')}
                      value={conversionFactor}
                      onChange={(e) => {
                        setConversionFactor(e.target.value === '' ? '' : parseFloat(e.target.value));
                        setConvError(null);
                      }}
                      disabled={isMetricPair.isMetric}
                      className={`w-full px-3 py-2 rounded-xl border text-xs transition-all focus:outline-none ${isMetricPair.isMetric
                          ? 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed font-mono font-bold'
                          : 'bg-white text-slate-900 border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 font-bold'
                        }`}
                    />
                    {isMetricPair.isMetric && (
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Otomatik Metrik
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Kullanım Amaçları */}
              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isForPurchase}
                    onChange={(e) => setIsForPurchase(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>{l('SatinAlmaSiparislerindeKu2', 'Satın Alma Siparişlerinde Kullanılsın')}</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isForRecipe}
                    onChange={(e) => setIsForRecipe(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>{l('UseInRecipeCosts', 'Reçete Maliyetlerinde Kullanılsın')}</span>
                </label>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={addingConversion || !fromUnitCode}
                  className="btn btn-primary"
                >
                  {addingConversion ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Ekleniyor...</span>
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      <span>{l('SaveConversion', 'Dönüşümü Kaydet')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* 5. Tedarikçiler & Fiyat Listesi */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Building2 size={16} className="text-emerald-600" />
                  <span>{l('ContractedSuppliersAndPrices', 'Anlaşmalı Tedarikçiler & Fiyatlar')}</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bu malzemeyi sağlayan tedarikçilerin güncel alış fiyatları.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCompareOpen(true)}
                  className="btn btn-secondary btn-sm flex items-center gap-1.5"
                  title={l('ComparePrices', 'Fiyat Karşılaştırması Yap')}
                >
                  <Scale size={14} className="text-emerald-600" />
                  <span>{l('ComparePricesAction', 'Fiyatları Karşılaştır')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPriceFormOpen(true)}
                  className="btn btn-primary btn-sm flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Fiyat Ekle</span>
                </button>
              </div>
            </div>

            {pricingLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                <span>{l('LoadingSupplierPrices', 'Tedarikçi fiyatları yükleniyor...')}</span>
              </div>
            ) : supplierPrices.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Bu malzeme için kayıtlı herhangi bir tedarikçi fiyatı bulunmuyor.
                </p>
                <button
                  type="button"
                  onClick={() => setIsPriceFormOpen(true)}
                  className="btn btn-secondary btn-sm inline-flex items-center gap-1 text-xs"
                >
                  <Plus size={13} />
                  <span>{l('DefineSupplierPrice', 'Tedarikçi Fiyatı Tanımla')}</span>
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">{l('Supplier', 'Tedarikçi')}</th>
                      <th className="px-3 py-2.5">{l('PurchasePrice', 'Alış Fiyatı')}</th>
                      <th className="px-3 py-2.5">{l('Validity', 'Geçerlilik')}</th>
                      <th className="px-3 py-2.5">{l('MinOrder', 'Min. Sipariş')}</th>
                      <th className="px-3 py-2.5 text-center">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {supplierPrices.map((sp) => (
                      <tr key={sp.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-slate-900 block">
                            {sp.supplierTitle || sp.supplierId}
                          </span>
                          {sp.supplierProductCode && (
                            <span className="font-mono text-[10px] text-slate-400">
                              {sp.supplierProductCode}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-emerald-700 block">
                            {sp.unitPrice.toFixed(2)} {sp.currency || 'TRY'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            / {sp.purchaseUnitCode} (+%{sp.taxRate} KDV)
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          <span>{sp.validFrom ? sp.validFrom.slice(0, 10) : '—'}</span>
                          <span className="text-[10px] text-slate-400 block">
                            → {sp.validTo ? sp.validTo.slice(0, 10) : 'Açık Uçlu'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {sp.minimumOrderQuantity
                            ? `${sp.minimumOrderQuantity} ${sp.purchaseUnitCode}`
                            : '—'}
                          {sp.leadTimeDays ? (
                            <span className="text-[10px] text-slate-400 block">
                              {sp.leadTimeDays} gün teslim
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <StatusBadge
                            size="sm"
                            status={sp.isActive ? 'active' : 'passive'}
                            label={sp.isActive ? 'Aktif' : 'Pasif'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Drawer>

      {/* Supplier Price Form Drawer */}
      <SupplierIngredientFormDrawer
        isOpen={isPriceFormOpen}
        onClose={() => setIsPriceFormOpen(false)}
        mode="create"
        fixedIngredientId={currentIngredient.id}
        fixedIngredientName={currentIngredient.name}
        onSuccess={() => {
          setToast({ message: 'Tedarikçi fiyatı başarıyla tanımlandı.', type: 'success' });
          fetchSupplierPrices();
          if (onRefreshList) onRefreshList();
        }}
      />

      {/* Supplier Price Comparison Drawer */}
      <SupplierPriceComparisonDrawer
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        ingredientId={currentIngredient.id}
        ingredientName={currentIngredient.name}
        baseUnitCode={currentIngredient.baseUnitCode}
        onAddPrice={() => {
          setIsCompareOpen(false);
          setIsPriceFormOpen(true);
        }}
      />

      {/* Silme Onay Diyaloğu */}
      <ConfirmDialog
        isOpen={Boolean(deletingConversionUnit)}
        title={l('DeleteUnitConversion', 'Birim Dönüşümünü Sil')}
        message={`"${deletingConversionUnit}" birim dönüşümünü silmek istediğinize emin misiniz? Silme sonrası geçmiş stok hareketleri değişmez; sadece gelecekteki birim seçimleri etkilenir.`}
        confirmText="Dönüşümü Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeletingConversion}
        onConfirm={handleConfirmDeleteConversion}
        onClose={() => setDeletingConversionUnit(null)}
      />
    </>
  );
};

export default IngredientDetailDrawer;
