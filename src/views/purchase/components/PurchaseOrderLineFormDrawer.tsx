import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  AlertCircle,
  Sparkles,
  Loader2,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  supplierIngredientService,
  type IngredientDto,
  type PurchaseOrderLineDto,
  type PurchaseOrderLineInput,
} from '../../../api/services';

interface PurchaseOrderLineFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  supplierId: string;
  supplierTitle?: string;
  currency: string;
  line?: PurchaseOrderLineDto | null;
  ingredients: IngredientDto[];
  onSubmit: (input: PurchaseOrderLineInput) => Promise<void>;
}

interface AllowedUnitOption {
  code: string;
  label: string;
  conversionFactor: number;
}

const getIngredientDefinitionId = (ingredient: IngredientDto): string =>
  ingredient.ingredientDefinitionId || ingredient.id;

export const PurchaseOrderLineFormDrawer: React.FC<PurchaseOrderLineFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  supplierId,
  supplierTitle,
  currency,
  line,
  ingredients,
  onSubmit,
}) => {
  const { l } = useLocalization();
  const isCreate = mode === 'create';

  const [ingredientDefinitionId, setIngredientDefinitionId] = useState('');
  const [quantity, setQuantity] = useState<number | string>(1);
  const [purchaseUnitCode, setPurchaseUnitCode] = useState('');
  const [unitPrice, setUnitPrice] = useState<number | string>(0);
  const [taxRate, setTaxRate] = useState<number | string>(1);

  const [submitting, setSubmitting] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [suggestedPriceInfo, setSuggestedPriceInfo] = useState<string | null>(null);
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset or initialize state
  useEffect(() => {
    if (!isOpen) return;

    setErrors({});
    setSuggestedPriceInfo(null);

    if (mode === 'edit' && line) {
      setIngredientDefinitionId(line.ingredientDefinitionId);
      setQuantity(line.quantity);
      setPurchaseUnitCode(line.purchaseUnitCode);
      setUnitPrice(line.unitPrice);
      setTaxRate(line.taxRate);

      const found = ingredients.find(
        (i) => i.id === line.ingredientDefinitionId || i.ingredientDefinitionId === line.ingredientDefinitionId
      );
      setSelectedIngredient(found || null);
    } else {
      setIngredientDefinitionId('');
      setQuantity(1);
      setPurchaseUnitCode('');
      setUnitPrice(0);
      setTaxRate(1);
      setSelectedIngredient(null);
    }
  }, [isOpen, mode, line, ingredients]);

  // Load allowed purchase units for the selected ingredient
  const allowedPurchaseUnits = useMemo(() => {
    if (!selectedIngredient) return [];
    const units: AllowedUnitOption[] = [];
    const seenCodes = new Set<string>();

    if (selectedIngredient.baseUnitCode) {
      const bCode = selectedIngredient.baseUnitCode.trim();
      units.push({
        code: bCode,
        label: `${bCode} (Ana Birim)`,
        conversionFactor: 1,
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
            conversionFactor: uc.conversionFactor || 1,
          });
          seenCodes.add(uCode.toLowerCase());
        }
      });
    }

    if (purchaseUnitCode && !seenCodes.has(purchaseUnitCode.toLowerCase())) {
      units.push({
        code: purchaseUnitCode,
        label: purchaseUnitCode,
        conversionFactor: 1,
      });
    }

    return units;
  }, [selectedIngredient, purchaseUnitCode]);

  // When ingredient changes in create mode, lookup current supplier price
  const handleIngredientChange = async (newIngId: string) => {
    setIngredientDefinitionId(newIngId);
    setSuggestedPriceInfo(null);

    const found = ingredients.find((i) => getIngredientDefinitionId(i) === newIngId);
    setSelectedIngredient(found || null);

    if (!newIngId) {
      setPurchaseUnitCode('');
      setUnitPrice(0);
      return;
    }

    // Set default base unit first
    const defaultUnit = found?.baseUnitCode || '';
    setPurchaseUnitCode(defaultUnit);

    // Fetch supplier current price
    if (supplierId) {
      setFetchingPrice(true);
      try {
        const currentPrice = await supplierIngredientService.current(supplierId, newIngId);
        if (currentPrice && currentPrice.unitPrice != null) {
          setUnitPrice(currentPrice.unitPrice);
          setTaxRate(currentPrice.taxRate ?? 1);
          if (currentPrice.purchaseUnitCode) {
            setPurchaseUnitCode(currentPrice.purchaseUnitCode);
          }
          setSuggestedPriceInfo(
            `Tedarikçi güncel fiyatı önerildi: ${currentPrice.unitPrice.toFixed(2)} ${currentPrice.currency || currency}`
          );
        } else {
          setSuggestedPriceInfo('Bu tedarikçi için kayıtlı aktif fiyat bulunamadı, manuel fiyat giriniz.');
        }
      } catch {
        // Non-blocking
      } finally {
        setFetchingPrice(false);
      }
    }
  };

  // Calculations
  const numQty = typeof quantity === 'number' ? quantity : parseFloat(quantity) || 0;
  const numPrice = typeof unitPrice === 'number' ? unitPrice : parseFloat(unitPrice) || 0;
  const numTax = typeof taxRate === 'number' ? taxRate : parseFloat(taxRate) || 0;

  const netAmount = numQty * numPrice;
  const taxAmount = (netAmount * numTax) / 100;
  const totalAmount = netAmount + taxAmount;

  // Validation
  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!ingredientDefinitionId) {
      errs.ingredientDefinitionId = 'Lütfen bir hammadde/malzeme seçiniz.';
    }
    if (!purchaseUnitCode) {
      errs.purchaseUnitCode = 'Lütfen bir alış birimi seçiniz.';
    }
    if (numQty <= 0) {
      errs.quantity = 'Miktar 0’dan büyük olmalıdır.';
    }
    if (numPrice < 0) {
      errs.unitPrice = 'Birim fiyat 0 veya daha büyük olmalıdır.';
    }
    if (numTax < 0 || numTax > 100) {
      errs.taxRate = 'KDV oranı %0 ile %100 arasında olmalıdır.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onSubmit({
        ingredientDefinitionId,
        quantity: numQty,
        purchaseUnitCode,
        unitPrice: numPrice,
        taxRate: numTax,
      });
      onClose();
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        general: err?.message || 'Satır kaydedilirken hata oluştu.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-end gap-3 w-full">
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 transition-all cursor-pointer"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={() => handleSubmit()}
        disabled={submitting || fetchingPrice}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Kaydediliyor...</span>
          </>
        ) : (
          <span>{isCreate ? 'Satırı Ekle' : 'Değişiklikleri Kaydet'}</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={isCreate ? 'Siparişe Kalem Ekle' : 'Sipariş Kalemini Düzenle'}
      subtitle={supplierTitle ? `Tedarikçi: ${supplierTitle}` : undefined}
      icon={Package}
      placement="right"
      widthClass="max-w-lg"
      footer={footer}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General Error Banner */}
        {errors.general && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <p className="font-medium leading-relaxed">{errors.general}</p>
          </div>
        )}

        {/* 1. Ingredient Selection */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
          <div>
            <label htmlFor="po-line-ingredient" className="block text-xs font-semibold text-slate-700 mb-1">
              Hammadde / Malzeme <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                id="po-line-ingredient"
                value={ingredientDefinitionId}
                disabled={!isCreate || submitting || fetchingPrice}
                onChange={(e) => handleIngredientChange(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 focus:outline-none disabled:bg-slate-100 ${
                  errors.ingredientDefinitionId
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              >
                <option value="">{l('ChooseMaterial', '-- Malzeme Seçiniz --')}</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={getIngredientDefinitionId(i)}>
                    {i.name} {i.code ? `(${i.code})` : ''}
                  </option>
                ))}
              </select>
              {fetchingPrice && (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600 absolute right-8 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
            {errors.ingredientDefinitionId && (
              <p className="mt-1 text-xs text-rose-500 font-medium">{errors.ingredientDefinitionId}</p>
            )}
          </div>

          {/* Supplier Price Suggestion Banner */}
          {suggestedPriceInfo && (
            <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium text-[11px]">{suggestedPriceInfo}</span>
            </div>
          )}
        </div>

        {/* 2. Quantity & Purchase Unit */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Quantity */}
            <div>
              <label htmlFor="po-line-quantity" className="block text-xs font-semibold text-slate-700 mb-1">
                Sipariş Miktarı <span className="text-rose-500">*</span>
              </label>
              <input
                id="po-line-quantity"
                type="number"
                min="0.0001"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))}
                disabled={submitting}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold text-slate-900 focus:outline-none ${
                  errors.quantity
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.quantity}</p>
              )}
            </div>

            {/* Purchase Unit (Dropdown with allowed units) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="po-line-unit" className="block text-xs font-semibold text-slate-700">
                  Alış Birimi <span className="text-rose-500">*</span>
                </label>
                {selectedIngredient?.baseUnitCode && (
                  <span className="text-[10px] text-slate-400">
                    Ana: <strong>{selectedIngredient.baseUnitCode}</strong>
                  </span>
                )}
              </div>
              <select
                id="po-line-unit"
                value={purchaseUnitCode}
                disabled={submitting || !selectedIngredient}
                onChange={(e) => setPurchaseUnitCode(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 focus:outline-none disabled:bg-slate-100 ${
                  errors.purchaseUnitCode
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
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
              {errors.purchaseUnitCode && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.purchaseUnitCode}</p>
              )}
            </div>
          </div>

          {/* 3. Price & Tax Rate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Unit Price (Excl. Tax) */}
            <div>
              <label htmlFor="po-line-price" className="block text-xs font-semibold text-slate-700 mb-1">
                Birim Fiyat (KDV Hariç) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="po-line-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  disabled={submitting}
                  className={`w-full pl-3.5 pr-14 py-2.5 rounded-xl border text-sm font-bold text-emerald-700 focus:outline-none ${
                    errors.unitPrice
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                  {currency}
                </span>
              </div>
              {errors.unitPrice && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.unitPrice}</p>
              )}
            </div>

            {/* Tax Rate */}
            <div>
              <label htmlFor="po-line-tax" className="block text-xs font-semibold text-slate-700 mb-1">
                KDV Oranı (%) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="po-line-tax"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  disabled={submitting}
                  className={`w-full pl-3.5 pr-8 py-2.5 rounded-xl border text-sm font-bold text-slate-900 focus:outline-none ${
                    errors.taxRate
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-300 focus:border-emerald-500'
                  }`}
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                  %
                </span>
              </div>
              {errors.taxRate && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.taxRate}</p>
              )}
            </div>
          </div>
        </div>

        {/* 4. Live Calculation Summary Card */}
        <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 text-xs space-y-2">
          <span className="font-bold text-slate-800 block text-[11px] uppercase tracking-wider">
            Satır Tutarı Özeti
          </span>
          <div className="space-y-1 text-slate-600">
            <div className="flex items-center justify-between">
              <span>Ara Toplam (Net):</span>
              <strong className="text-slate-900">
                {netAmount.toFixed(2)} {currency}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span>KDV Tutarı (%{numTax}):</span>
              <strong className="text-slate-900">
                {taxAmount.toFixed(2)} {currency}
              </strong>
            </div>
            <div className="pt-1.5 border-t border-emerald-200 flex items-center justify-between text-sm">
              <span className="font-bold text-emerald-950">{l('LineTotal', 'Satır Toplamı:')}</span>
              <strong className="font-black text-emerald-700">
                {totalAmount.toFixed(2)} {currency}
              </strong>
            </div>
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default PurchaseOrderLineFormDrawer;
