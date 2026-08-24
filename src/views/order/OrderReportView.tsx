import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileText,
  RefreshCw,
  Clock,
  User,
  DollarSign,
  Receipt,
  Utensils,
  ArrowRight,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import Drawer from '../../components/common/Drawer';
import StatusBadge from '../../components/common/StatusBadge';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import { Select } from '../../components/common/Select';
import {
  orderReportService,
  type OpenOrderDto,
  type OrderReportDetailDto,
  type OrderReportListItemDto,
} from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatMoney = (value: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);

const formatDate = (date: Date) => date.toLocaleDateString('en-CA');

const STATUS_LABELS: Record<number, { label: string; status: 'active' | 'passive' | 'warning' }> = {
  1: { label: 'Açık', status: 'warning' },
  2: { label: 'Kapandı', status: 'active' },
  3: { label: 'İptal', status: 'passive' },
};

const SERVICE_LABELS: Record<number, string> = {
  1: 'Masa Servisi',
  2: 'Gel-Al (Takeout)',
  3: 'Paket Servis (Delivery)',
};

const CHANNEL_LABELS: Record<number, string> = {
  1: 'Mağaza İçi',
  2: 'Telefon Siparişi',
  3: 'Online Platform',
};

const PAYMENT_LABELS: Record<number, string> = {
  1: 'Nakit',
  2: 'Kredi/Banka Kartı',
  3: 'Yemek Kartı',
  4: 'Diğer',
};

const SERVICE_OPTIONS = [
  { value: '', label: 'Tüm Servis Türleri' },
  { value: '1', label: 'Masa Servisi' },
  { value: '2', label: 'Gel-Al (Takeout)' },
  { value: '3', label: 'Paket Servis (Delivery)' },
];

const CHANNEL_OPTIONS = [
  { value: '', label: 'Tüm Satış Kanalları' },
  { value: '1', label: 'Mağaza İçi' },
  { value: '2', label: 'Telefon Siparişi' },
  { value: '3', label: 'Online Platform' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'Tüm Durumlar' },
  { value: '1', label: 'Açık Adisyonlar' },
  { value: '2', label: 'Kapanmış Adisyonlar' },
  { value: '3', label: 'İptal Edilmiş Adisyonlar' },
];

export const OrderReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const past = new Date();
  past.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(past));
  const [to, setTo] = useState(formatDate(today));
  const [serviceType, setServiceType] = useState('');
  const [salesChannel, setSalesChannel] = useState('');
  const [status, setStatus] = useState('');

  const [orders, setOrders] = useState<OrderReportListItemDto[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<OrderReportDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      fromBusinessDate: from,
      toBusinessDate: to,
      organizationUnitId: currentOuId ?? undefined,
      serviceType: serviceType ? Number(serviceType) : undefined,
      salesChannel: salesChannel ? Number(salesChannel) : undefined,
      status: status ? Number(status) : undefined,
      skipCount: 0,
      maxResultCount: 100,
    }),
    [currentOuId, from, salesChannel, serviceType, status, to]
  );

  const openInput = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      serviceType: serviceType ? Number(serviceType) : undefined,
      salesChannel: salesChannel ? Number(salesChannel) : undefined,
    }),
    [currentOuId, salesChannel, serviceType]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const [report, open] = await Promise.all([
        orderReportService.getList(input),
        orderReportService.getOpen(openInput),
      ]);
      setOrders(report.items ?? []);
      setOpenOrders(open ?? []);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Adisyon raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected, openInput]);

  useEffect(() => {
    void load();
  }, [load]);

  const showDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const data = await orderReportService.getDetail(id);
      setDetail(data);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Adisyon detayı alınamadı.').message,
        type: 'error',
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const download = async () => {
    setExporting(true);
    try {
      const blob = await orderReportService.export(input);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `adisyon-raporu-${from}-${to}.csv`;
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

  const columns: Column<OrderReportListItemDto>[] = [
    {
      key: 'orderNumber',
      title: 'Adisyon No & Kanal',
      sortable: true,
      render: (row) => (
        <div>
          <strong className="text-slate-900 font-bold">{row.orderNumber}</strong>
          <p className="text-xs text-slate-500 mt-0.5">
            {SERVICE_LABELS[row.serviceType] || '—'} · {CHANNEL_LABELS[row.salesChannel] || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'tableNumber',
      title: 'Masa / Alan',
      sortable: true,
      render: (row) => (
        <span className="font-semibold text-slate-800">
          {row.tableNumber ? `Masa ${row.tableNumber}` : 'Gel-Al / Paket'}
        </span>
      ),
    },
    {
      key: 'status',
      title: 'Durum',
      render: (row) => {
        const info = STATUS_LABELS[row.status] || { label: 'Bilinmiyor', status: 'passive' };
        return <StatusBadge status={info.status} label={info.label} />;
      },
    },
    {
      key: 'openedAt',
      title: 'Açılış / Kapanış Zamanı',
      render: (row) => (
        <div className="text-xs">
          <span className="text-slate-900 font-medium">
            {new Date(row.openedAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
          </span>
          <span className="text-slate-500 block mt-0.5">
            {row.closedAt
              ? new Date(row.closedAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
              : 'Halen Açık'}
          </span>
        </div>
      ),
    },
    {
      key: 'netAmount',
      title: 'Net Tutar',
      sortable: true,
      render: (row) => <strong className="text-emerald-700 font-bold">{formatMoney(row.netAmount)}</strong>,
    },
    {
      key: 'paymentBreakdown',
      title: 'Tahsilat Kırılımı',
      render: (row) => {
        const entries = Object.entries(row.paymentBreakdown ?? {});
        return entries.length > 0 ? (
          <div className="flex flex-wrap gap-1 text-xs">
            {entries.map(([type, amount]) => (
              <span
                key={type}
                className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium"
              >
                {PAYMENT_LABELS[Number(type)] || 'Ödeme'}: {formatMoney(amount)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        );
      },
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Adisyon Denetim Raporu" />;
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
        iconColor="text-sky-600"
        badgeBgClass="bg-sky-50"
        badgeBorderClass="border-sky-200"
        title="Adisyon Denetim Raporu"
        description="Tarihsel ve anlık açık adisyonların ürün satırları, servis türleri ve tahsilat detayları."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || orders.length === 0}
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
              options={SERVICE_OPTIONS}
              value={serviceType}
              onChange={setServiceType}
              placeholder="Tüm Servis Türleri"
            />
          </div>
          <div className="w-48">
            <Select
              options={CHANNEL_OPTIONS}
              value={salesChannel}
              onChange={setSalesChannel}
              placeholder="Tüm Kanallar"
            />
          </div>
          <div className="w-48">
            <Select
              options={STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              placeholder="Tüm Durumlar"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition-all shadow-md shadow-sky-600/20 w-full sm:w-auto justify-center"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          <span>Filtrele</span>
        </button>
      </div>

      {/* Live Open Orders Section */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Clock size={18} className="text-amber-600" />
              <span>Anlık Açık Adisyonlar</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Şubede şu anda açık bulunan adisyonların açık kalma süresi ve anlık tutarları
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            {openOrders.length} açık adisyon
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {openOrders.length > 0 ? (
            openOrders.map((order) => (
              <button
                type="button"
                key={order.id}
                onClick={() => void showDetail(order.id)}
                className={`w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between text-left transition-colors gap-3 ${
                  order.isLongOpen ? 'bg-amber-50/70 hover:bg-amber-100/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2.5 rounded-xl ${
                      order.isLongOpen
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Utensils size={18} />
                  </div>
                  <div>
                    <strong className="text-slate-900 text-sm">
                      {order.tableNumber ? `Masa ${order.tableNumber}` : order.orderNumber}
                    </strong>
                    <p className="text-xs text-slate-500 mt-0.5">
                      No: {order.orderNumber} · {SERVICE_LABELS[order.serviceType] || '—'} ·{' '}
                      <span className="font-semibold text-slate-700">{order.elapsedMinutes} dakika açık</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Sorumlu: {order.openedByUserId ? `Personel (${order.openedByUserId.slice(0, 8)})` : '—'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-auto">
                  <strong className="text-base font-bold text-slate-900">
                    {formatMoney(order.currentAmount)}
                  </strong>
                  {order.isLongOpen ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      <AlertTriangle size={13} />
                      Uzun Açık
                    </span>
                  ) : (
                    <StatusBadge status="warning" label="Açık" />
                  )}
                </div>
              </button>
            ))
          ) : (
            <p className="p-8 text-center text-sm text-slate-500">
              Şu anda açık adisyon bulunmuyor.
            </p>
          )}
        </div>
      </section>

      {/* Historical Orders DataTable */}
      <DataTable
        data={orders}
        columns={columns}
        keyExtractor={(row) => row.id}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Adisyon veya masa tablosunda ara..."
        emptyText="Seçili aralıkta adisyon kaydı bulunamadı."
        actions={(row) => (
          <button
            type="button"
            onClick={() => void showDetail(row.id)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
          >
            <span>Detay</span>
            <ArrowRight size={13} />
          </button>
        )}
      />

      {/* Order Detail Drawer */}
      <Drawer
        isOpen={!!detail}
        onClose={() => setDetail(null)}
        title={`Adisyon Detayı · ${detail?.orderNumber || ''}`}
        subtitle={
          detail?.tableNumber
            ? `Masa ${detail.tableNumber}`
            : SERVICE_LABELS[detail?.serviceType ?? 1] || 'Sipariş'
        }
        icon={Receipt}
        widthClass="max-w-2xl"
      >
        {detail && (
          <div className="space-y-6">
            {/* Financial Overview */}
            <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h3 className="font-bold text-slate-900 text-xs tracking-wide uppercase border-b border-slate-200 pb-2">
                Adisyon Bilgileri
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Durum</span>
                  <div className="mt-1">
                    <StatusBadge
                      status={STATUS_LABELS[detail.status]?.status ?? 'passive'}
                      label={STATUS_LABELS[detail.status]?.label ?? 'Bilinmiyor'}
                    />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Toplam Tutar</span>
                  <p className="font-bold text-emerald-700 text-sm mt-0.5">
                    {formatMoney(detail.totalAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Vergi Tutarı</span>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5">
                    {formatMoney(detail.totalTaxAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Açan Kullanıcı</span>
                  <p className="font-semibold text-slate-800 text-xs mt-0.5">
                    {detail.openedByUserId ? `Personel (${detail.openedByUserId.slice(0, 8)})` : '—'}
                  </p>
                </div>
              </div>
            </section>

            {/* Order Lines */}
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Ürün Satırları</h3>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                {detail.lines.map((line) => (
                  <div key={line.id} className="p-3.5 text-xs flex justify-between items-start gap-4">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {line.productName || line.name || 'Ürün'}
                        <span className="text-slate-500 font-normal ml-2">× {line.quantity}</span>
                      </div>
                      {line.selectedModifiers?.length ? (
                        <p className="text-slate-500 mt-1 text-[11px]">
                          Seçenekler: {line.selectedModifiers.map((m) => m.name).join(', ')}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                      {formatMoney(line.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Payments */}
            <section className="space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Tahsilat Kayıtları</h3>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                {detail.payments.length > 0 ? (
                  detail.payments.map((p) => (
                    <div key={p.id} className="p-3.5 text-xs flex justify-between items-center">
                      <span className="font-medium text-slate-800">
                        {PAYMENT_LABELS[p.type] || 'Diğer Ödeme Yöntemi'}
                      </span>
                      <span className="font-bold text-emerald-700 text-sm">
                        {formatMoney(p.amount)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="p-4 text-center text-slate-500 text-xs">
                    Bu adisyona ait tahsilat kaydı bulunamadı.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default OrderReportView;
