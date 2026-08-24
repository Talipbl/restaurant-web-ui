import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Tag, DollarSign, Percent, ShoppingBag, TrendingUp } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import Toast from '../../components/common/Toast';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Select } from '../../components/common/Select';
import { TouchDatePicker } from '../../components/common/TouchDateTimePicker';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import {
  campaignUsageReportService,
  type CampaignFinancialsDto,
  type CampaignUsageReportDto,
} from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatDate = (d: Date) => d.toLocaleDateString('en-CA');
const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

const SALES_CHANNEL_OPTIONS = [
  { value: '', label: 'Tüm Kanallar' },
  { value: '1', label: 'Masa Servisi' },
  { value: '2', label: 'Gel-Al (Takeout)' },
  { value: '3', label: 'Paket Servis (Delivery)' },
];

const EMPTY_FINANCIALS: CampaignFinancialsDto = {
  lineCount: 0,
  discountAmount: 0,
  netRevenueExcludingVat: 0,
  cost: 0,
  marginPercent: 0,
};

const sumFinancials = (items: CampaignUsageReportDto['campaigns']): CampaignFinancialsDto => {
  const r = items.reduce(
    (acc, x) => ({
      lineCount: acc.lineCount + (x.financials.lineCount || 0),
      discountAmount: acc.discountAmount + (x.financials.discountAmount || 0),
      netRevenueExcludingVat: acc.netRevenueExcludingVat + (x.financials.netRevenueExcludingVat || 0),
      cost: acc.cost + (x.financials.cost || 0),
    }),
    { lineCount: 0, discountAmount: 0, netRevenueExcludingVat: 0, cost: 0 }
  );

  const margin = r.netRevenueExcludingVat
    ? Math.round(((r.netRevenueExcludingVat - r.cost) / r.netRevenueExcludingVat) * 10000) / 100
    : 0;

  return { ...r, marginPercent: margin };
};

export const CampaignUsageReportView: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const today = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(today.getDate() - 30);

  const [from, setFrom] = useState(formatDate(thirtyDaysAgo));
  const [to, setTo] = useState(formatDate(today));
  const [salesChannel, setSalesChannel] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [report, setReport] = useState<CampaignUsageReportDto | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const input = useMemo(
    () => ({
      organizationUnitId: currentOuId ?? undefined,
      fromBusinessDate: from,
      toBusinessDate: to,
      salesChannel: salesChannel ? Number(salesChannel) : undefined,
      campaignId: campaignId || undefined,
    }),
    [currentOuId, from, to, salesChannel, campaignId]
  );

  const load = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await campaignUsageReportService.get(input);
      setReport(data);
      setSelectedCampaignId((curr) =>
        data.campaigns.some((x) => x.campaignId === curr)
          ? curr
          : data.campaigns[0]?.campaignId ?? null
      );
    } catch (e) {
      setToast({
        message: parseApiError(e, 'Kampanya kullanım raporu alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [input, isBranchSelected]);

  useEffect(() => {
    void load();
  }, [load]);

  const campaignOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Tüm Kampanyalar' }];
    (report?.campaigns ?? []).forEach((c) => {
      opts.push({
        value: c.campaignId,
        label: c.campaignName || c.campaignId.slice(0, 8),
      });
    });
    return opts;
  }, [report]);

  const selectedCampaign = (report?.campaigns ?? []).find(
    (x) => x.campaignId === selectedCampaignId
  );

  const download = async () => {
    setExporting(true);
    try {
      const blob = await campaignUsageReportService.export(input);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kampanya-kullanimi-${from}-${to}.csv`;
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

  const columns: Column<CampaignUsageReportDto['campaigns'][number]>[] = [
    {
      key: 'name',
      title: 'Kampanya Adı',
      sortable: true,
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedCampaignId(r.campaignId)}
          className={`font-semibold text-left transition-colors flex items-center gap-2 ${
            selectedCampaignId === r.campaignId
              ? 'text-emerald-700 font-bold'
              : 'text-sky-600 hover:text-sky-800 hover:underline'
          }`}
        >
          <Tag size={15} />
          <span>{r.campaignName || r.campaignId.slice(0, 8)}</span>
        </button>
      ),
    },
    {
      key: 'usage',
      title: 'Kullanım Satırı',
      sortable: true,
      render: (r) => <span className="text-slate-700 font-medium">{r.financials.lineCount} satır</span>,
    },
    {
      key: 'discount',
      title: 'Toplam İndirim',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-rose-700">{formatMoney(r.financials.discountAmount)}</span>
      ),
    },
    {
      key: 'net',
      title: 'Net Ciro (KDV Hariç)',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-emerald-700">
          {formatMoney(r.financials.netRevenueExcludingVat)}
        </span>
      ),
    },
    {
      key: 'margin',
      title: 'Kârlılık Marjı',
      sortable: true,
      render: (r) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          %{r.financials.marginPercent}
        </span>
      ),
    },
  ];

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Kampanya ve İndirim Kullanımı" />;
  }

  const campaignTotals = sumFinancials(report?.campaigns ?? []);
  const manualTotals = report?.manualDiscounts ?? EMPTY_FINANCIALS;
  const noDiscountTotals = report?.noDiscount ?? EMPTY_FINANCIALS;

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
        icon={Tag}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Kampanya ve İndirim Kullanımı"
        description="Kampanyalı satışlar, manuel indirimler ve indirimsiz siparişlerin ciro ve marj karşılaştırması."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void download()}
              disabled={exporting || loading || (report?.campaigns.length ?? 0) === 0}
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
          title="Kampanyalı Satışlar"
          value={formatMoney(campaignTotals.netRevenueExcludingVat)}
          subtitle={`${campaignTotals.lineCount} satır · İndirim ${formatMoney(campaignTotals.discountAmount)} · Marj %${campaignTotals.marginPercent}`}
          icon={Tag}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Manuel İndirimli Satışlar"
          value={formatMoney(manualTotals.netRevenueExcludingVat)}
          subtitle={`${manualTotals.lineCount} satır · İndirim ${formatMoney(manualTotals.discountAmount)} · Marj %${manualTotals.marginPercent}`}
          icon={Percent}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title="İndirimsiz Satışlar (Baz)"
          value={formatMoney(noDiscountTotals.netRevenueExcludingVat)}
          subtitle={`${noDiscountTotals.lineCount} satır · Marj %${noDiscountTotals.marginPercent}`}
          icon={DollarSign}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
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
              options={SALES_CHANNEL_OPTIONS}
              value={salesChannel}
              onChange={setSalesChannel}
              placeholder="Tüm Kanallar"
            />
          </div>
          <div className="w-52">
            <Select
              options={campaignOptions}
              value={campaignId}
              onChange={setCampaignId}
              placeholder="Tüm Kampanyalar"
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

      {/* Campaign List DataTable */}
      <DataTable
        data={report?.campaigns ?? []}
        columns={columns}
        keyExtractor={(r) => r.campaignId}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Kampanya tablosunda ara..."
        emptyText="Seçili filtrelerde kampanya kullanımı bulunamadı."
      />

      {/* Selected Campaign Drilldowns */}
      {selectedCampaign && (
        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
              <ShoppingBag size={18} className="text-emerald-600" />
              <span>{selectedCampaign.campaignName || 'Kampanya'} — En Çok Satan Varyantlar</span>
            </h2>
            <DataTable
              data={selectedCampaign.topVariants}
              columns={[
                {
                  key: 'name',
                  title: 'Ürün Varyantı',
                  render: (r) => (
                    <span className="font-semibold text-slate-900">
                      {r.productVariantName || r.productVariantId.slice(0, 8)}
                    </span>
                  ),
                },
                {
                  key: 'quantity',
                  title: 'Adet',
                  render: (r) => <span className="font-medium text-slate-800">{r.quantity}</span>,
                },
                {
                  key: 'revenue',
                  title: 'Net Ciro (KDV Hariç)',
                  render: (r) => (
                    <span className="font-bold text-emerald-700">
                      {formatMoney(r.netRevenueExcludingVat)}
                    </span>
                  ),
                },
              ]}
              keyExtractor={(r) => r.productVariantId}
              emptyText="Bu kampanya için ürün varyantı detayı bulunamadı."
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp size={18} className="text-sky-600" />
              <span>{selectedCampaign.campaignName || 'Kampanya'} — Günlük Kullanım Eğilimi</span>
            </h2>
            <DataTable
              data={selectedCampaign.dailyTrend}
              columns={[
                {
                  key: 'date',
                  title: 'İş Günü',
                  render: (r) => <span className="font-semibold text-slate-900">{r.businessDate}</span>,
                },
                {
                  key: 'usage',
                  title: 'Kullanım Satırı',
                  render: (r) => <span className="font-medium text-slate-800">{r.usageCount}</span>,
                },
                {
                  key: 'discount',
                  title: 'İndirim Tutarı',
                  render: (r) => (
                    <span className="font-bold text-rose-700">
                      {formatMoney(r.discountAmount)}
                    </span>
                  ),
                },
              ]}
              keyExtractor={(r) => r.businessDate}
              emptyText="Bu kampanya için günlük kullanım verisi bulunamadı."
            />
          </div>
        </section>
      )}
    </div>
  );
};

export default CampaignUsageReportView;
