import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Scale,
  TrendingUp,
  TrendingDown,
  User,
  Clock,
  Banknote,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import Drawer from '../../components/common/Drawer';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import { Select } from '../../components/common/Select';
import {
  cashSessionService,
  type CashierComparisonDto,
  type CashMovementDto,
  type CashSessionReportItemDto,
  type GetCashSessionReportInput,
} from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatMoney = (value: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);

const formatDate = (date: Date) => date.toLocaleDateString('en-CA');

const formatDuration = (openedAt: string, closedAt?: string | null) => {
  if (!closedAt) return 'Halen Açık';
  const minutes = Math.max(
    0,
    Math.round((new Date(closedAt).getTime() - new Date(openedAt).getTime()) / 60000)
  );
  return `${Math.floor(minutes / 60)} sa ${minutes % 60} dk`;
};

const getDifferenceInfo = (difference: number) => {
  if (difference < -0.01) {
    return { label: 'Kasa Açığı', className: 'text-rose-700 font-bold', bgClass: 'bg-rose-50 border-rose-200 text-rose-700', Icon: AlertTriangle };
  }
  if (difference > 0.01) {
    return { label: 'Kasa Fazlası', className: 'text-amber-700 font-bold', bgClass: 'bg-amber-50 border-amber-200 text-amber-700', Icon: TrendingUp };
  }
  return { label: 'Tam Denk', className: 'text-emerald-700 font-bold', bgClass: 'bg-emerald-50 border-emerald-200 text-emerald-700', Icon: CheckCircle2 };
};

export const CashSessionReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [cashierUserId, setCashierUserId] = useState('');
  const [items, setItems] = useState<CashSessionReportItemDto[]>([]);
  const [comparison, setComparison] = useState<CashierComparisonDto[]>([]);
  const [selected, setSelected] = useState<CashSessionReportItemDto | null>(null);
  const [movements, setMovements] = useState<CashMovementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo<GetCashSessionReportInput>(
    () => ({
      fromBusinessDate: from,
      toBusinessDate: to,
      organizationUnitId: currentOuId ?? undefined,
      cashierUserId: cashierUserId || undefined,
      skipCount: 0,
      maxResultCount: 100,
    }),
    [cashierUserId, currentOuId, from, to]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const [report, cashiers] = await Promise.all([
        cashSessionService.getReport(input),
        cashSessionService.getCashierComparison(input),
      ]);
      setItems(report.items ?? []);
      setComparison(cashiers ?? []);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Kasa mutabakat raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const cashierOptions = useMemo(() => {
    const all = new Map<string, string>();
    [...items, ...comparison].forEach((item) =>
      all.set(item.cashierUserId, item.cashierDisplayName || item.cashierUserId.slice(0, 8))
    );
    const opts = [{ value: '', label: 'Tüm Kasiyerler' }];
    all.forEach((name, id) => {
      opts.push({ value: id, label: name });
    });
    return opts;
  }, [comparison, items]);

  const download = async () => {
    setExporting(true);
    try {
      const blob = await cashSessionService.exportReport(input);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kasa-mutabakat-${from}-${to}.csv`;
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

  const showDetail = async (row: CashSessionReportItemDto) => {
    setSelected(row);
    setDetailLoading(true);
    try {
      const data = await cashSessionService.getMovements(row.id);
      setMovements(data);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Oturum hareketleri alınamadı.').message,
        type: 'error',
      });
      setMovements([]);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns: Column<CashSessionReportItemDto>[] = [
    {
      key: 'cashierDisplayName',
      title: 'Kasiyer',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
            <User size={16} />
          </div>
          <div>
            <span className="font-semibold text-slate-900">
              {row.cashierDisplayName || `Kasiyer (${row.cashierUserId.slice(0, 8)})`}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'openedAt',
      title: 'Oturum Zamanı & Süre',
      render: (row) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">
            {new Date(row.openedAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
          </div>
          <div className="text-slate-500 mt-0.5">
            {formatDuration(row.openedAt, row.closedAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'expectedCash',
      title: 'Beklenen Nakit',
      sortable: true,
      render: (row) => <span className="font-semibold text-slate-800">{formatMoney(row.expectedCash)}</span>,
    },
    {
      key: 'countedCash',
      title: 'Sayılan Nakit',
      sortable: true,
      render: (row) => <span className="font-semibold text-slate-900">{formatMoney(row.countedCash)}</span>,
    },
    {
      key: 'difference',
      title: 'Mutabakat Farkı',
      sortable: true,
      render: (row) => {
        const info = getDifferenceInfo(row.difference);
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${info.bgClass}`}
          >
            <info.Icon size={13} aria-hidden="true" />
            <span>{formatMoney(row.difference)}</span>
          </span>
        );
      },
    },
    {
      key: 'paymentBreakdown',
      title: 'Kasa Giriş / Çıkış Kırılımı',
      render: (row) => (
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-slate-600">
          <span>Nakit Satış: <strong>{formatMoney(row.paymentBreakdown?.cashAmount || 0)}</strong></span>
          <span>Kart Satış: <strong>{formatMoney(row.paymentBreakdown?.cardAmount || 0)}</strong></span>
          <span>Ek Giriş: <strong>{formatMoney(row.paymentBreakdown?.cashInMovementsTotal || 0)}</strong></span>
          <span>Ek Çıkış: <strong>{formatMoney(row.paymentBreakdown?.cashOutMovementsTotal || 0)}</strong></span>
        </div>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Kasa Mutabakat Raporu" />;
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
        icon={FileSpreadsheet}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Kasa Mutabakat Raporu"
        description="Kapanmış kasa oturumlarını, fiili nakit sayımlarını ve kasiyer bazlı mutabakat eğilimlerini inceleyin."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || items.length === 0}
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
              options={cashierOptions}
              value={cashierUserId}
              onChange={setCashierUserId}
              placeholder="Tüm Kasiyerler"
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

      {/* Cashier Comparison Summary Cards */}
      {comparison.length > 0 && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {comparison.map((item) => (
            <article
              key={item.cashierUserId}
              className={`rounded-2xl border p-5 transition-all shadow-2xs ${
                item.isSystematicShortfall
                  ? 'border-rose-300 bg-rose-50/70 shadow-rose-100'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2.5 rounded-xl ${
                      item.isSystematicShortfall
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <User size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      {item.cashierDisplayName || `Kasiyer (${item.cashierUserId.slice(0, 8)})`}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.sessionCount} kapalı oturum · {item.negativeSessionCount} açık
                    </p>
                  </div>
                </div>

                {item.isSystematicShortfall ? (
                  <span
                    className="p-1 rounded-full bg-rose-100 text-rose-700"
                    title="Sistematik Kasa Açığı Uyarısı"
                  >
                    <AlertTriangle size={18} />
                  </span>
                ) : (
                  <span
                    className="p-1 rounded-full bg-emerald-100 text-emerald-700"
                    title="Normal Mutabakat"
                  >
                    <CheckCircle2 size={18} />
                  </span>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Ortalama Fark:</span>
                  <strong
                    className={
                      item.averageDifference < -0.01
                        ? 'text-rose-700 font-bold'
                        : item.averageDifference > 0.01
                        ? 'text-amber-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }
                  >
                    {formatMoney(item.averageDifference)}
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Toplam Mutabakat Farkı:</span>
                  <strong className="text-slate-900 font-bold">
                    {formatMoney(item.totalDifference)}
                  </strong>
                </div>
              </div>

              {item.isSystematicShortfall && (
                <p className="mt-3 text-xs font-semibold text-rose-800 bg-rose-100/70 p-2 rounded-xl">
                  * Birden fazla oturumda düzenli açık kaydedildi; idari kontrol önerilir.
                </p>
              )}
            </article>
          ))}
        </section>
      )}

      {/* Session DataTable */}
      <DataTable
        data={items}
        columns={columns}
        keyExtractor={(row) => row.id}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Kasiyer veya oturum tablosunda ara..."
        emptyText="Seçili tarih aralığında kapanmış kasa oturumu bulunamadı."
        actions={(row) => (
          <button
            type="button"
            onClick={() => void showDetail(row)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
          >
            <span>Detay</span>
            <ArrowRight size={13} />
          </button>
        )}
      />

      {/* Detail Drawer */}
      <Drawer
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Kasa Oturumu Detayı"
        subtitle={selected?.cashierDisplayName || selected?.cashierUserId}
        icon={Scale}
        widthClass="max-w-xl"
      >
        {selected && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                Mutabakat Özeti
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Açılış Florası</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {formatMoney(selected.openingFloat)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Beklenen Nakit</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {formatMoney(selected.expectedCash)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Sayılan Nakit</span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {formatMoney(selected.countedCash)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Kasa Farkı</span>
                  <p
                    className={`font-bold text-sm mt-0.5 ${
                      getDifferenceInfo(selected.difference).className
                    }`}
                  >
                    {getDifferenceInfo(selected.difference).label}: {formatMoney(selected.difference)}
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Oturum Nakit Hareketleri</h3>
              {detailLoading ? (
                <p className="text-xs text-slate-500 py-4 text-center">Yükleniyor…</p>
              ) : movements.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-xl">
                  Bu oturumda ek nakit hareketi kaydedilmemiştir.
                </p>
              ) : (
                <div className="space-y-2">
                  {movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs border border-slate-200"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{m.description || 'Nakit Hareketi'}</p>
                        <p className="text-slate-500 mt-0.5">
                          {new Date(m.creationTime).toLocaleString('tr-TR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>
                      <span className="font-bold text-slate-900 text-sm">{formatMoney(m.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default CashSessionReportView;
