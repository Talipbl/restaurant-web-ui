import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Table2, Clock, AlertTriangle, TrendingUp, Layers } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { tableService, tableTurnoverReportService, type TableTurnoverReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

export const TableEfficiencyView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [tableId, setTableId] = useState('');
  const [zone, setZone] = useState('');
  const [report, setReport] = useState<TableTurnoverReportDto | null>(null);
  const [tables, setTables] = useState<Array<{ id: string; tableNumber: string; zoneName?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      tableId: tableId || undefined,
      zone: zone.trim() || undefined,
    }),
    [currentOuId, from, to, tableId, zone]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await tableTurnoverReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Masa verimlilik raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isBranchSelected) return;
    void tableService
      .getList()
      .then((data: any) => {
        const list = Array.isArray(data) ? data : data?.items || [];
        setTables(
          list.map((t: any) => ({
            id: t.id,
            tableNumber: t.tableNumber || t.number || '',
            zoneName: t.zoneName || t.zone || '',
          }))
        );
      })
      .catch(() => {});
  }, [isBranchSelected]);

  const tableRows = report?.byTable ?? [];

  const tableOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Masalar' }];
    tables.forEach((t) => {
      opts.push({
        value: t.id,
        label: t.zoneName ? `Masa ${t.tableNumber} (${t.zoneName})` : `Masa ${t.tableNumber}`,
      });
    });
    return opts;
  }, [tables]);

  const download = async () => {
    setExporting(true);
    try {
      const blob = await tableTurnoverReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `masa-verimliligi-${from}-${to}.csv`;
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

  const columns: Column<TableTurnoverReportDto['byTable'][number]>[] = [
    {
      key: 'table',
      title: 'Masa / Bölge',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
            <Table2 size={16} />
          </div>
          <div>
            <span className="font-bold text-slate-900">Masa {r.tableNumber}</span>
            <span className="text-xs text-slate-500 block">
              {r.zone || 'Bölge Belirtilmemiş'}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'orders',
      title: 'Devir (Adisyon)',
      sortable: true,
      render: (r) => <span className="font-semibold text-slate-800">{r.orderCount} kez</span>,
    },
    {
      key: 'avg',
      title: 'Ortalama Oturum',
      sortable: true,
      render: (r) => (
        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
          <Clock size={13} className="text-slate-400" />
          {r.averageSessionMinutes} dk
        </span>
      ),
    },
    {
      key: 'occ',
      title: 'Doluluk Oranı',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="w-16 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, r.occupancyRatePercent))}%` }}
            />
          </div>
          <span className="text-xs font-bold text-slate-800">%{r.occupancyRatePercent}</span>
        </div>
      ),
    },
    {
      key: 'revenue',
      title: 'Toplam Ciro',
      sortable: true,
      render: (r) => <span className="font-bold text-emerald-700">{formatMoney(r.revenue)}</span>,
    },
    {
      key: 'outlier',
      title: 'Uzun / Açık',
      render: (r) => (
        <div className="text-xs">
          <span className="font-medium text-amber-700">{r.outlierSessionCount} uzun</span>
          <span className="text-slate-400 mx-1">·</span>
          <span className="font-medium text-sky-700">{r.stillOpenSessionCount} açık</span>
        </div>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Masa Verimliliği" />;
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
        icon={Table2}
        iconColor="text-amber-600"
        badgeBgClass="bg-amber-50"
        badgeBorderClass="border-amber-200"
        title="Masa Verimliliği Raporu"
        description="Masa devir hızı, ortalama oturum süresi, doluluk oranı ve uzun açık kalan adisyon analizi."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || tableRows.length === 0}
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

      {/* KPI Cards */}
      <StatsGrid columns={3}>
        <StatCard
          title="Halen Açık Oturumlar"
          value={report?.stillOpenSessionCount ?? 0}
          icon={Clock}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Aşırı Uzun Oturumlar"
          value={report?.outlierSessions?.length ?? 0}
          icon={AlertTriangle}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title="Analiz Edilen Masa Sayısı"
          value={tableRows.length}
          icon={Layers}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
      </StatsGrid>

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
              options={tableOptions}
              value={tableId}
              onChange={setTableId}
              placeholder="Tüm Masalar"
            />
          </div>
          <div className="w-full sm:w-44">
            <input
              type="text"
              placeholder="Bölge adı..."
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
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

      {/* Table Efficiency DataTable */}
      <DataTable
        data={tableRows}
        columns={columns}
        keyExtractor={(r) => r.tableId}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Masa tablosunda ara..."
        emptyText="Seçilen tarih ve filtre kriterlerinde masa verisi bulunamadı."
      />

      {/* Outlier Long Sessions Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="text-amber-600" size={18} />
            <h2 className="font-bold text-slate-900">Aşırı Uzun Kapalı Oturumlar</h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {report?.outlierSessions?.length ?? 0} adet tespit edildi
          </span>
        </div>

        {report?.outlierSessions && report.outlierSessions.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {report.outlierSessions.map((s) => (
              <div
                key={s.orderId}
                className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2 text-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-amber-50 text-amber-700 font-bold text-xs">
                    Masa {s.tableNumber}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">{s.orderNumber}</span>
                    <span className="text-xs text-slate-500 block">
                      {s.zone || 'Bölge Belirtilmemiş'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-auto">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    <Clock size={12} />
                    {s.sessionMinutes} dakika
                  </span>
                  <span className="font-bold text-emerald-700 text-sm">
                    {formatMoney(s.revenue)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-4 text-center">
            Seçili aralıkta aşırı uzun süren kapalı oturum bulunmuyor.
          </p>
        )}
      </section>
    </div>
  );
};

export default TableEfficiencyView;
