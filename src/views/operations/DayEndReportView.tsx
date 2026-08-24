import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileText, RefreshCw, RotateCcw, DollarSign, ShoppingBag, Wallet, CheckCircle2, ArrowRight } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Drawer from '../../components/common/Drawer';
import Toast from '../../components/common/Toast';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { dayEndReportService, type DayEndReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { usePermission } from '../../context/AbpContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatMoney = (value: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);

const formatDate = (date: Date) => date.toLocaleDateString('en-CA');

const BreakdownTable = ({
  title,
  items,
}: {
  title: string;
  items: Array<{ key?: string; departmentName?: string | null; amount: number }>;
}) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2">
    <h3 className="font-bold text-slate-900 text-xs tracking-wide uppercase">{title}</h3>
    <table className="w-full text-xs">
      <thead className="sr-only">
        <tr>
          <th>Tür</th>
          <th>Tutar</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {items.length ? (
          items.map((item, index) => (
            <tr key={`${item.key ?? item.departmentName}-${index}`}>
              <td className="py-2 text-slate-700 font-medium">
                {item.key ?? item.departmentName ?? 'Atanmamış'}
              </td>
              <td className="py-2 text-right font-bold text-slate-900">
                {formatMoney(item.amount)}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td className="py-2 text-slate-400 italic" colSpan={2}>
              Kayıt bulunmuyor.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </section>
);

export const DayEndReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const { isGranted } = usePermission();
  const today = new Date();
  const monthAgo = new Date();
  monthAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(monthAgo));
  const [to, setTo] = useState(formatDate(today));
  const [items, setItems] = useState<DayEndReportDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<DayEndReportDto | null>(null);
  const [regeneratingReport, setRegeneratingReport] = useState<DayEndReportDto | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const canRegenerate = isGranted('Shared.DayEndReports.Regenerate');

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      skipCount: 0,
      maxResultCount: 100,
    }),
    [currentOuId, from, to]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const result = await dayEndReportService.getList(input);
      setItems(result.items ?? []);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Gün sonu raporları alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const download = async (report: DayEndReportDto) => {
    try {
      const blob = await dayEndReportService.export(report.businessDayId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gun-sonu-z-raporu-${report.businessDate}.txt`;
      link.click();
      URL.revokeObjectURL(url);
      setToast({ message: 'Z raporu başarıyla indirildi.', type: 'success' });
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Rapor indirilemedi.').message,
        type: 'error',
      });
    }
  };

  const handleRegenerateConfirm = async () => {
    if (!regeneratingReport) return;
    setRegenerating(true);
    try {
      const updated = await dayEndReportService.regenerate(regeneratingReport.businessDayId);
      setItems((old) => old.map((item) => (item.id === regeneratingReport.id ? updated : item)));
      setSelected(updated);
      setRegeneratingReport(null);
      setToast({ message: 'Z raporu başarıyla yeniden üretildi.', type: 'success' });
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Rapor yeniden üretilemedi.').message,
        type: 'error',
      });
    } finally {
      setRegenerating(false);
    }
  };

  const totals = useMemo(() => {
    return items.reduce(
      (acc, r) => ({
        net: acc.net + (r.sales?.netRevenueExcludingVat || 0),
        orders: acc.orders + (r.sales?.orderCount || 0),
        cashDiff: acc.cashDiff + (r.cash?.totalCashDifference || 0),
      }),
      { net: 0, orders: 0, cashDiff: 0 }
    );
  }, [items]);

  const columns: Column<DayEndReportDto>[] = [
    {
      key: 'businessDate',
      title: 'İş Günü',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <FileText size={16} />
          </div>
          <span className="font-bold text-slate-900">{row.businessDate}</span>
        </div>
      ),
    },
    {
      key: 'net',
      title: 'Net Ciro (KDV Hariç)',
      sortable: true,
      render: (row) => (
        <span className="font-bold text-emerald-700">{formatMoney(row.sales.netRevenueExcludingVat)}</span>
      ),
    },
    {
      key: 'orderCount',
      title: 'Adisyon Sayısı',
      sortable: true,
      render: (row) => <span className="font-semibold text-slate-800">{row.sales.orderCount}</span>,
    },
    {
      key: 'cash',
      title: 'Kasa Mutabakat Farkı',
      sortable: true,
      render: (row) => (
        <span
          className={`font-semibold ${
            row.cash.totalCashDifference < -0.01
              ? 'text-rose-700 font-bold'
              : row.cash.totalCashDifference > 0.01
              ? 'text-amber-700 font-bold'
              : 'text-emerald-700'
          }`}
        >
          {formatMoney(row.cash.totalCashDifference)}
        </span>
      ),
    },
    {
      key: 'generatedAt',
      title: 'Snapshot & Üreten',
      render: (row) => (
        <div className="text-xs">
          <span className="text-slate-900 font-medium">
            {new Date(row.generatedAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
          </span>
          <span className="text-slate-500 block mt-0.5">
            {row.generatedByUserName || row.generatedByUserId.slice(0, 8)}
          </span>
        </div>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Gün Sonu Z Raporu" />;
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
        icon={FileText}
        iconColor="text-indigo-600"
        badgeBgClass="bg-indigo-50"
        badgeBorderClass="border-indigo-200"
        title="Gün Sonu Z Raporları"
        description="Kapanmış iş günlerinde otomatik üretilen resmi finansal snapshot raporları ve denetim kayıtları."
        actions={
          <div className="flex items-center gap-2.5">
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
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Z Raporu"
          value={items.length}
          icon={FileText}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
        <StatCard
          title="Toplam Net Ciro"
          value={formatMoney(totals.net)}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Toplam Adisyon"
          value={totals.orders}
          icon={ShoppingBag}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Kasa Farkı Toplamı"
          value={formatMoney(totals.cashDiff)}
          icon={Wallet}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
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
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition-all shadow-md shadow-indigo-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Henüz Z Raporu Bulunmuyor"
          description="Raporlar, iş günü kapatıldığında sistem tarafından otomatik oluşturulur. Kapanmış bir iş günü seçip tekrar deneyin."
        />
      ) : (
        <DataTable
          data={items}
          columns={columns}
          keyExtractor={(row) => row.id}
          loading={loading}
          onRetry={load}
          searchPlaceholder="Tarih veya ciro tablosunda ara..."
          emptyText="Seçili tarih aralığında Z raporu bulunamadı."
          actions={(row) => (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelected(row)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
              >
                <span>Detay</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                aria-label="Raporu İndir"
                title="Raporu İndir"
                onClick={() => void download(row)}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
              >
                <Download size={14} />
              </button>
            </div>
          )}
        />
      )}

      {/* Detail Drawer */}
      <Drawer
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={`Gün Sonu Z Raporu · ${selected?.businessDate}`}
        subtitle={`${selected?.regenerationCount ?? 0} kez yeniden üretildi`}
        icon={FileText}
        widthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            {selected && (
              <button
                type="button"
                onClick={() => void download(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-2xs"
              >
                <Download size={15} />
                <span>Metin Raporu İndir</span>
              </button>
            )}
            {canRegenerate && selected && (
              <button
                type="button"
                onClick={() => setRegeneratingReport(selected)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition-all shadow-md shadow-indigo-600/20"
              >
                <RotateCcw size={15} />
                <span>Yeniden Üret</span>
              </button>
            )}
          </div>
        }
      >
        {selected && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h3 className="font-bold text-slate-900 text-xs tracking-wide uppercase border-b border-slate-200 pb-2">
                Finansal Özet
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Net Ciro (KDV Hariç)</span>
                  <p className="font-bold text-emerald-700 text-sm mt-0.5">
                    {formatMoney(selected.sales.netRevenueExcludingVat)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Adisyon Sayısı</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {selected.sales.orderCount}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Brüt Ciro / KDV</span>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5">
                    {formatMoney(selected.sales.grossRevenue)} / {formatMoney(selected.sales.vatAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Kasa Farkı</span>
                  <p
                    className={`font-bold text-sm mt-0.5 ${
                      selected.cash.totalCashDifference < -0.01
                        ? 'text-rose-700 font-bold'
                        : selected.cash.totalCashDifference > 0.01
                        ? 'text-amber-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }`}
                  >
                    {formatMoney(selected.cash.totalCashDifference)}
                  </p>
                </div>
              </div>
            </section>

            <BreakdownTable title="Ödeme Türleri Dağılımı" items={selected.sales.paymentBreakdown} />
            <BreakdownTable title="Servis Türleri Dağılımı" items={selected.sales.serviceTypeBreakdown} />
            <BreakdownTable title="Departman Dağılımı" items={selected.operation.departmentBreakdown} />

            <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5 text-slate-600">
              <h3 className="font-bold text-slate-900 uppercase tracking-wide">Denetim Bilgisi</h3>
              <p>
                <strong>Oluşturan:</strong> {selected.generatedByUserName || selected.generatedByUserId} ·{' '}
                {new Date(selected.generatedAt).toLocaleString('tr-TR')}
              </p>
              {selected.regeneratedAt && (
                <p>
                  <strong>Son Yeniden Üreten:</strong> {selected.regeneratedByUserName || selected.regeneratedByUserId} ·{' '}
                  {new Date(selected.regeneratedAt).toLocaleString('tr-TR')}
                </p>
              )}
            </section>
          </div>
        )}
      </Drawer>

      {/* Confirm Regeneration Dialog */}
      {regeneratingReport && (
        <ConfirmDialog
          isOpen
          title="Z Raporunu Yeniden Üret"
          message={`${regeneratingReport.businessDate} tarihli gün sonu Z raporu sistemdeki güncel kayıtlarla yeniden hesaplanacaktır. Devam etmek istiyor musunuz?`}
          confirmText="Yeniden Üret"
          variant="warning"
          loading={regenerating}
          onConfirm={handleRegenerateConfirm}
          onClose={() => setRegeneratingReport(null)}
        />
      )}
    </div>
  );
};

export default DayEndReportView;
