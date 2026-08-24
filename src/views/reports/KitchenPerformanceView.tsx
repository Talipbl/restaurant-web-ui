import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChefHat, Download, RefreshCw, Clock, Flame, Utensils, AlertTriangle, ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import {
  kitchenPerformanceReportService,
  type DurationMetricsDto,
  type KitchenPerformanceReportDto,
} from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMinutes = (v: number) =>
  `${v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} dk`;

const HOUR_OPTIONS = [
  { value: '', label: 'Tüm Saatler' },
  ...Array.from({ length: 24 }, (_, v) => ({
    value: String(v),
    label: `${String(v).padStart(2, '0')}:00 - ${String(v).padStart(2, '0')}:59`,
  })),
];

export const KitchenPerformanceView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [departmentId, setDepartmentId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [hour, setHour] = useState('');
  const [report, setReport] = useState<KitchenPerformanceReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      departmentId: departmentId || undefined,
      productVariantId: variantId || undefined,
      hour: hour === '' ? undefined : Number(hour),
    }),
    [currentOuId, from, to, departmentId, variantId, hour]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await kitchenPerformanceReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Mutfak performans raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const departments = report?.byDepartment ?? [];
  const variants = report?.byVariant ?? [];

  const departmentOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Departmanlar' }];
    departments
      .filter((x): x is typeof x & { departmentId: string } => Boolean(x.departmentId))
      .forEach((x) => {
        opts.push({
          value: x.departmentId,
          label: x.departmentName || 'Atanmamış Departman',
        });
      });
    return opts;
  }, [departments]);

  const variantOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Ürün Varyantları' }];
    variants.forEach((x) => {
      opts.push({
        value: x.productVariantId,
        label: x.productVariantName || x.productVariantId.slice(0, 8),
      });
    });
    return opts;
  }, [variants]);

  const breakdownColumns: Column<{ name: string; metrics: DurationMetricsDto }>[] = [
    {
      key: 'name',
      title: 'Kırılım Adı',
      sortable: true,
      render: (r) => <span className="font-semibold text-slate-900">{r.name}</span>,
    },
    {
      key: 'count',
      title: 'İşlem Satırı',
      sortable: true,
      render: (r) => <span className="text-slate-700 font-medium">{r.metrics.lineCount}</span>,
    },
    {
      key: 'prep',
      title: 'Hazırlık Süresi (Fired → Ready)',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-amber-700">{formatMinutes(r.metrics.averagePrepMinutes)}</span>
      ),
    },
    {
      key: 'service',
      title: 'Servis Gecikmesi (Ready → Delivered)',
      sortable: true,
      render: (r) => (
        <span className="font-medium text-sky-700">
          {formatMinutes(r.metrics.averageServiceDelayMinutes)}
        </span>
      ),
    },
    {
      key: 'total',
      title: 'Toplam Süre',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-emerald-700">
          {formatMinutes(r.metrics.averageTotalMinutes)}
        </span>
      ),
    },
  ];

  const download = async () => {
    setExporting(true);
    try {
      const blob = await kitchenPerformanceReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mutfak-performansi-${from}-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToast({ message: 'CSV raporu başarıyla indirildi.', type: 'success' });
    } catch (e) {
      setToast({
        message: parseApiError(e, 'CSV dosyası indirilemedi.').message,
        type: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Mutfak Performansı" />;
  }

  const hasFacts = (report?.overall.lineCount ?? 0) > 0;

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
        icon={ChefHat}
        iconColor="text-amber-600"
        badgeBgClass="bg-amber-50"
        badgeBorderClass="border-amber-200"
        title="Mutfak Performansı"
        description="Fired (Sipariş), Ready (Hazır) ve Delivered (Teslim) zaman damgalarına göre hazırlık ve servis süreleri analizi."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || !hasFacts}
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
              options={departmentOptions}
              value={departmentId}
              onChange={setDepartmentId}
              placeholder="Tüm Departmanlar"
            />
          </div>
          <div className="w-48">
            <Select
              options={variantOptions}
              value={variantId}
              onChange={setVariantId}
              placeholder="Tüm Varyantlar"
            />
          </div>
          <div className="w-48">
            <Select
              options={HOUR_OPTIONS}
              value={hour}
              onChange={setHour}
              placeholder="Tüm Saatler"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-amber-600 hover:bg-amber-500 active:bg-amber-700 transition-all shadow-md shadow-amber-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {hasFacts && report ? (
        <>
          {/* KPI Metrics */}
          <StatsGrid columns={3}>
            <StatCard
              title="Ortalama Hazırlık Süresi"
              value={formatMinutes(report.overall.averagePrepMinutes)}
              subtitle={`Fired → Ready (${report.overall.lineCount} satır)`}
              icon={Flame}
              iconColor="text-amber-600"
              iconBgClass="bg-amber-50"
            />
            <StatCard
              title="Ortalama Servis Gecikmesi"
              value={formatMinutes(report.overall.averageServiceDelayMinutes)}
              subtitle="Ready → Delivered"
              icon={Utensils}
              iconColor="text-sky-600"
              iconBgClass="bg-sky-50"
            />
            <StatCard
              title="Ortalama Toplam Süre"
              value={formatMinutes(report.overall.averageTotalMinutes)}
              subtitle="Fired → Delivered"
              icon={Clock}
              iconColor="text-emerald-600"
              iconBgClass="bg-emerald-50"
            />
          </StatsGrid>

          {/* Threshold alert */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950 flex items-start gap-3 shadow-2xs">
            <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
            <div>
              <span className="font-bold">Hazırlık Süresi Eşiği: {report.prepTimeThresholdMinutes} dakika.</span>
              <p className="mt-0.5 text-xs text-amber-900">
                Bu değer sistem raporlama konfigürasyonundan gelir. Eşiği aşan siparişler aşağıda listelenmektedir.
              </p>
            </div>
          </div>

          {/* Tables Grid */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
                <ChefHat size={18} className="text-amber-600" />
                Departmana Göre Süreler
              </h2>
              <DataTable
                data={departments.map((x) => ({
                  name: x.departmentName || 'Atanmamış Departman',
                  metrics: x.metrics,
                }))}
                columns={breakdownColumns}
                keyExtractor={(r) => r.name}
                loading={loading}
                emptyText="Departman verisi bulunamadı."
              />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
                <Utensils size={18} className="text-sky-600" />
                Ürün Varyantına Göre Süreler
              </h2>
              <DataTable
                data={variants.map((x) => ({
                  name: x.productVariantName || x.productVariantId.slice(0, 8),
                  metrics: x.metrics,
                }))}
                columns={breakdownColumns}
                keyExtractor={(r) => r.name}
                loading={loading}
                emptyText="Ürün varyantı verisi bulunamadı."
              />
            </section>
          </div>

          {/* Hourly Breakdown */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
              <Clock size={18} className="text-indigo-600" />
              Saat Bazında Süreler
            </h2>
            <DataTable
              data={(report.byHour ?? []).map((x) => ({
                name: `${String(x.hour).padStart(2, '0')}:00`,
                metrics: x.metrics,
              }))}
              columns={breakdownColumns}
              keyExtractor={(r) => r.name}
              loading={loading}
              emptyText="Saatlik mutfak verisi bulunamadı."
            />
          </section>

          {/* Over Threshold List */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="text-rose-600" size={18} />
                <h2 className="font-bold text-slate-900">Hazırlık Eşiğini Aşan Satırlar</h2>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                {report.overThreshold.length} satır
              </span>
            </div>

            {report.overThreshold.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {report.overThreshold.map((line) => (
                  <div
                    key={`${line.orderId}-${line.productVariantId}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-slate-900">
                        {line.productVariantName || line.productVariantId.slice(0, 8)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        <Clock size={12} />
                        {formatMinutes(line.prepMinutes)}
                      </span>
                    </div>

                    <Link
                      to="/orders/$id"
                      params={{ id: line.orderId }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline"
                    >
                      <span>Adisyonu İncele</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-4 text-center">
                Seçili filtrelerde hazırlık süresi eşiğini aşan ürün satırı bulunamadı.
              </p>
            )}
          </section>
        </>
      ) : (
        !loading && (
          <EmptyState
            icon={ChefHat}
            title="Bu Dönem İçin Süre Verisi Yok"
            description="Fired, Ready ve Delivered damgalarının tamamı girilmemiş adisyon satırları için mutfak performansı hesaplanmaz."
          />
        )
      )}
    </div>
  );
};

export default KitchenPerformanceView;
