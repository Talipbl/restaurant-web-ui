import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Scale,
  Calendar,
  DollarSign,
  TrendingDown,
  Clock,
  Star,
  AlertTriangle,
  RefreshCw,
  Plus,
  Truck,
  CheckCircle2,
  ExternalLink,
  Package,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  supplierIngredientService,
  type SupplierPriceComparisonDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import StatusBadge from '../../../components/common/StatusBadge';

export interface SupplierPriceComparisonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  ingredientId?: string;
  ingredientName?: string;
  baseUnitCode?: string;
  onAddPrice?: (ingredientId: string) => void;
}

const getTodayDateString = () => new Date().toISOString().slice(0, 10);

export const SupplierPriceComparisonDrawer: React.FC<SupplierPriceComparisonDrawerProps> = ({
  isOpen,
  onClose,
  ingredientId,
  ingredientName,
  baseUnitCode,
  onAddPrice,
}) => {
  const { l } = useLocalization();
  const [asOfDate, setAsOfDate] = useState<string>(getTodayDateString());
  const [rows, setRows] = useState<SupplierPriceComparisonDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComparison = useCallback(async () => {
    if (!ingredientId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await supplierIngredientService.comparison(ingredientId, asOfDate);
      setRows(data || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Fiyat karşılaştırma verisi alınamadı.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [ingredientId, asOfDate]);

  useEffect(() => {
    if (isOpen && ingredientId) {
      fetchComparison();
    } else {
      setRows([]);
      setError(null);
    }
  }, [isOpen, ingredientId, fetchComparison]);

  if (!isOpen) return null;

  // Detect multiple currencies
  const uniqueCurrencies = Array.from(new Set(rows.map((r) => r.currency).filter(Boolean)));
  const hasCurrencyMismatch = uniqueCurrencies.length > 1;

  // Find the best / lowest normalized price (among same base currency or generally)
  const lowestPrice = rows.length > 0
    ? Math.min(...rows.map((r) => r.normalizedPricePerBaseUnit || Infinity))
    : null;

  const shortestLeadTime = rows.length > 0
    ? Math.min(
        ...rows
          .map((r) => (r.leadTimeDays != null && r.leadTimeDays > 0 ? r.leadTimeDays : Infinity))
          .filter((lt) => lt !== Infinity)
      )
    : null;

  const formatDate = (dStr?: string | null) => {
    if (!dStr) return 'Açık Uçlu';
    try {
      return new Date(dStr).toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dStr;
    }
  };

  const drawerFooter = (
    <div className="flex items-center justify-between w-full">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={fetchComparison}
          disabled={loading}
          className="btn btn-secondary btn-icon"
          title="Yenile"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
        <span className="text-xs text-slate-500 font-medium">
          {rows.length} Tedarikçi Fiyatı
        </span>
      </div>

      <div className="flex items-center gap-2">
        {onAddPrice && ingredientId && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onAddPrice(ingredientId);
            }}
          >
            <Plus size={15} />
            <span>Fiyat Ekle</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('SupplierPriceComparison', 'Tedarikçi Fiyat Karşılaştırması')}
      subtitle={`${ingredientName || 'Malzeme'} — Ana Birim: ${baseUnitCode || 'Birim'}`}
      icon={Scale}
      placement="right"
      widthClass="max-w-3xl"
      footer={drawerFooter}
    >
      <div className="space-y-5">
        {/* Date Filter Bar */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Calendar size={16} />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-800 block">{l('GecerlilikTarihiAsDate', 'Geçerlilik Tarihi (As of Date)')}</span>
              <p className="text-[11px] text-slate-500">{l('ActivePricesOnSelectedDate', 'Seçilen tarihte geçerli olan aktif fiyatlar listelenir.')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value || getTodayDateString())}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-slate-50 text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            {asOfDate !== getTodayDateString() && (
              <button
                type="button"
                onClick={() => setAsOfDate(getTodayDateString())}
                className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Bugün
              </button>
            )}
          </div>
        </div>

        {/* Currency Mismatch Alert */}
        {hasCurrencyMismatch && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">{l('MultipleCurrenciesPresent', 'Farklı Para Birimleri Mevcut')}</span>
              <p className="text-slate-700 text-[11px] mt-0.5">
                Listede birden fazla para birimi ({uniqueCurrencies.join(', ')}) bulunmaktadır. Normalize fiyatlar
                kendi para birimlerinde hesaplanmıştır; kur dönüşümü için muhasebe kurunu dikkate alınız.
              </p>
            </div>
          </div>
        )}

        {/* Loading / Error States */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium">{l('ComparingSupplierPrices', 'Tedarikçi fiyatları karşılaştırılıyor...')}</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4" />
              <span>{l('DataUnavailable', 'Veri Alınamadı')}</span>
            </div>
            <p className="text-xs">{error}</p>
            <button
              type="button"
              onClick={fetchComparison}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border-2 border-dashed border-slate-200 p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Scale size={24} />
            </div>
            <h4 className="text-sm font-bold text-slate-700">{l('NoValidPriceFound', 'Geçerli Fiyat Bulunamadı')}</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Seçilen tarihte ({formatDate(asOfDate)}) bu malzeme için tanımlı herhangi bir tedarikçi fiyatı bulunmuyor.
            </p>
            {onAddPrice && ingredientId && (
              <button
                type="button"
                className="btn btn-primary btn-sm mx-auto mt-2"
                onClick={() => {
                  onClose();
                  onAddPrice(ingredientId);
                }}
              >
                <Plus size={14} />
                <span>{l('DefineFirstPrice', 'İlk Fiyatı Tanımla')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider px-1 flex items-center justify-between">
              <span>Tedarikçi Teklifleri ({rows.length})</span>
              <span className="text-[11px] text-slate-400 font-normal">
                Normalize maliyete göre sıralanmıştır
              </span>
            </div>

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              {rows.map((row, idx) => {
                const isBestPrice =
                  lowestPrice !== null &&
                  row.normalizedPricePerBaseUnit === lowestPrice &&
                  rows.length > 1;

                const isFastest =
                  shortestLeadTime !== null &&
                  row.leadTimeDays === shortestLeadTime &&
                  rows.length > 1;

                return (
                  <div
                    key={row.supplierIngredientId || idx}
                    className={`p-4 transition-colors hover:bg-slate-50/70 ${
                      isBestPrice ? 'bg-emerald-50/30' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Left: Supplier & Condition details */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm">
                            {row.supplierTitle}
                          </span>

                          {row.isPreferred && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-200">
                              <Star size={10} className="fill-amber-500 text-amber-500" />
                              Tercih Edilen
                            </span>
                          )}

                          {isBestPrice && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300">
                              <TrendingDown size={11} />
                              En Düşük Fiyat
                            </span>
                          )}

                          {isFastest && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 text-[10px] font-bold border border-sky-200">
                              <Clock size={10} />
                              En Hızlı Teslimat
                            </span>
                          )}

                          {row.recommendationReason && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-semibold border border-indigo-200">
                              {row.recommendationReason}
                            </span>
                          )}
                        </div>

                        {/* Sub details: Purchase Unit, Dates, Min Order, Lead Time */}
                        <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                          <span>
                            Alış Fiyatı:{' '}
                            <strong className="text-slate-700">
                              {row.unitPrice.toFixed(2)} {row.currency}
                            </strong>{' '}
                            / {row.purchaseUnitCode}
                          </span>

                          <span>
                            KDV: <strong className="text-slate-700">%{row.taxRate}</strong>
                          </span>

                          {row.minimumOrderQuantity ? (
                            <span>
                              Min: <strong className="text-slate-700">{row.minimumOrderQuantity} {row.purchaseUnitCode}</strong>
                            </span>
                          ) : null}

                          {row.leadTimeDays ? (
                            <span className="flex items-center gap-1">
                              <Clock size={12} className="text-slate-400" />
                              <span>{row.leadTimeDays} gün</span>
                            </span>
                          ) : null}

                          <span className="text-slate-400">
                            Geçerlilik: {formatDate(row.validFrom)} — {formatDate(row.validTo)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Normalized Price per Base Unit */}
                      <div className="text-right shrink-0 sm:border-l sm:border-slate-100 sm:pl-4">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                          Normalize Maliyet
                        </span>
                        <span className={`text-lg font-black tracking-tight block ${
                          isBestPrice ? 'text-emerald-700' : 'text-slate-900'
                        }`}>
                          {row.normalizedPricePerBaseUnit.toFixed(2)} {row.currency}
                          <span className="text-xs font-semibold text-slate-500 ml-1">
                            / {row.baseUnitCode || baseUnitCode || 'birim'}
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">{l('VatExclusive', 'KDV Hariç')}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default SupplierPriceComparisonDrawer;
