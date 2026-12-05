import React, { useState, useMemo } from 'react';
import { useLocalization } from '../../../context/AbpContext';
import {
  Calculator,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Layers,
  GitBranch,
  DollarSign,
  Clock,
  Sparkles,
  ShieldAlert,
  Building2,
  Globe,
} from 'lucide-react';
import type { RecipeCostDto } from '../../../api/services/product/recipeService';
import { getUnitLabel } from '../../../constants/units';

export interface LocalCostItem {
  id?: string;
  name: string;
  quantity: number;
  unitCode: string;
  unitCost: number;
  wastePercentage?: number;
  totalCost: number;
  type: 'ingredient' | 'sub_recipe';
}

export interface ChannelPriceInfo {
  channelName: string;
  price?: number | null;
}

export interface RecipeCostSummaryCardProps {
  costData?: RecipeCostDto | null;
  localItemsFallback?: LocalCostItem[];
  salePrice?: number | null; // Variant default price (FED-17)
  branchPrice?: number | null; // Branch-specific price if any
  branchName?: string;
  channelPrices?: ChannelPriceInfo[]; // Sales channel pricing (e.g. Paket, Yemeksepeti)
  minMarginThreshold?: number; // Minimum acceptable gross margin (default: 50%)
  portionSize?: number;
  portionUnit?: string;
  loading?: boolean;
  error?: string | null;
  calculatedAt?: Date | string | null;
  onRefresh?: () => void;
  recipeId?: string;
}

export const RecipeCostSummaryCard: React.FC<RecipeCostSummaryCardProps> = ({
  costData,
  localItemsFallback,
  salePrice = null,
  branchPrice = null,
  branchName,
  channelPrices = [],
  minMarginThreshold = 50,
  portionSize = 1,
  portionUnit = 'portion',
  loading = false,
  error = null,
  calculatedAt = null,
  onRefresh,
  recipeId,
}) => {
  const { l } = useLocalization();
  const [isTableExpanded, setIsTableExpanded] = useState<boolean>(true);
  const [isChannelsExpanded, setIsChannelsExpanded] = useState<boolean>(false);

  // Düzenleme sırasında yerel satırlar canlı önizlemeyi, aksi halde backend sonucu maliyeti besler.
  const isApiCostAvailable = !!costData && costData.totalCost !== undefined;
  const isLocalPreviewAvailable = localItemsFallback !== undefined;
  const isCostAvailable = isLocalPreviewAvailable || isApiCostAvailable;

  // Normalized items list from backend
  const normalizedItems = useMemo(() => {
    if (isLocalPreviewAvailable) {
      return localItemsFallback ?? [];
    }
    if (isApiCostAvailable && costData) {
      const ingItems: LocalCostItem[] = (costData.itemCosts || (costData as any).ItemCosts || []).map((it: any) => ({
        name: it.ingredientName || it.IngredientName || 'Malzeme',
        quantity: Number(it.quantity ?? it.Quantity ?? 1),
        unitCode: it.unitCode || it.UnitCode || 'kg',
        unitCost: Number(it.unitCost ?? it.UnitCost ?? 0),
        wastePercentage: Number(it.wastePercentage ?? it.WastePercentage ?? 0),
        totalCost: Number(it.totalCost ?? it.TotalCost ?? 0),
        type: 'ingredient',
      }));

      const subItems: LocalCostItem[] = (costData.subRecipeCosts || (costData as any).SubRecipeCosts || []).map((sr: any) => ({
        name: sr.subRecipeName || sr.SubRecipeName || 'Alt Reçete',
        quantity: Number(sr.quantity ?? sr.Quantity ?? 1),
        unitCode: 'Porsiyon',
        unitCost: Number(sr.costPerPortion ?? (sr.quantity > 0 ? (sr.totalCost || 0) / sr.quantity : 0)),
        wastePercentage: 0,
        totalCost: Number(sr.totalCost ?? sr.TotalCost ?? 0),
        type: 'sub_recipe',
      }));

      return [...ingItems, ...subItems];
    }

    return [];
  }, [isLocalPreviewAvailable, localItemsFallback, isApiCostAvailable, costData]);

  // Total raw cost
  const totalCost = useMemo(() => {
    if (isLocalPreviewAvailable) {
      return normalizedItems.reduce((sum, item) => sum + item.totalCost, 0);
    }
    if (isApiCostAvailable && costData) {
      return Number(costData.totalCost ?? (costData as any).TotalCost ?? 0);
    }
    return 0;
  }, [isLocalPreviewAvailable, normalizedItems, isApiCostAvailable, costData]);

  // Cost per portion
  const costPerPortion = useMemo(() => {
    if (isLocalPreviewAvailable) {
      return portionSize > 0 ? totalCost / portionSize : 0;
    }
    if (isApiCostAvailable && costData && (costData.costPerPortion !== undefined || (costData as any).CostPerPortion !== undefined)) {
      return Number(costData.costPerPortion ?? (costData as any).CostPerPortion ?? 0);
    }
    return 0;
  }, [isLocalPreviewAvailable, portionSize, totalCost, isApiCostAvailable, costData]);

  // Effective Selling Price (Prefer branch price if set, fallback to variant default price)
  const variantDefaultPrice = useMemo(() => {
    return salePrice && salePrice > 0 ? salePrice : 0;
  }, [salePrice]);

  const effectiveSalePrice = useMemo(() => {
    if (branchPrice && branchPrice > 0) return branchPrice;
    if (variantDefaultPrice > 0) return variantDefaultPrice;
    return 0;
  }, [branchPrice, variantDefaultPrice]);

  // Gross Profit Margin (%) based on effective selling price
  const grossMargin = useMemo(() => {
    if (effectiveSalePrice <= 0 || costPerPortion <= 0) return 0;
    const margin = ((effectiveSalePrice - costPerPortion) / effectiveSalePrice) * 100;
    return Math.max(0, Math.min(100, margin));
  }, [effectiveSalePrice, costPerPortion]);

  const isBelowMinThreshold = effectiveSalePrice > 0 && costPerPortion > 0 && grossMargin < minMarginThreshold;

  // Channel margins calculation (with "data source missing" handling when price cannot be obtained)
  const channelMargins = useMemo(() => {
    return channelPrices.map((ch) => {
      const price = ch.price;
      const hasValidPrice = typeof price === 'number' && price > 0;
      const margin = hasValidPrice && costPerPortion > 0 ? Math.max(0, Math.min(100, ((price - costPerPortion) / price) * 100)) : null;

      return {
        channelName: ch.channelName,
        price: hasValidPrice ? price : null,
        margin,
        isMissing: !hasValidPrice,
      };
    });
  }, [channelPrices, costPerPortion]);

  // Missing cost verification
  const itemsWithMissingCost = useMemo(() => {
    return normalizedItems.filter((it) => it.type === 'ingredient' && (it.unitCost === 0 || it.unitCost === undefined));
  }, [normalizedItems]);

  const hasMissingCost = itemsWithMissingCost.length > 0;

  // Margin Health Styling
  const marginBadge = useMemo(() => {
    if (effectiveSalePrice <= 0 || costPerPortion <= 0) {
      return {
        label: 'Hesaplanamadı',
        bgClass: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    }
    if (grossMargin >= 65) {
      return {
        label: `%${grossMargin.toFixed(1)} (Çok İyi)`,
        bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (grossMargin >= minMarginThreshold) {
      return {
        label: `%${grossMargin.toFixed(1)} (İyi)`,
        bgClass: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    }
    if (grossMargin >= 35) {
      return {
        label: `%${grossMargin.toFixed(1)} (Kritik)`,
        bgClass: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    }
    return {
      label: `%${grossMargin.toFixed(1)} (Düşük)`,
      bgClass: 'bg-red-50 text-red-700 border-red-200',
    };
  }, [grossMargin, minMarginThreshold, effectiveSalePrice, costPerPortion]);

  // Format Calculation Time
  const formattedTime = useMemo(() => {
    if (!calculatedAt) {
      const now = new Date();
      return `${now.toLocaleDateString('tr-TR')} ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
    }
    const d = new Date(calculatedAt);
    return `${d.toLocaleDateString('tr-TR')} ${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
  }, [calculatedAt]);

  return (
    <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden space-y-0">
      {/* ── 1. HEADER HERO METRIC (GRADIENT BANNER) ────────────────────────── */}
      <div className="bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-5 text-white">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-100">
            <Calculator className="size-4 opacity-90" />
            <span>{l('RecipeCostSummary', 'Reçete Maliyet Özeti')}</span>
          </div>

          {/* Standalone Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/15 hover:bg-white/25 active:bg-white/30 text-white transition-all cursor-pointer disabled:opacity-50"
              title="Yalnızca maliyeti backend'den yeniden hesapla"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Hesaplanıyor...' : 'Yenile'}</span>
            </button>
          )}
        </div>

        {/* Ana metrik: toplam reçete maliyeti */}
        {error ? (
          <div className="py-2 text-rose-200 text-sm font-semibold flex items-center gap-2">
            <AlertTriangle className="size-5 shrink-0" />
            <span>{l('CostInfoUnavailable', 'Maliyet bilgisi alınamadı')}</span>
          </div>
        ) : !isCostAvailable && !loading ? (
          <div className="py-2 text-blue-100 text-sm font-semibold flex items-center gap-2">
            <Clock className="size-5 shrink-0" />
            <span>Maliyet hesaplama bekleniyor...</span>
          </div>
        ) : (
          <div>
            <div className="text-3xl font-extrabold font-mono tracking-tight flex items-baseline gap-1.5">
              <span>{`₺${totalCost.toFixed(2)}`}</span>
            </div>
            <div className="text-xs font-semibold text-blue-100 mt-0.5">{l('TotalRecipeCost', 'Toplam Reçete Maliyeti')}</div>
            <div className="flex items-center gap-1 text-[11px] text-blue-200/90 mt-1">
              <Clock className="size-3" />
              <span>Son Hesaplama: {formattedTime}</span>
            </div>
          </div>
        )}
      </div>

      {/* ── 2. ERROR & MISSING COST WARNINGS ──────────────────────────────── */}
      {error && (
        <div className="p-4 bg-rose-50 border-b border-rose-100 text-xs text-rose-800 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="size-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">{l('CostApiError', 'Maliyet API Hatası')}</p>
              <p className="text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
            >
              Tekrar Dene
            </button>
          )}
        </div>
      )}

      {!error && hasMissingCost && (
        <div className="p-3.5 bg-amber-50 border-b border-amber-200/70 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Eksik Maliyet Uyarısı: </span>
            <span>
              {itemsWithMissingCost.length} malzeme kaleminin birim fiyatı (₺0.00) eksik. Hesaplanan toplam maliyet gerçeği yansıtmayabilir.
            </span>
          </div>
        </div>
      )}

      {/* ── 3. KEY METRICS GRID (VARYANT, ŞUBE, MARJ & EŞİK) ──────────────── */}
      <div className="p-5 space-y-3.5 text-xs text-slate-600">
        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
          <span className="font-medium text-slate-600">Birim Maliyet:</span>
          {error || (!isCostAvailable && !loading) ? (
            <span className="text-slate-400 italic">Veri yok</span>
          ) : (
            <strong className="text-slate-900 font-mono text-sm">
              {`₺${costPerPortion.toFixed(2)}`} / 1 {getUnitLabel(portionUnit)}
            </strong>
          )}
        </div>

        {/* Varyant Varsayılan Fiyatı (FED-17) */}
        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
          <span className="font-medium text-slate-600">{l('VariantDefaultPrice', 'Varyant Varsayılan Fiyatı:')}</span>
          <strong className="text-slate-900 font-mono text-sm">
            {variantDefaultPrice > 0 ? `₺${variantDefaultPrice.toFixed(2)}` : 'Belirlenmedi'}
          </strong>
        </div>

        {/* Şube Fiyatı (Varsa) */}
        {branchPrice !== null && branchPrice !== undefined && (
          <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
            <div className="flex items-center gap-1">
              <Building2 className="size-3.5 text-indigo-600" />
              <span className="font-medium text-slate-600">{l('BranchSpecificPrice', 'Şube Özel Fiyatı:')}</span>
              {branchName && <span className="text-[10px] text-slate-400">({branchName})</span>}
            </div>
            <strong className="text-indigo-900 font-mono text-sm">₺{branchPrice.toFixed(2)}</strong>
          </div>
        )}

        {/* Brüt Kâr Marjı */}
        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
          <span className="font-medium text-slate-600">{l('GrossProfitMargin', 'Brüt Kâr Marjı:')}</span>
          <span className={`px-2 py-0.5 rounded-md font-bold text-xs border ${marginBadge.bgClass}`}>
            {marginBadge.label}
          </span>
        </div>

        {/* Minimum Marj Eşiği Uyarısı / Rozeti */}
        <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
          <span className="font-medium text-slate-600">Min. Marj Eşiği (%{minMarginThreshold}):</span>
          {isBelowMinThreshold ? (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px]">
              <ShieldAlert className="size-3.5 text-rose-600" />
              <span>{l('BelowThreshold', 'Eşik Altında!')}</span>
            </div>
          ) : effectiveSalePrice > 0 ? (
            <span className="text-emerald-700 font-semibold text-[11px]">{l('AboveThresholdSafe', 'Eşik Üzerinde (Güvenli)')}</span>
          ) : (
            <span className="text-slate-400 text-[11px]">-</span>
          )}
        </div>

        {/* ── 4. KANAL BAZLI FİYAT VE MARJLAR (VARSA) ───────────────────────── */}
        {channelMargins.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setIsChannelsExpanded(!isChannelsExpanded)}
              className="w-full flex items-center justify-between p-2 rounded-xl bg-indigo-50/60 hover:bg-indigo-50 text-indigo-900 font-bold transition-colors cursor-pointer text-xs"
            >
              <div className="flex items-center gap-1.5">
                <Globe className="size-3.5 text-indigo-600" />
                <span>Kanal Bazlı Fiyat ve Marjlar ({channelMargins.length})</span>
              </div>
              {isChannelsExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            {isChannelsExpanded && (
              <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {channelMargins.map((ch, idx) => (
                  <div
                    key={`${ch.channelName}-${idx}`}
                    className="p-2 rounded-lg border border-indigo-100 bg-white flex items-center justify-between text-[11px]"
                  >
                    <span className="font-semibold text-slate-800">{ch.channelName}</span>
                    <div className="flex items-center gap-2">
                      {ch.price !== null ? (
                        <>
                          <span className="font-mono text-slate-700">₺{ch.price.toFixed(2)}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              (ch.margin ?? 0) >= minMarginThreshold
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            %{ch.margin?.toFixed(1)}
                          </span>
                        </>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-medium">
                          Veri kaynağı eksik
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 5. MALİYET KALEMLERİ TABLOSU (EXPANDABLE) ─────────────────────── */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setIsTableExpanded(!isTableExpanded)}
            className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Layers className="size-3.5 text-blue-600" />
              <span>Maliyet Kalemleri ({normalizedItems.length})</span>
            </div>
            {isTableExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {isTableExpanded && (
            <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {normalizedItems.length === 0 ? (
                <p className="text-center py-4 text-slate-400">Kalem verisi bulunmuyor</p>
              ) : (
                normalizedItems.map((item, i) => {
                  const sharePct = totalCost > 0 ? ((item.totalCost / totalCost) * 100).toFixed(1) : '0';
                  const isMissing = item.type === 'ingredient' && (item.unitCost === 0 || item.unitCost === undefined);

                  return (
                    <div
                      key={`${item.name}-${i}`}
                      className={`p-2 rounded-lg border text-[11px] transition-colors ${
                        isMissing
                          ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                          : item.type === 'sub_recipe'
                          ? 'bg-indigo-50/50 border-indigo-100 text-slate-800'
                          : 'bg-slate-50/70 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <div className="flex items-center gap-1 truncate max-w-[170px]">
                          {item.type === 'sub_recipe' ? (
                            <GitBranch className="size-3 text-indigo-600 shrink-0" />
                          ) : (
                            <Layers className="size-3 text-emerald-600 shrink-0" />
                          )}
                          <span className="truncate">{item.name}</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900">
                          ₺{item.totalCost.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                        <span>
                          {item.quantity} {getUnitLabel(item.unitCode)}
                          {item.wastePercentage && item.wastePercentage > 0 ? ` (+%${item.wastePercentage} fire)` : ''}
                        </span>
                        <span className="text-slate-600 font-mono">%{sharePct} pay</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ── 6. ANALYTICAL DECISION SUPPORT LINKS (FED-39, FED-40, FED-41) ─── */}
        <div className="pt-3 border-t border-slate-200 space-y-1.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Analitik & Karar Destek
          </p>

          <a
            href={`/reports/cost-analysis?recipeId=${recipeId || ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold transition-colors group"
          >
            <div className="flex items-center gap-2">
              <TrendingUp className="size-3.5 text-blue-600" />
              <span>Maliyet Analiz Raporu (FED-39)</span>
            </div>
            <ArrowUpRight className="size-3.5 text-slate-400 group-hover:text-blue-600" />
          </a>

          <a
            href={`/pricing/margin-simulator?recipeId=${recipeId || ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold transition-colors group"
          >
            <div className="flex items-center gap-2">
              <DollarSign className="size-3.5 text-emerald-600" />
              <span>{l('PriceProfitSimulator', 'Fiyat & Kâr Simülatörü (FED-40)')}</span>
            </div>
            <ArrowUpRight className="size-3.5 text-slate-400 group-hover:text-blue-600" />
          </a>

          <a
            href={`/menu-engineering?recipeId=${recipeId || ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 text-xs font-semibold transition-colors group"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="size-3.5 text-indigo-600" />
              <span>{l('MenuEngineeringMatrix', 'Menü Mühendisliği Matrisi (FED-41)')}</span>
            </div>
            <ArrowUpRight className="size-3.5 text-slate-400 group-hover:text-blue-600" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default RecipeCostSummaryCard;
