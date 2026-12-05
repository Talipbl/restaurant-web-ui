import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Receipt, RefreshCw, ShoppingBag, DollarSign, Package, AlertCircle } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import { salesReportService, type SalesReportDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');

const SERVICE_TYPE_OPTIONS = [
  { value: '', label: 'Tüm Servis Türleri' },
  { value: '1', label: 'Masa Servisi' },
  { value: '2', label: 'Gel-Al (Takeout)' },
  { value: '3', label: 'Paket Servis (Delivery)' },
];

export const SalesReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [departmentId, setDepartmentId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [report, setReport] = useState<SalesReportDto | null>(null);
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
      serviceType: serviceType ? Number(serviceType) : undefined,
    }),
    [currentOuId, from, to, departmentId, variantId, serviceType]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await salesReportService.get(input);
      setReport(data);
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Satış raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = report?.byVariant ?? [];

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, x) => ({
        net: acc.net + (x.amounts?.netExcludingVatAmount || 0),
        gross: acc.gross + (x.amounts?.grossAmount || 0),
        qty: acc.qty + (x.amounts?.soldQuantity || 0),
        impact:
          acc.impact +
          (x.amounts?.compQuantity || 0) +
          (x.amounts?.wasteQuantity || 0) +
          (x.amounts?.voidedQuantity || 0),
      }),
      { net: 0, gross: 0, qty: 0, impact: 0 }
    );
  }, [rows]);

  const departmentOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Departmanlar' }];
    (report?.byDepartment ?? [])
      .filter((dept): dept is typeof dept & { departmentId: string } => Boolean(dept.departmentId))
      .forEach((dept) => {
        opts.push({
          value: dept.departmentId,
          label: dept.departmentName || 'Atanmamış Departman',
        });
      });
    return opts;
  }, [report]);

  const variantOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Ürün Varyantları' }];
    rows.forEach((v) => {
      opts.push({
        value: v.productVariantId,
        label: v.productVariantName || v.productVariantId.slice(0, 8),
      });
    });
    return opts;
  }, [rows]);

  const download = async () => {
    setExporting(true);
    try {
      const blob = await salesReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `satis-raporu-${from}-${to}.csv`;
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

  const columns: Column<SalesReportDto['byVariant'][number]>[] = [
    {
      key: 'name',
      title: 'Ürün Varyantı',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
            <Package size={15} />
          </div>
          <span className="font-semibold text-slate-900">
            {r.productVariantName || r.productVariantId.slice(0, 8)}
          </span>
        </div>
      ),
    },
    {
      key: 'qty',
      title: 'Satılan Adet',
      sortable: true,
      render: (r) => (
        <span className="font-medium text-slate-800">{r.amounts.soldQuantity}</span>
      ),
    },
    {
      key: 'gross',
      title: 'Brüt Ciro',
      sortable: true,
      render: (r) => (
        <span className="text-slate-600 font-medium">{formatMoney(r.amounts.grossAmount)}</span>
      ),
    },
    {
      key: 'net',
      title: 'Net Ciro (KDV Hariç)',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-emerald-700">{formatMoney(r.amounts.netExcludingVatAmount)}</span>
      ),
    },
    {
      key: 'impact',
      title: 'İptal / İkram / Zayi',
      render: (r) => {
        const total =
          r.amounts.voidedQuantity + r.amounts.compQuantity + r.amounts.wasteQuantity;
        return total > 0 ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            {total} adet
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        );
      },
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Satış Raporu" />;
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
        icon={Receipt}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Satış Raporu"
        description="Filtre kapsamındaki ürün varyantı, departman ve servis türlerine göre satış performansı."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || rows.length === 0}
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
      <StatsGrid columns={4}>
        <StatCard
          title="Net Ciro (KDV Hariç)"
          value={formatMoney(totals.net)}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Brüt Ciro"
          value={formatMoney(totals.gross)}
          icon={Receipt}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Satılan Toplam Adet"
          value={totals.qty}
          icon={ShoppingBag}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
        <StatCard
          title="İptal / İkram / Zayi"
          value={`${totals.impact} adet`}
          icon={AlertCircle}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
      </StatsGrid>

      {/* Filter Bar */}
      <div className="p-4.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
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
              placeholder="Tüm Ürünler"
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

      {/* Sales DataTable */}
      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(r) => r.productVariantId}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Ürün veya ciro tablosunda ara..."
        emptyText="Seçilen tarih ve filtre kriterlerinde satış kaydı bulunamadı."
      />
    </div>
  );
};

export default SalesReportView;
