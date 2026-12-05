import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Grid3X3,
  RefreshCw,
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Package,
  Calendar,
  Clock,
  ArrowRight,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import Toast from '../../components/common/Toast';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import { Select } from '../../components/common/Select';
import {
  orderReportService,
  salesDensityService,
  type HeatmapCellDto,
  type HourlyDensityReportDto,
  type OrderReportListItemDto,
} from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

type Metric = 'revenue' | 'orders' | 'quantity';

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

const formatMoney = (value: number) =>
  new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(value);

const formatDate = (date: Date) => date.toLocaleDateString('en-CA');

const getCellValue = (cell: HeatmapCellDto, metric: Metric) =>
  metric === 'revenue'
    ? cell.netRevenueExcludingVat
    : metric === 'orders'
    ? cell.orderCount
    : cell.soldQuantity;

const getCellLabel = (value: number, metric: Metric) =>
  metric === 'revenue'
    ? formatMoney(value)
    : metric === 'orders'
    ? `${value} adisyon`
    : `${value} adet`;

const SERVICE_TYPE_OPTIONS = [
  { value: '', label: 'Tüm Servis Türleri' },
  { value: '1', label: 'Masa Servisi' },
  { value: '2', label: 'Gel-Al (Takeout)' },
  { value: '3', label: 'Paket Servis (Delivery)' },
];

const METRIC_OPTIONS = [
  { value: 'revenue', label: 'Net Ciro (KDV Hariç)' },
  { value: 'orders', label: 'Adisyon Sayısı' },
  { value: 'quantity', label: 'Satılan Ürün Adedi' },
];

export const HourlySalesDensityView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const weekAgo = new Date();
  weekAgo.setDate(today.getDate() - 6);

  const [from, setFrom] = useState(formatDate(weekAgo));
  const [to, setTo] = useState(formatDate(today));
  const [serviceType, setServiceType] = useState('');
  const [metric, setMetric] = useState<Metric>('revenue');
  const [report, setReport] = useState<HourlyDensityReportDto | null>(null);
  const [selectedCell, setSelectedCell] = useState<HeatmapCellDto | null>(null);
  const [cellOrders, setCellOrders] = useState<OrderReportListItemDto[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      serviceType: serviceType ? Number(serviceType) : undefined,
    }),
    [currentOuId, from, serviceType, to]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await salesDensityService.get(input);
      setReport(data);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Saatlik yoğunluk raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxVal = Math.max(
    1,
    ...(report?.heatmap.map((cell) => Number(getCellValue(cell, metric))) ?? [0])
  );

  const getCell = (day: number, hour: number) =>
    report?.heatmap.find((cell) => cell.dayOfWeek === day && cell.hour === hour);

  const selectCell = async (cell: HeatmapCellDto) => {
    setSelectedCell(cell);
    setLoadingOrders(true);
    try {
      const result = await orderReportService.getList({
        ...input,
        hour: cell.hour,
        businessDayOfWeek: cell.dayOfWeek,
        status: 2,
        skipCount: 0,
        maxResultCount: 50,
      });
      setCellOrders(result.items ?? []);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Hücreye ait adisyonlar alınamadı.').message,
        type: 'error',
      });
      setCellOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  const download = async () => {
    setExporting(true);
    try {
      const blob = await salesDensityService.export(input);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `saatlik-yogunluk-${from}-${to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setToast({ message: 'CSV raporu başarıyla indirildi.', type: 'success' });
    } catch (error) {
      setToast({
        message: parseApiError(error, 'CSV dosyası indirilemedi.').message,
        type: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Satış Yoğunluğu" />;
  }

  return (
    <div className="space-y-6 pb-12">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        icon={Grid3X3}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Saatlik Satış Yoğunluğu Isı Haritası"
        description="İş günü × saat matrisi. Gece yarısından sonraki satışlar önceki iş gününe yazılır; saati değişmez."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs disabled:opacity-50"
            >
              <Download size={15} />
              <span>{exporting ? 'İndiriliyor...' : 'CSV İndir'}</span>
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="p-4.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto flex-1">
          <div className="w-40 sm:w-44">
            <TouchDatePicker
              placeholder="Başlangıç Tarihi"
              aria-label="Başlangıç Tarihi"
              value={from}
              onChange={setFrom}
            />
          </div>
          <div className="w-40 sm:w-44">
            <TouchDatePicker
              placeholder="Bitiş Tarihi"
              aria-label="Bitiş Tarihi"
              value={to}
              onChange={setTo}
            />
          </div>
          <div className="w-48">
            <Select
              options={SERVICE_TYPE_OPTIONS}
              value={serviceType}
              onChange={setServiceType}
              placeholder="Tüm Servis Türleri"
            />
          </div>
          <div className="w-52">
            <Select
              options={METRIC_OPTIONS}
              value={metric}
              onChange={(val) => setMetric(val as Metric)}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {/* Period Comparison Cards */}
      {report?.previousPeriodComparison && (
        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Bu Dönem ({from} - {to})
              </span>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatMoney(report.previousPeriodComparison.currentNetRevenueExcludingVat)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {report.previousPeriodComparison.currentOrderCount} adet tamamlanan adisyon
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
              <DollarSign size={24} />
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Önceki Eşit Dönem
              </span>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatMoney(report.previousPeriodComparison.previousNetRevenueExcludingVat)}
              </p>
              <div className="mt-1 flex items-center gap-2 text-xs">
                <span className="text-slate-600">
                  {report.previousPeriodComparison.previousOrderCount} adisyon
                </span>
                {report.previousPeriodComparison.revenueChangePercent != null && (
                  <span
                    className={`font-bold inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full ${
                      report.previousPeriodComparison.revenueChangePercent >= 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    <TrendingUp size={12} />
                    %{report.previousPeriodComparison.revenueChangePercent}
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600">
              <Calendar size={24} />
            </div>
          </article>
        </section>
      )}

      {/* Heatmap Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2">
          <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Clock size={16} className="text-emerald-600" />
            <span>Haftalık & Saatlik Dağılım Matrisi</span>
          </h2>
          <span className="text-xs text-slate-500">
            Hücreye tıklayarak detay adisyonları inceleyin
          </span>
        </div>

        <div className="overflow-x-auto pb-2">
          <table
            className="w-full min-w-[1020px] border-separate border-spacing-1.5"
            aria-label="Gün ve saat bazında satış yoğunluğu ısı haritası"
          >
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 bg-white p-2 text-left text-xs font-bold text-slate-700 w-24">
                  İş Günü
                </th>
                {Array.from({ length: 24 }, (_, hour) => (
                  <th
                    scope="col"
                    key={hour}
                    className="p-1 text-center text-xs font-semibold text-slate-500"
                  >
                    {String(hour).padStart(2, '0')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day, dayIndex) => (
                <tr key={day}>
                  <th
                    scope="row"
                    className="sticky left-0 bg-white p-2 text-left text-xs font-bold text-slate-800"
                  >
                    {day}
                  </th>
                  {Array.from({ length: 24 }, (_, hour) => {
                    const cell = getCell(dayIndex, hour);
                    const value = cell ? Number(getCellValue(cell, metric)) : 0;
                    const isSelected =
                      selectedCell?.dayOfWeek === dayIndex && selectedCell?.hour === hour;
                    const alpha = value === 0 ? 0.04 : 0.15 + (value / maxVal) * 0.75;
                    const desc = `${day}, ${String(hour).padStart(2, '0')}:00 — ${
                      cell ? getCellLabel(value, metric) : getCellLabel(0, metric)
                    }`;

                    return (
                      <td key={hour} className="p-0">
                        <button
                          type="button"
                          title={desc}
                          aria-label={desc}
                          onClick={() => cell && void selectCell(cell)}
                          className={`h-10 w-full rounded-xl text-[11px] font-bold text-slate-900 transition-all flex items-center justify-center cursor-pointer ${
                            isSelected
                              ? 'ring-2 ring-emerald-600 ring-offset-2 scale-105 z-10 shadow-sm'
                              : 'hover:opacity-90 hover:scale-102'
                          }`}
                          style={{
                            backgroundColor: `rgba(16, 185, 129, ${alpha})`,
                          }}
                        >
                          {value === 0
                            ? '—'
                            : metric === 'revenue'
                            ? value >= 1000
                              ? Math.round(value / 1000) + 'k'
                              : value
                            : value}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected Cell Drilldown Card */}
      {selectedCell && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200 pb-3">
            <div>
              <h2 className="font-bold text-emerald-950 text-base">
                Seçili Dilim: {DAYS[selectedCell.dayOfWeek]} · {String(selectedCell.hour).padStart(2, '0')}:00 - {String(selectedCell.hour).padStart(2, '0')}:59
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-emerald-900">
                <span>{selectedCell.orderCount} adisyon</span>
                <span>·</span>
                <span>{selectedCell.soldQuantity} ürün adedi</span>
                <span>·</span>
                <span className="font-bold">{formatMoney(selectedCell.netRevenueExcludingVat)} Net Ciro</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedCell.isPeak && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                  🔥 Yoğun / Zirve Saat
                </span>
              )}
              {selectedCell.isDead && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">
                  💤 Durgun Saat
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white p-4 border border-emerald-100 shadow-2xs">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wide mb-3">
              Bu Zaman Diliminde Kapanan Adisyonlar
            </h3>

            {loadingOrders ? (
              <p className="text-xs text-slate-500 py-4 text-center">Adisyonlar yükleniyor…</p>
            ) : cellOrders.length > 0 ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {cellOrders.map((order) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between py-2.5 hover:bg-slate-50 px-2 rounded-lg transition-colors"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{order.orderNumber}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        {order.tableNumber ? `Masa ${order.tableNumber}` : 'Gel-Al / Paket'}
                      </span>
                    </div>
                    <span className="font-bold text-emerald-700">{formatMoney(order.netAmount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 py-3 text-center">
                Bu zaman dilimine ait kapanmış adisyon detayı bulunmuyor.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

export default HourlySalesDensityView;
