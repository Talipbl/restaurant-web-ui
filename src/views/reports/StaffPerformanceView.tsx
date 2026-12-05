import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Info, RefreshCw, Users, DollarSign, ShoppingBag, Award, Receipt } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { staffPerformanceReportService, type StaffPerformanceReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

export const StaffPerformanceView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [staffUserId, setStaffUserId] = useState('');
  const [report, setReport] = useState<StaffPerformanceReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      staffUserId: staffUserId.trim() || undefined,
    }),
    [currentOuId, from, to, staffUserId]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await staffPerformanceReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Personel performans raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const staffRows = report?.byStaff ?? [];

  const totals = useMemo(() => {
    return staffRows.reduce(
      (acc, r) => ({
        orders: acc.orders + (r.orderCount || 0),
        revenue: acc.revenue + (r.totalRevenue || 0),
        collected: acc.collected + (r.collectedPaymentAmount || 0),
        tip: acc.tip + (r.tipAmount || 0),
      }),
      { orders: 0, revenue: 0, collected: 0, tip: 0 }
    );
  }, [staffRows]);

  const download = async () => {
    setExporting(true);
    try {
      const blob = await staffPerformanceReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `personel-performansi-${from}-${to}.csv`;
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

  const columns: Column<StaffPerformanceReportDto['byStaff'][number]>[] = [
    {
      key: 'staff',
      title: 'Personel',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
            <Users size={16} />
          </div>
          <div>
            <span className="font-semibold text-slate-900">
              Personel ({r.staffUserId.slice(0, 8)})
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'orders',
      title: 'Adisyon Sayısı',
      sortable: true,
      render: (r) => <span className="font-semibold text-slate-800">{r.orderCount}</span>,
    },
    {
      key: 'revenue',
      title: 'Net Ciro',
      sortable: true,
      render: (r) => <span className="font-bold text-emerald-700">{formatMoney(r.totalRevenue)}</span>,
    },
    {
      key: 'avg',
      title: 'Ortalama Sepet',
      sortable: true,
      render: (r) => <span className="text-slate-700 font-medium">{formatMoney(r.averageOrderAmount)}</span>,
    },
    {
      key: 'discount',
      title: 'İndirim / İptal / İkram',
      render: (r) => (
        <div className="flex items-center gap-1.5 text-xs">
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
            %{r.discountRatio} ind.
          </span>
          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-medium">
            %{r.voidedRatio} iptal
          </span>
          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
            %{r.compRatio} ikram
          </span>
        </div>
      ),
    },
    {
      key: 'tips',
      title: 'Tahsilat / Bahşiş',
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{formatMoney(r.collectedPaymentAmount)}</div>
          <div className="text-emerald-600 font-medium">+{formatMoney(r.tipAmount)} bahşiş</div>
        </div>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Personel Performansı" />;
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
        icon={Users}
        iconColor="text-violet-600"
        badgeBgClass="bg-violet-50"
        badgeBorderClass="border-violet-200"
        title="Personel Performansı"
        description="Personel bazında satış cirosu, ortalama adisyon büyüklüğü, tahsilat ve bahşiş metrikleri."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || staffRows.length === 0}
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

      {/* Info Banner */}
      {report?.staffIdentityNote && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-sm text-sky-900 flex items-start gap-3 shadow-2xs">
          <Info className="mt-0.5 text-sky-600 shrink-0" size={18} />
          <div>
            <span className="font-semibold">Personel Eşleştirme Notu: </span>
            <span>{report.staffIdentityNote}</span>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Adisyon"
          value={totals.orders}
          icon={ShoppingBag}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Toplam Net Ciro"
          value={formatMoney(totals.revenue)}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Toplam Tahsilat"
          value={formatMoney(totals.collected)}
          icon={Receipt}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
        <StatCard
          title="Kayıtlı Bahşiş"
          value={formatMoney(totals.tip)}
          icon={Award}
          iconColor="text-violet-600"
          iconBgClass="bg-violet-50"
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
          <div className="w-full sm:w-60">
            <input
              type="text"
              placeholder="Personel ID / Kullanıcı adı..."
              value={staffUserId}
              onChange={(e) => setStaffUserId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void load()}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 active:bg-violet-700 transition-all shadow-md shadow-violet-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {/* Staff Performance Table */}
      <DataTable
        data={staffRows}
        columns={columns}
        keyExtractor={(r) => r.staffUserId}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Personel tablosunda ara..."
        emptyText="Seçilen tarih aralığında personel performans verisi bulunamadı."
      />
    </div>
  );
};

export default StaffPerformanceView;
