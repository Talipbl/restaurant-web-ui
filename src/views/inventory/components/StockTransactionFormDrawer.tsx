import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  AlertTriangle,
  Layers,
  DollarSign,
  Calendar,
  Tag,
  FileText,
  Building2,
  ExternalLink,
  ArrowRight,
  Flame,
  ClipboardCheck,
  RotateCcw,
  Package,
  CalendarDays,
  Hash,
  Info,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../../context/AbpContext';
import { Drawer } from '../../../components/common/Drawer';
import FormField from '../../../components/common/FormField';
import {
  stockTransactionService,
  ingredientService,
  StockTransactionType,
  type IngredientDefinitionLookupDto,
} from '../../../api/services';
import { stockTransactionFormSchema, type StockTransactionFormValues } from '../../../schemas/inventory';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface StockTransactionFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const StockTransactionFormDrawer: React.FC<StockTransactionFormDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [definitions, setDefinitions] = useState<IngredientDefinitionLookupDto[]>([]);
  const [loadingDefinitions, setLoadingDefinitions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form State
  const [formData, setFormData] = useState<StockTransactionFormValues>({
    ingredientDefinitionId: '',
    type: StockTransactionType.Purchase,
    quantity: 1,
    unitCode: '',
    unitCost: 0,
    referenceType: '',
    referenceNumber: '',
    batchNumber: '',
    expirationDate: '',
    note: '',
    adjustmentDirection: 'increase',
  });

  const fetchDefinitions = async () => {
    setLoadingDefinitions(true);
    try {
      const data = await ingredientService.getIngredientDefinitionsLookup();
      setDefinitions(data || []);
    } catch {
      setDefinitions([]);
    } finally {
      setLoadingDefinitions(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchDefinitions();
      setServerError(null);
      setErrors({});
    }
  }, [isOpen]);

  const selectedDefinition = useMemo(() => {
    return definitions.find((d) => d.id === formData.ingredientDefinitionId) || null;
  }, [definitions, formData.ingredientDefinitionId]);

  // Available units for selected ingredient
  const availableUnits = useMemo(() => {
    if (!selectedDefinition) return [];
    const units = new Set<string>();
    if (selectedDefinition.baseUnitCode) units.add(selectedDefinition.baseUnitCode);
    (selectedDefinition.purchaseUnitCodes || []).forEach((u) => units.add(u));
    (selectedDefinition.recipeUnitCodes || []).forEach((u) => units.add(u));
    return Array.from(units);
  }, [selectedDefinition]);

  // When ingredient changes, set default unitCode
  const handleIngredientChange = (defId: string) => {
    const found = definitions.find((d) => d.id === defId);
    setFormData((prev) => ({
      ...prev,
      ingredientDefinitionId: defId,
      unitCode: found?.baseUnitCode || prev.unitCode || '',
    }));
    setErrors((prev) => ({ ...prev, ingredientDefinitionId: '' }));
  };

  // Determine dynamic field requirements based on transaction type
  const isPurchase = formData.type === StockTransactionType.Purchase;
  const isSale = formData.type === StockTransactionType.Sale;
  const isWaste = formData.type === StockTransactionType.Waste;
  const isAdjustment = formData.type === StockTransactionType.Adjustment;
  const isReturn = formData.type === StockTransactionType.Return;

  // Calculate live impact
  const calculatedImpact = useMemo(() => {
    let isIn = false;
    let effectiveQty = Math.abs(formData.quantity || 0);

    if (isPurchase || isReturn) {
      isIn = true;
    } else if (isSale || isWaste) {
      isIn = false;
    } else if (isAdjustment) {
      isIn = formData.adjustmentDirection === 'increase';
    }

    const estimatedTotal = (formData.unitCost || 0) * effectiveQty;

    return {
      isIn,
      effectiveQty,
      directionLabel: isIn ? 'Stok Girişi (Girdi +)' : 'Stok Çıkışı (Sarfiyat -)',
      directionBadgeClass: isIn
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
        : 'bg-rose-500/20 text-rose-300 border-rose-500/30',
      estimatedTotal,
    };
  }, [formData.type, formData.quantity, formData.adjustmentDirection, formData.unitCost, isPurchase, isSale, isWaste, isAdjustment, isReturn]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setServerError(null);
    setErrors({});

    // Validate using Zod schema
    const result = stockTransactionFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const path = err.path.join('.');
        fieldErrors[path] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    // Prepare signed quantity for backend if needed
    let finalQty = Math.abs(formData.quantity);
    if (isAdjustment && formData.adjustmentDirection === 'decrease') {
      finalQty = -finalQty;
    }

    setSubmitting(true);
    try {
      await stockTransactionService.create({
        ingredientDefinitionId: formData.ingredientDefinitionId,
        type: formData.type,
        quantity: finalQty,
        unitCode: formData.unitCode,
        unitCost: isPurchase ? formData.unitCost || 0 : undefined,
        referenceType: formData.referenceType || undefined,
        referenceNumber: formData.referenceNumber || undefined,
        batchNumber: (isPurchase || isReturn) ? formData.batchNumber || undefined : undefined,
        expirationDate: (isPurchase || isReturn) ? formData.expirationDate || undefined : undefined,
        note: formData.note || undefined,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok hareketi kaydedilemedi.');
      setServerError(`${parsed.title}: ${parsed.message}`);
      if (parsed.validationErrors) {
        const apiErrors: Record<string, string> = {};
        parsed.validationErrors.forEach((v) => {
          v.members.forEach((m) => {
            apiErrors[m] = v.message;
          });
        });
        setErrors(apiErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('ManualStockMovementEntry', 'Manuel Stok Hareketi Girişi')}
      subtitle={l('AddNewSingleInventoryRecordToLedger', 'Denetim defterine yeni bir tekil envanter kaydı ekleyin.')}
      icon={Layers}
      widthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-4 w-full">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span>{l('LockedLedgerTraceCreated', 'Kilitli Defter İzi Oluşturulur')}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-all cursor-pointer"
              onClick={onClose}
              disabled={submitting}
            >
              İptal
            </button>
            <button
              type="button"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={() => handleSubmit()}
              disabled={submitting || loadingDefinitions}
            >
              {submitting ? 'Kaydediliyor...' : 'Hareketi Onayla ve Kaydet'}
            </button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Server Error Alert */}
        {serverError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3 shadow-2xs">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-bold block">{l('TransactionFailedNotice', 'İşlem Başarısız Oldu')}</span>
              <p className="text-xs text-rose-700 font-normal">{serverError}</p>
            </div>
          </div>
        )}

        {/* Transfer Notu / Yönlendirme */}
        <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200 text-blue-950 text-xs flex items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-900 block text-xs">{l('AreYouTransferringBetweenBranches', 'Şubeler Arası Transfer Mi Yapıyorsunuz?')}</span>
              <p className="text-slate-600 text-[11px] mt-0.5">
                Şube transferi için Stok Transferleri modülünü kullanınız.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg font-bold text-xs bg-white text-blue-700 border border-blue-300 hover:bg-blue-100/60 transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
            onClick={() => {
              onClose();
              navigate({ to: '/stock-transfers' as any });
            }}
          >
            <span>{l('OpenTransfer', 'Transfer Aç')}</span>
            <ExternalLink size={13} />
          </button>
        </div>

        {/* 1. Malzeme ve Hareket Türü Bölümü */}
        <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Package size={15} className="text-emerald-600" />
            <span>{l('MaterialAndTransactionType', 'Malzeme & İşlem Türü')}</span>
          </h3>

          <div className="space-y-4">
            <FormField label={l('IngredientDefinition', 'Hammadde / Malzeme Tanımı')} htmlFor="ingredientDefinitionId" required error={errors.ingredientDefinitionId}>
              <select
                id="ingredientDefinitionId"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 font-medium transition-all focus:outline-none cursor-pointer ${
                  errors.ingredientDefinitionId
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                }`}
                value={formData.ingredientDefinitionId}
                onChange={(e) => handleIngredientChange(e.target.value)}
                disabled={loadingDefinitions}
              >
                <option value="">{l('ChooseIngredient', '-- Hammadde Seçiniz --')}</option>
                {definitions.map((def) => (
                  <option key={def.id} value={def.id}>
                    {def.name} ({def.code}) • Ana Birim: {def.baseUnitCode}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Stok Hareket Tipi" htmlFor="stockTransactionType" required error={errors.type}>
              <select
                id="stockTransactionType"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 font-bold transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                value={formData.type}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    type: Number(e.target.value),
                  }))
                }
              >
                <option value={StockTransactionType.Purchase}>{l('StockEntryPurchase', 'Alış / Stok Girişi (Purchase)')}</option>
                <option value={StockTransactionType.Sale}>{l('SaleOutboundLabel', 'Satış / Çıkış (Sale)')}</option>
                <option value={StockTransactionType.Waste}>Zayi / Fire (Waste)</option>
                <option value={StockTransactionType.Adjustment}>{l('CountAdjustmentTypeLabel', 'Sayım Düzeltmesi (Adjustment)')}</option>
                <option value={StockTransactionType.Return}>{l('CustomerReturnLabel', 'Müşteri İadesi (Return)')}</option>
              </select>
            </FormField>

            {isReturn && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <span><strong>{l('ReturnToSupplier', 'Tedarikçiye iade')}</strong> için bu manuel hareketi kullanmayın; mal kabul belgesine bağlı iade oluşturulmalıdır.</span>
                <button
                  type="button"
                  className="shrink-0 font-bold text-rose-700 hover:underline cursor-pointer"
                  onClick={() => { onClose(); navigate({ to: '/supplier-returns' as any }); }}
                >
                  İade Ekranını Aç
                </button>
              </div>
            )}

            {/* Sayım Düzeltmesi Yön Seçimi */}
            {isAdjustment && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                  <ClipboardCheck size={14} className="text-amber-700" />
                  <span>{l('AdjustmentDirectionCountDiff', 'Düzeltme Yönü (Sayım Farkı)')}</span>
                </span>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      formData.adjustmentDirection === 'increase'
                        ? 'bg-white border-emerald-500 text-emerald-900 font-bold shadow-xs'
                        : 'bg-amber-100/50 border-amber-300 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="adjustmentDirection"
                      value="increase"
                      checked={formData.adjustmentDirection === 'increase'}
                      onChange={() => setFormData((p) => ({ ...p, adjustmentDirection: 'increase' }))}
                      className="accent-emerald-600"
                    />
                    <span className="text-xs">{l('StockIncreaseExcess', 'Stok Artışı (+ Fazla)')}</span>
                  </label>

                  <label
                    className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                      formData.adjustmentDirection === 'decrease'
                        ? 'bg-white border-rose-500 text-rose-900 font-bold shadow-xs'
                        : 'bg-amber-100/50 border-amber-300 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="adjustmentDirection"
                      value="decrease"
                      checked={formData.adjustmentDirection === 'decrease'}
                      onChange={() => setFormData((p) => ({ ...p, adjustmentDirection: 'decrease' }))}
                      className="accent-rose-600"
                    />
                    <span className="text-xs">{l('StockDecreaseShortage', 'Stok Azalışı (- Eksik)')}</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Miktar & Maliyet Parametreleri */}
        <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Scale size={15} className="text-emerald-600" />
            <span>Miktar ve Maliyet Parametreleri</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={l('MovementQuantity', 'Hareket Miktarı')} htmlFor="quantity" required error={errors.quantity}>
              <div className="relative">
                <input
                  id="quantity"
                  type="number"
                  step="any"
                  min="0.0001"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold bg-white text-slate-900 transition-all focus:outline-none ${
                    errors.quantity
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  placeholder="0.00"
                  value={formData.quantity || ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      quantity: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </div>
            </FormField>

            <FormField label="Hareket Birimi" htmlFor="unitCode" required error={errors.unitCode}>
              {availableUnits.length > 0 ? (
                <select
                  id="unitCode"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 font-semibold transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                  value={formData.unitCode}
                  onChange={(e) => setFormData((prev) => ({ ...prev, unitCode: e.target.value }))}
                >
                  {availableUnits.map((u) => (
                    <option key={u} value={u}>
                      {u} {selectedDefinition?.baseUnitCode === u ? '(Ana Birim)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="unitCode"
                  type="text"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 font-medium transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  placeholder="kg, litre, adet vb."
                  value={formData.unitCode}
                  onChange={(e) => setFormData((prev) => ({ ...prev, unitCode: e.target.value }))}
                />
              )}
            </FormField>
          </div>

          {/* Alış Birim Maliyeti (Yalnızca Alış için) */}
          {isPurchase && (
            <FormField label={l('PurchaseUnitCost', 'Alış Birim Maliyeti (₺)')} htmlFor="unitCost" error={errors.unitCost}>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">₺</span>
                <input
                  id="unitCost"
                  type="number"
                  step="0.01"
                  min="0"
                  className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl border text-sm font-semibold bg-white text-slate-900 transition-all focus:outline-none ${
                    errors.unitCost
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                  placeholder="0.00"
                  value={formData.unitCost ?? ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      unitCost: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </div>
            </FormField>
          )}
        </div>

        {/* 3. Belge Referansı & Parti / SKT Bölümü */}
        <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <FileText size={15} className="text-emerald-600" />
            <span>Referans Belge & Parti Bilgileri</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label={l('ReferenceDocumentType', 'Referans Belge Türü')} htmlFor="referenceType" error={errors.referenceType}>
              <input
                id="referenceType"
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 font-medium transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder={isPurchase ? 'İrsaliye / Fatura' : isSale ? 'Satış Siparişi' : 'Sayım Tutanağı vb.'}
                value={formData.referenceType || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, referenceType: e.target.value }))}
              />
            </FormField>

            <FormField label="Referans Belge No" htmlFor="referenceNumber" error={errors.referenceNumber}>
              <input
                id="referenceNumber"
                type="text"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                placeholder="IRS-2026-001"
                value={formData.referenceNumber || ''}
                onChange={(e) => setFormData((prev) => ({ ...prev, referenceNumber: e.target.value }))}
              />
            </FormField>
          </div>

          {/* Parti (Lot) ve SKT (Yalnızca Alış ve İade için) */}
          {(isPurchase || isReturn) && (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-3">
              <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-amber-700" />
                <span>Parti (Lot) & Son Kullanma Tarihi (SKT)</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Parti (Lot) No" htmlFor="batchNumber" error={errors.batchNumber}>
                  <input
                    id="batchNumber"
                    type="text"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono font-bold bg-white text-slate-900 transition-all focus:outline-none ${
                      errors.batchNumber
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-amber-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                    }`}
                    placeholder="LOT-2026-001"
                    value={formData.batchNumber || ''}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, batchNumber: e.target.value }));
                      setErrors((prev) => ({ ...prev, batchNumber: '' }));
                    }}
                  />
                </FormField>

                <FormField label="Son Kullanma Tarihi (SKT)" htmlFor="expirationDate" error={errors.expirationDate}>
                  <input
                    id="expirationDate"
                    type="date"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 text-sm font-medium bg-white text-slate-900 transition-all focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 cursor-pointer"
                    value={formData.expirationDate || ''}
                    onChange={(e) => setFormData((prev) => ({ ...prev, expirationDate: e.target.value }))}
                  />
                </FormField>
              </div>
            </div>
          )}

          {/* İşlem Notu */}
          <FormField label={l('TransactionDescriptionOrReasonNote', 'İşlem Açıklaması / Gerekçe Notu')} htmlFor="note" error={errors.note}>
            <textarea
              id="note"
              rows={2}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              placeholder={l('TransactionReasonOrAuditNote', 'İşlem gerekçesi veya denetim notu...')}
              value={formData.note || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, note: e.target.value }))}
            />
          </FormField>
        </div>

        {/* 4. Canlı Etki ve Yön Özeti Kartı */}
        <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{l('StockLedgerLiveImpactSummary', 'Stok Defteri Canlı Etki Özeti')}</span>
            </span>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${calculatedImpact.directionBadgeClass}`}>
              {calculatedImpact.directionLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 block">{l('CalculatedQuantityChange', 'Hesaplanan Miktar Değişimi:')}</span>
              <span className="font-black text-lg text-white block mt-0.5">
                {calculatedImpact.isIn ? '+' : '-'}{calculatedImpact.effectiveQty} {formData.unitCode || 'Birim'}
              </span>
            </div>

            {isPurchase && (
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block">{l('EstimatedCostAmount', 'Tahmini Maliyet Tutarı:')}</span>
                <span className="font-black text-lg text-emerald-400 block mt-0.5">
                  ₺{calculatedImpact.estimatedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default StockTransactionFormDrawer;
