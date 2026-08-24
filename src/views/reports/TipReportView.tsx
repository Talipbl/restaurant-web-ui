import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, Download, RefreshCw, DollarSign, Users, Clock, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import { tipReportService, type TipReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

const PAYMENT_TYPE_MAP: Record<number, string> = {
  1: 'Nakit Ödeme',
  2: 'Kredi / Banka Kartı',
  3: 'Yemek Kartı / Çeki',
  4: 'Diğer',
};

const getStaffName = (id?: string) => (id ? `Personel (${id.slice(0, 8)})` : 'Bilinmiyor');

const HOUR_OPTIONS = [
  { value: '', label: 'Tüm Saatler (Vardiya Ekseni)' },
  ...Array.from({ length: 24 }, (_, v) => ({
    value: String(v),
    label: `${String(v).padStart(2, '0')}:00 - ${String(v).padStart(2, '0')}:59`,
  })),
];

export const TipReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [staffUserId, setStaffUserId] = useState('');
  const [hour, setHour] = useState('');
  const [report, setReport] = useState<TipReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      staffUserId: staffUserId || undefined,
      hour: hour === '' ? undefined : Number(hour),
    }),
    [currentOuId, from, to, staffUserId, hour]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await tipReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Bahşiş raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const staffOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Tahsilat Personeli' }];
    (report?.byStaff ?? [])
      .filter((x): x is typeof x & { staffUserId: string } => Boolean(x.staffUserId))
      .forEach((x) => {
        opts.push({
          value: x.staffUserId,
          label: getStaffName(x.staffUserId),
        });
      });
    return opts;
  }, [report]);

  const download = async () => {
    setExporting(true);
    try {
      const blob = await tipReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bahsis-raporu-${from}-${to}.csv`;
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

  const byPaymentColumns: Column<TipReportDto['byPaymentType'][number]>[] = [
    {
      key: 'type',
      title: 'Ödeme Tipi',
      render: (r) => (
        <span className="font-semibold text-slate-900">
          {PAYMENT_TYPE_MAP[r.paymentType] || 'Diğer'}
        </span>
      ),
    },
    {
      key: 'count',
      title: 'Ödeme Adedi',
      render: (r) => <span className="text-slate-700 font-medium">{r.paymentCount}</span>,
    },
    {
      key: 'tip',
      title: 'Bahşiş Tutarı',
      render: (r) => <span className="font-bold text-emerald-700">{formatMoney(r.tipAmount)}</span>,
    },
  ];

  const byStaffColumns: Column<TipReportDto['byStaff'][number]>[] = [
    {
      key: 'staff',
      title: 'Tahsilatı Alan Personel',
      render: (r) => (
        <span className="font-semibold text-slate-900">{getStaffName(r.staffUserId)}</span>
      ),
    },
    {
      key: 'count',
      title: 'Ödeme Adedi',
      render: (r) => <span className="text-slate-700 font-medium">{r.paymentCount}</span>,
    },
    {
      key: 'tip',
      title: 'Bahşiş Tutarı',
      render: (r) => <span className="font-bold text-emerald-700">{formatMoney(r.tipAmount)}</span>,
    },
  ];

  const byHourColumns: Column<TipReportDto['byHour'][number]>[] = [
    {
      key: 'hour',
      title: 'Saat Dilimi',
      render: (r) => (
        <span className="font-medium text-slate-800">
          {String(r.hour).padStart(2, '0')}:00 - {String(r.hour).padStart(2, '0')}:59
        </span>
      ),
    },
    {
      key: 'tip',
      title: 'Bahşiş Tutarı',
      render: (r) => <span className="font-bold text-emerald-700">{formatMoney(r.tipAmount)}</span>,
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Bahşiş Raporu" />;
  }

  const hasTipData = (report?.totalTipAmount ?? 0) > 0;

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
        icon={Banknote}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Bahşiş Raporu"
        description="Tahsil edilen bahşişlerin ödeme türü, tahsilatı alan personel ve saatlik dağılım analizi."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || !hasTipData}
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
          <div className="w-52">
            <Select
              options={staffOptions}
              value={staffUserId}
              onChange={setStaffUserId}
              placeholder="Tüm Personeller"
            />
          </div>
          <div className="w-60">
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
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {hasTipData && report ? (
        <>
          {/* KPI Cards */}
          <StatsGrid columns={4}>
            <StatCard
              title="Toplam Bahşiş Tutarı"
              value={formatMoney(report.totalTipAmount)}
              icon={Banknote}
              iconColor="text-emerald-600"
              iconBgClass="bg-emerald-50"
            />
            <StatCard
              title="Toplam Ciro"
              value={formatMoney(report.totalRevenue)}
              icon={DollarSign}
              iconColor="text-sky-600"
              iconBgClass="bg-sky-50"
            />
            <StatCard
              title="Bahşiş / Ciro Oranı"
              value={`%${report.tipToRevenueRatioPercent}`}
              icon={CheckCircle2}
              iconColor="text-indigo-600"
              iconBgClass="bg-indigo-50"
            />
            <StatCard
              title="Nakit Bahşiş"
              value={formatMoney(report.cashTipAmount)}
              icon={Banknote}
              iconColor="text-amber-600"
              iconBgClass="bg-amber-50"
            />
          </StatsGrid>

          {/* Cash Register & Scope Notices */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={`rounded-2xl border p-4 text-sm flex items-start gap-3 shadow-2xs ${
                report.cashTipCountsTowardCashRegister
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              {report.cashTipCountsTowardCashRegister ? (
                <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={18} />
              ) : (
                <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={18} />
              )}
              <div>
                <span className="font-bold">
                  {report.cashTipCountsTowardCashRegister
                    ? 'Nakit bahşiş kasaya dahildir.'
                    : 'Nakit bahşiş kasaya dahil değildir.'}
                </span>
                <p className="mt-0.5 text-xs">
                  {report.cashTipCountsTowardCashRegister
                    ? 'Kasa mutabakatında nakit bahşiş tutarı beklenen tutara eklenir.'
                    : 'Kasa mutabakatında nakit bahşiş tutarı hariç tutulur.'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 flex items-start gap-3 shadow-2xs">
              <Info className="text-slate-500 shrink-0 mt-0.5" size={18} />
              <div>
                <span className="font-bold text-slate-900">Kapsam Notu:</span>
                <p className="mt-0.5 text-xs text-slate-600">
                  Bu ekran tahsil edilen bahşişleri ölçer. Bahşiş dağıtımı veya havuz (pool) hesabı bu raporun kapsamı dışındadır.
                </p>
              </div>
            </div>
          </div>

          {/* Breakdowns Grid */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
                <Banknote size={18} className="text-emerald-600" />
                Ödeme Tipine Göre Bahşiş
              </h2>
              <DataTable
                data={report.byPaymentType}
                columns={byPaymentColumns}
                keyExtractor={(r) => String(r.paymentType)}
                loading={loading}
                emptyText="Bahşişli ödeme bulunamadı."
              />
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
                <Users size={18} className="text-violet-600" />
                Tahsilatı Alan Personele Göre
              </h2>
              <DataTable
                data={report.byStaff}
                columns={byStaffColumns}
                keyExtractor={(r) => r.staffUserId || 'unknown'}
                loading={loading}
                emptyText="Personel bazında bahşiş kaydı bulunamadı."
              />
            </section>
          </div>

          {/* Hourly Breakdown */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
              <Clock size={18} className="text-sky-600" />
              Saat / Vardiya Eksenine Göre Bahşiş
            </h2>
            <DataTable
              data={report.byHour}
              columns={byHourColumns}
              keyExtractor={(r) => String(r.hour)}
              loading={loading}
              emptyText="Saatlik bahşiş kaydı bulunamadı."
            />
          </section>
        </>
      ) : (
        !loading && (
          <EmptyState
            icon={Banknote}
            title="Seçili Filtrelerde Bahşiş Verisi Yok"
            description="Bahşiş dağıtımı veya havuz hesabı için tahmin üretilmez; bu rapor yalnız kaydedilmiş tahsilatları gösterir."
          />
        )
      )}
    </div>
  );
};

export default TipReportView;
