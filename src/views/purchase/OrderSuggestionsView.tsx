import { useLocalization } from '../../context/AbpContext';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingCart,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  TrendingDown,
  Building2,
  Layers,
  DollarSign,
  Package,
  ExternalLink,
  Info,
  Check,
  X,
  FileText,
  AlertCircle,
  HelpCircle,
  Truck,
  Loader2,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  orderSuggestionService,
  supplierService,
  supplierIngredientService,
  ingredientService,
  type OrderSuggestionDto,
  type OrderSuggestionLineInputDto,
  type SupplierDto,
  type IngredientDto,
  type PurchaseOrderDto,
  ORDER_SUGGESTION_REASONS,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';

interface AllowedUnitOption {
  code: string;
  label: string;
  conversionFactor: number;
}

export const OrderSuggestionsView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const { currentOuId, currentOu, isBranchSelected } = useRestaurant();

  const [suggestions, setSuggestions] = useState<OrderSuggestionDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [loadingPriceIds, setLoadingPriceIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Confirmation & Result Modals
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [createdOrders, setCreatedOrders] = useState<PurchaseOrderDto[] | null>(null);

  // Load suppliers and ingredients with conversions for dropdowns
  useEffect(() => {
    Promise.all([
      supplierService.getList({ isActive: true, maxResultCount: 300 }),
      ingredientService.getList({ isActive: true, maxResultCount: 500 }),
    ])
      .then(([supRes, ingRes]) => {
        setSuppliers(supRes.items || []);
        setIngredients(ingRes.items || []);
      })
      .catch(() => {
        // non-blocking
      });
  }, []);

  // Fetch suggestions for selected OU
  const fetchSuggestions = useCallback(async () => {
    if (!currentOuId) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await orderSuggestionService.getSuggestions();
      setSuggestions(data || []);
      // Automatically select all valid lines initially
      const validIds = (data || [])
        .filter((x) => x.supplierId && x.unitPrice != null && Number(x.unitPrice) >= 0)
        .map((x) => x.ingredientDefinitionId);
      setSelectedIds(validIds);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sipariş önerileri hesaplanamadı.');
      setError(parsed.message);
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [currentOuId]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  // If no branch is selected, show branch notice
  if (!isBranchSelected || !currentOuId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={l('OrderSuggestionsLabel', 'Sipariş Önerileri')}
          description={l('LowStockAutoOrderSuggestions', 'Düşük stok seviyeleri ve günlük tüketim hızına göre otomatik sipariş önerileri.')}
          icon={ShoppingCart}
        />
        <BranchRequiredNotice
          title={l('BranchSelectionRequired', 'Şube Seçimi Gerekli')}
          message="Sipariş önerileri şube stok seviyelerine göre hesaplanmaktadır. Lütfen işlem yapmak için bir şube seçiniz."
        />
      </div>
    );
  }

  // Calculate allowed purchase units for an ingredient
  const getAllowedPurchaseUnits = (
    ingredientDefinitionId: string,
    baseUnitCode: string,
    currentPurchaseUnitCode?: string
  ): AllowedUnitOption[] => {
    const ing = ingredients.find(
      (i) => i.id === ingredientDefinitionId || i.ingredientDefinitionId === ingredientDefinitionId
    );

    const units: AllowedUnitOption[] = [];
    const seenCodes = new Set<string>();

    const baseUnit = ing?.baseUnitCode || baseUnitCode;
    if (baseUnit) {
      const bCode = baseUnit.trim();
      units.push({
        code: bCode,
        label: `${bCode} (Ana Birim)`,
        conversionFactor: 1,
      });
      seenCodes.add(bCode.toLowerCase());
    }

    if (ing?.unitConversions) {
      ing.unitConversions.forEach((uc) => {
        const uCode = (uc.unitCode || uc.fromUnitCode || uc.toUnitCode || '').trim();
        if (
          uc.isForPurchase &&
          uCode &&
          !seenCodes.has(uCode.toLowerCase())
        ) {
          units.push({
            code: uCode,
            label: `${uCode} (${uc.conversionFactor} ${baseUnit})`,
            conversionFactor: uc.conversionFactor || 1,
          });
          seenCodes.add(uCode.toLowerCase());
        }
      });
    }

    // Ensure currently assigned purchase unit code is in options if not found
    if (currentPurchaseUnitCode && !seenCodes.has(currentPurchaseUnitCode.toLowerCase())) {
      units.push({
        code: currentPurchaseUnitCode,
        label: currentPurchaseUnitCode,
        conversionFactor: 1,
      });
    }

    return units;
  };

  // Row generic edit handler
  const handleRowChange = (
    id: string,
    key: keyof OrderSuggestionDto,
    val: string | number | boolean | null
  ) => {
    setSuggestions((prev) =>
      prev.map((row) => {
        if (row.ingredientDefinitionId !== id) return row;
        return {
          ...row,
          [key]: val,
        };
      })
    );
  };

  // Quantity change with dynamic base unit equivalent recalculation
  const handleQuantityChange = (
    ingredientDefinitionId: string,
    newQuantityVal: number | string,
    currentPurchaseUnitCode: string,
    baseUnitCode: string
  ) => {
    const numQty = typeof newQuantityVal === 'number' ? newQuantityVal : parseFloat(newQuantityVal) || 0;
    const allowedUnits = getAllowedPurchaseUnits(ingredientDefinitionId, baseUnitCode, currentPurchaseUnitCode);
    const unitOption = allowedUnits.find(
      (u) => u.code.toLowerCase() === currentPurchaseUnitCode.toLowerCase()
    );
    const factor = unitOption?.conversionFactor || 1;
    const baseEquivalent = Number((numQty * factor).toFixed(2));

    setSuggestions((prev) =>
      prev.map((row) => {
        if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
        return {
          ...row,
          suggestedPurchaseQuantity: newQuantityVal === '' ? ('' as any) : numQty,
          baseUnitEquivalentAfterRounding: baseEquivalent,
        };
      })
    );
  };

  // Purchase unit change handler
  const handlePurchaseUnitChange = (
    ingredientDefinitionId: string,
    newPurchaseUnitCode: string,
    baseUnitCode: string
  ) => {
    const allowedUnits = getAllowedPurchaseUnits(ingredientDefinitionId, baseUnitCode, newPurchaseUnitCode);
    const unitOption = allowedUnits.find(
      (u) => u.code.toLowerCase() === newPurchaseUnitCode.toLowerCase()
    );
    const factor = unitOption?.conversionFactor || 1;

    setSuggestions((prev) =>
      prev.map((row) => {
        if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
        const currentQty = Number(row.suggestedPurchaseQuantity) || 0;
        return {
          ...row,
          purchaseUnitCode: newPurchaseUnitCode,
          baseUnitEquivalentAfterRounding: Number((currentQty * factor).toFixed(2)),
        };
      })
    );
  };

  // Supplier change handler with auto price lookup
  const handleSupplierChange = async (ingredientDefinitionId: string, newSupplierId: string) => {
    const selectedSupplier = suppliers.find((s) => s.id === newSupplierId);

    // If cleared
    if (!newSupplierId) {
      setSuggestions((prev) =>
        prev.map((row) => {
          if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
          return {
            ...row,
            supplierId: null,
            supplierTitle: null,
            unitPrice: null,
            selectionReason: 4,
          };
        })
      );
      setSelectedIds((prev) => prev.filter((id) => id !== ingredientDefinitionId));
      return;
    }

    // Set supplier info immediately
    setSuggestions((prev) =>
      prev.map((row) => {
        if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
        return {
          ...row,
          supplierId: newSupplierId,
          supplierTitle: selectedSupplier?.title || '',
        };
      })
    );

    // Try fetching current price for the newly selected supplier
    setLoadingPriceIds((prev) => [...prev, ingredientDefinitionId]);
    try {
      const priceDto = await supplierIngredientService.current(
        newSupplierId,
        ingredientDefinitionId
      );

      if (priceDto && priceDto.unitPrice != null) {
        setSuggestions((prev) =>
          prev.map((row) => {
            if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
            return {
              ...row,
              unitPrice: priceDto.unitPrice,
              taxRate: priceDto.taxRate ?? row.taxRate ?? 0,
              currency: priceDto.currency || row.currency || 'TRY',
              purchaseUnitCode: priceDto.purchaseUnitCode || row.purchaseUnitCode,
              leadTimeDays: priceDto.leadTimeDays ?? row.leadTimeDays,
              minimumOrderQuantity: priceDto.minimumOrderQuantity ?? row.minimumOrderQuantity,
              selectionReason: 1, // User manually selected supplier with active price
            };
          })
        );

        // Auto select if valid price was found
        setSelectedIds((prev) =>
          prev.includes(ingredientDefinitionId) ? prev : [...prev, ingredientDefinitionId]
        );
      } else {
        // Supplier selected, but no active price found in matrix
        setSuggestions((prev) =>
          prev.map((row) => {
            if (row.ingredientDefinitionId !== ingredientDefinitionId) return row;
            return {
              ...row,
              unitPrice: null,
              selectionReason: 3, // Selected supplier has no active price
            };
          })
        );
      }
    } catch {
      // Non-blocking price fetch
    } finally {
      setLoadingPriceIds((prev) => prev.filter((id) => id !== ingredientDefinitionId));
    }
  };

  // Toggle selection
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Select all / Deselect all
  const validSuggestions = suggestions.filter(
    (x) => Boolean(x.supplierId) && x.unitPrice != null && Number(x.unitPrice) >= 0
  );

  const isAllValidSelected =
    validSuggestions.length > 0 &&
    validSuggestions.every((x) => selectedIds.includes(x.ingredientDefinitionId));

  const handleToggleSelectAll = () => {
    if (isAllValidSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(validSuggestions.map((x) => x.ingredientDefinitionId));
    }
  };

  // Metrics
  const totalSuggestionsCount = suggestions.length;
  const readyCount = validSuggestions.length;
  const missingPriceCount = suggestions.filter(
    (x) => !x.supplierId || x.unitPrice == null || Number(x.unitPrice) < 0
  ).length;

  const selectedRows = suggestions.filter((x) => selectedIds.includes(x.ingredientDefinitionId));

  const estimatedTotal = selectedRows.reduce((sum, r) => {
    const qty = Number(r.suggestedPurchaseQuantity) || 0;
    const price = Number(r.unitPrice) || 0;
    return sum + qty * price;
  }, 0);

  // Group selected rows by supplier to preview orders
  const groupedOrdersPreview = useMemo(() => {
    const map = new Map<string, { supplierTitle: string; count: number; total: number }>();
    selectedRows.forEach((r) => {
      const sId = r.supplierId || 'unknown';
      const sTitle = r.supplierTitle || suppliers.find((s) => s.id === sId)?.title || sId;
      const rowTotal = (Number(r.suggestedPurchaseQuantity) || 0) * (Number(r.unitPrice) || 0);
      const existing = map.get(sId) || { supplierTitle: sTitle, count: 0, total: 0 };
      map.set(sId, {
        supplierTitle: sTitle,
        count: existing.count + 1,
        total: existing.total + rowTotal,
      });
    });
    return Array.from(map.entries()).map(([supplierId, data]) => ({
      supplierId,
      ...data,
    }));
  }, [selectedRows, suppliers]);

  // Convert to Purchase Orders execution
  const handleConvert = async () => {
    if (selectedRows.length === 0) return;

    // Validate inputs
    const invalidLine = selectedRows.find(
      (x) =>
        !x.supplierId ||
        !x.purchaseUnitCode ||
        Number(x.suggestedPurchaseQuantity) <= 0 ||
        x.unitPrice == null ||
        Number(x.unitPrice) < 0
    );

    if (invalidLine) {
      setToast({
        message: `"${invalidLine.ingredientName}" satırında tedarikçi, geçerli pozitif miktar ve birim fiyat bilgisi gereklidir.`,
        type: 'error',
      });
      return;
    }

    setConverting(true);
    try {
      const lines: OrderSuggestionLineInputDto[] = selectedRows.map((x) => ({
        ingredientDefinitionId: x.ingredientDefinitionId,
        supplierId: x.supplierId!,
        quantity: Number(x.suggestedPurchaseQuantity),
        purchaseUnitCode: x.purchaseUnitCode,
        unitPrice: Number(x.unitPrice),
        taxRate: Number(x.taxRate || 0),
        currency: x.currency || 'TRY',
      }));

      const result = await orderSuggestionService.convert(lines);
      setIsConfirmOpen(false);
      setCreatedOrders(result);
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Siparişler oluşturulamadı.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setIsConfirmOpen(false);
    } finally {
      setConverting(false);
    }
  };

  const getReasonBadge = (reasonCode: number, usedDefaultLeadTime: boolean) => {
    let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
    let text = ORDER_SUGGESTION_REASONS[reasonCode] || 'Belirtilmedi';

    if (reasonCode === 1) {
      badgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    } else if (reasonCode === 2) {
      badgeClass = 'bg-sky-50 text-sky-800 border-sky-200';
    } else if (reasonCode === 3) {
      badgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
    } else if (reasonCode === 4) {
      badgeClass = 'bg-rose-50 text-rose-800 border-rose-200';
    }

    return (
      <div className="space-y-1">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}>
          {text}
        </span>
        {usedDefaultLeadTime && (
          <span className="text-[10px] text-slate-400 block italic">
            * Varsayılan teslim süresi
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Page Header */}
      <PageHeader
        title={l('OrderSuggestionsLabel', 'Sipariş Önerileri')}
        description={`${currentOu?.displayName || 'Seçili Şube'} için düşük stok ve günlük tüketim hızına göre otomatik hesaplanmış sipariş önerileri.`}
        icon={ShoppingCart}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="refresh-suggestions-btn"
              className="btn btn-secondary"
              onClick={fetchSuggestions}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yeniden Hesapla</span>
            </button>
            <button
              type="button"
              id="convert-orders-btn"
              className="btn btn-primary"
              disabled={loading || selectedIds.length === 0 || converting}
              onClick={() => setIsConfirmOpen(true)}
            >
              <CheckCircle2 size={16} />
              <span>Taslak Siparişlere Dönüştür ({selectedIds.length})</span>
            </button>
          </div>
        }
      />

      {/* Stat Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalSuggestedItems', 'Toplam Öneri Kalemi')}
          value={totalSuggestionsCount}
          icon={ShoppingCart}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title={l('ReadyForOrder', 'Siparişe Hazır')}
          value={readyCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('PriceAndSupplierDefined', 'Fiyatı ve tedarikçisi tanımlı')}
        />
        <StatCard
          title={l('PriceMatchRequired', 'Fiyat Eşlemesi Gerekli')}
          value={missingPriceCount}
          icon={AlertTriangle}
          iconColor="text-rose-600"
          iconBgClass="bg-rose-50"
          subtext={l('IngredientsWithoutPrice', 'Fiyatı olmayan malzemeler')}
        />
        <StatCard
          title={l('EstimatedOrderAmount', 'Tahmini Sipariş Tutarı')}
          value={`₺${estimatedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconColor="text-violet-600"
          iconBgClass="bg-violet-50"
          subtext={`${selectedIds.length} kalem seçili`}
        />
      </StatsGrid>

      {/* Ephemeral Info Banner */}
      <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-200 text-sky-950 text-xs flex items-start gap-3 shadow-2xs">
        <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold block">{l('NonPersistentDynamicSuggestionList', 'Kalıcı Olmayan (Dinamik) Öneri Listesi')}</span>
          <p className="text-slate-600 text-[11px] mt-0.5">
            Bu öneriler anlık stok seviyeleri, günlük tüketim hızı ve tedarikçi fiyat matrisine göre anında hesaplanmıştır.
            Sayfayı yenilediğinizde güncel verilerle baştan oluşturulur.
          </p>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <span className="font-bold block">{l('DataUnavailable', 'Veri Alınamadı')}</span>
              <p className="text-rose-700 text-[11px]">{error}</p>
            </div>
          </div>
          <button type="button" className="btn btn-danger text-xs" onClick={fetchSuggestions}>
            <RefreshCw size={13} />
            <span>Tekrar Dene</span>
          </button>
        </div>
      )}

      {/* Suggestions Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">{l('CalculatingOrderSuggestions', 'Sipariş önerileri hesaplanıyor...')}</p>
        </div>
      ) : suggestions.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-white border border-slate-200 shadow-xs p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 size={24} />
          </div>
          <h4 className="text-base font-bold text-slate-800">{l('AllStockLevelsSufficient', 'Tüm Stok Seviyeleri Yeterli')}</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Şu anda kritik seviyenin altında veya yeniden sipariş noktasına ulaşmış malzeme bulunmamaktadır.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3 w-10 text-center">
                    <input
                      type="checkbox"
                      id="select-all-checkbox"
                      checked={isAllValidSelected}
                      onChange={handleToggleSelectAll}
                      disabled={validSuggestions.length === 0}
                      className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      title={l('SelectAllValidLines', 'Geçerli tüm satırları seç')}
                    />
                  </th>
                  <th className="px-3 py-3 min-w-[200px]">Malzeme & Stok Seviyesi</th>
                  <th className="px-3 py-3 min-w-[140px]">{l('SuggestedQuantity', 'Önerilen Miktar')}</th>
                  <th className="px-3 py-3 min-w-[200px]">{l('SelectedSupplier', 'Seçilen Tedarikçi')}</th>
                  <th className="px-3 py-3 min-w-[140px]">{l('PurchaseUnit', 'Alış Birimi')}</th>
                  <th className="px-3 py-3 min-w-[150px]">Birim Fiyat & KDV</th>
                  <th className="px-3 py-3 min-w-[160px]">Tavsiye Nedeni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suggestions.map((row) => {
                  const isPriceLoading = loadingPriceIds.includes(row.ingredientDefinitionId);
                  const hasSupplier = Boolean(row.supplierId);
                  const hasPrice = row.unitPrice != null && Number(row.unitPrice) >= 0;
                  const isValid = hasSupplier && hasPrice;
                  const isSelected = selectedIds.includes(row.ingredientDefinitionId);

                  const allowedUnits = getAllowedPurchaseUnits(
                    row.ingredientDefinitionId,
                    row.baseUnitCode,
                    row.purchaseUnitCode
                  );

                  return (
                    <tr
                      key={row.ingredientDefinitionId}
                      className={`transition-colors ${
                        !isValid
                          ? 'bg-rose-50/20 opacity-90'
                          : isSelected
                          ? 'bg-emerald-50/30'
                          : 'hover:bg-slate-50/60'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="px-3 py-3 text-center align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!isValid}
                          onChange={() => handleToggleSelect(row.ingredientDefinitionId)}
                          className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed mt-1"
                        />
                      </td>

                      {/* Ingredient & Stock Info */}
                      <td className="px-3 py-3 align-top">
                        <span className="font-bold text-slate-900 text-sm block">
                          {row.ingredientName}
                        </span>
                        {row.ingredientCode && (
                          <span className="font-mono text-[10px] text-slate-400 block">
                            {row.ingredientCode}
                          </span>
                        )}
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                          <span>
                            Mevcut:{' '}
                            <strong className="text-slate-800">
                              {row.currentStock} {row.baseUnitCode}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Hedef/Alt:{' '}
                            <strong className="text-slate-800">
                              {row.targetStockLevel ?? row.reorderPoint} {row.baseUnitCode}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Tüketim: <strong>{row.dailyConsumptionRate} {row.baseUnitCode}/gün</strong>
                          </span>
                        </div>
                      </td>

                      {/* Suggested Purchase Quantity & Base Unit Equivalent */}
                      <td className="px-3 py-3 align-top">
                        <div className="space-y-1">
                          <div className="relative max-w-[120px]">
                            <input
                              type="number"
                              min="0.0001"
                              step="any"
                              value={row.suggestedPurchaseQuantity}
                              onChange={(e) =>
                                handleQuantityChange(
                                  row.ingredientDefinitionId,
                                  e.target.value,
                                  row.purchaseUnitCode,
                                  row.baseUnitCode
                                )
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700 block">
                            ≈ {row.baseUnitEquivalentAfterRounding} {row.baseUnitCode}
                          </span>
                        </div>
                      </td>

                      {/* Selected Supplier Dropdown (Always Active & Editable) */}
                      <td className="px-3 py-3 align-top">
                        <div className="space-y-1.5">
                          <div className="relative">
                            <select
                              value={row.supplierId || ''}
                              disabled={isPriceLoading}
                              onChange={(e) =>
                                handleSupplierChange(
                                  row.ingredientDefinitionId,
                                  e.target.value
                                )
                              }
                              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:border-emerald-500 ${
                                !hasSupplier
                                  ? 'border-rose-300 bg-rose-50/40 text-rose-900'
                                  : 'border-slate-300'
                              }`}
                            >
                              <option value="">{l('ChooseSupplier', '-- Tedarikçi Seçiniz --')}</option>
                              {suppliers.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.title}
                                </option>
                              ))}
                            </select>
                            {isPriceLoading && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none" />
                            )}
                          </div>

                          {!hasPrice && (
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              <span className="text-[10px] font-bold text-rose-600 flex items-center gap-0.5">
                                <AlertCircle size={11} />
                                {hasSupplier ? 'Fiyat Tanımı Yok' : 'Tedarikçi Seçilmedi'}
                              </span>
                              <button
                                type="button"
                                onClick={() => navigate({ to: '/supplier-pricing' as any })}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                              >
                                <ExternalLink size={10} />
                                <span>{l('MatchPrice', 'Fiyat Eşle')}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Purchase Unit (Restricted to Allowed Purchase Units Dropdown) */}
                      <td className="px-3 py-3 align-top">
                        <div className="space-y-1">
                          <select
                            value={row.purchaseUnitCode || ''}
                            onChange={(e) =>
                              handlePurchaseUnitChange(
                                row.ingredientDefinitionId,
                                e.target.value,
                                row.baseUnitCode
                              )
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:border-emerald-500"
                          >
                            {allowedUnits.map((u) => (
                              <option key={u.code} value={u.code}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                          <span className="text-[10px] text-slate-400 block truncate">
                            Ana: {row.baseUnitCode}
                          </span>
                        </div>
                      </td>

                      {/* Unit Price & Tax (Editable) */}
                      <td className="px-3 py-3 align-top">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.unitPrice ?? ''}
                              onChange={(e) => {
                                const val = e.target.value === '' ? null : parseFloat(e.target.value);
                                handleRowChange(row.ingredientDefinitionId, 'unitPrice', val);
                                if (val != null && val >= 0 && row.supplierId) {
                                  setSelectedIds((prev) =>
                                    prev.includes(row.ingredientDefinitionId)
                                      ? prev
                                      : [...prev, row.ingredientDefinitionId]
                                  );
                                }
                              }}
                              placeholder="0.00"
                              className={`w-24 px-2 py-1.5 rounded-lg border text-xs font-bold focus:outline-none ${
                                hasPrice
                                  ? 'border-slate-300 text-emerald-700'
                                  : 'border-rose-300 bg-rose-50/30 text-slate-700'
                              }`}
                            />
                            <span className="text-xs font-bold text-slate-500">
                              {row.currency || 'TRY'}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block">
                            +%{row.taxRate ?? 0} KDV
                          </span>
                        </div>
                      </td>

                      {/* Selection Reason Badge */}
                      <td className="px-3 py-3 align-top">
                        {getReasonBadge(row.selectionReason, row.usedDefaultLeadTime)}
                        {row.leadTimeDays > 0 && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1">
                            <Clock size={10} />
                            <span>{row.leadTimeDays} gün teslim</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Bottom Action Summary Bar */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700">
                Seçili: <strong>{selectedIds.length}</strong> / {suggestions.length} kalem
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-slate-600">
                Tahmini Tutar:{' '}
                <strong className="text-emerald-700 font-bold text-sm">
                  ₺{estimatedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={selectedIds.length === 0 || converting}
              onClick={() => setIsConfirmOpen(true)}
            >
              <CheckCircle2 size={16} />
              <span>Taslak Siparişlere Dönüştür ({selectedIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={l('ConvertToDraftOrders', 'Taslak Siparişlere Dönüştür')}
        message={
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              Seçilen <strong>{selectedRows.length}</strong> malzeme kalemi için tedarikçi bazında gruplanmış taslak satın alma siparişleri oluşturulacaktır.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <span className="font-bold text-slate-700 block">{l('OrderToBeCreatedSummary', 'Oluşturulacak Sipariş Özeti:')}</span>
              <ul className="divide-y divide-slate-100">
                {groupedOrdersPreview.map((g) => (
                  <li key={g.supplierId} className="py-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-800">{g.supplierTitle}</span>
                    <span className="text-slate-600">
                      {g.count} kalem • <strong>₺{g.total.toFixed(2)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        }
        confirmText="Evet, Siparişleri Oluştur"
        cancelText="Vazgeç"
        variant="info"
        loading={converting}
        onConfirm={handleConvert}
        onClose={() => setIsConfirmOpen(false)}
      />

      {/* Conversion Result Modal */}
      {createdOrders && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {createdOrders.length} Taslak Sipariş Oluşturuldu
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Öneri satırları tedarikçi bazında taslak satın alma siparişlerine dönüştürüldü.
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 max-h-60 overflow-y-auto">
              {createdOrders.map((order) => (
                <div key={order.id} className="p-3.5 flex items-center justify-between text-xs hover:bg-slate-50">
                  <div>
                    <span className="font-bold text-slate-900 block font-mono">
                      {order.orderNumber || order.id}
                    </span>
                    <span className="text-slate-500 text-[11px] block mt-0.5">
                      {order.supplierTitle} ({order.lines?.length || 0} kalem)
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-emerald-700 block">
                      {(order.totalAmount || 0).toFixed(2)} {order.currency || 'TRY'}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Taslak</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setCreatedOrders(null);
                  fetchSuggestions();
                }}
              >
                Listeyi Yenile
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setCreatedOrders(null);
                  navigate({ to: '/purchase-orders' as any });
                }}
              >
                <span>{l('GoToPurchaseOrders', 'Satın Alma Siparişlerine Git')}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderSuggestionsView;
