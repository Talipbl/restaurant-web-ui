import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Percent,
  DollarSign,
  Receipt,
  Calendar,
  Building2,
  Download,
  RefreshCw,
  Info,
  Layers,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  orderService,
  organizationUnitService,
  type DiscountMarginReportDto,
  type OrganizationUnitLookupDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import ForbiddenView from '../common/ForbiddenView';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export const ReportsView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { currentOu } = useRestaurant();

  const canViewDiscountMarginReport = isGranted('Order.Orders.ViewDiscountMarginReport');

  // Tabs: 'discount-margin' | 'stock-risk' | 'sales-breakdown'
  const [activeTab, setActiveTab] = useState<'discount-margin' | 'stock-risk' | 'sales-breakdown'>('discount-margin');

  // Date Filter defaults: current month
  const getInitialDates = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      from: firstDay.toISOString().split('T')[0],
      to: lastDay.toISOString().split('T')[0],
    };
  };

  const initialDates = getInitialDates();
  const [fromDate, setFromDate] = useState<string>(initialDates.from);
  const [toDate, setToDate] = useState<string>(initialDates.to);
  const [selectedOuId, setSelectedOuId] = useState<string>(currentOu?.id || '');
  const [accessibleBranches, setAccessibleBranches] = useState<OrganizationUnitLookupDto[]>([]);

  // Report State
  const [report, setReport] = useState<DiscountMarginReportDto | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Sync selected branch if current context changes
  useEffect(() => {
    if (currentOu?.id) {
      setSelectedOuId(currentOu.id);
    }
  }, [currentOu?.id]);

  // Load accessible branches
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const ctx = await organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] }));
        setAccessibleBranches(ctx.accessibleOrganizationUnits || []);
      } catch (err) {
        console.warn('Şube listesi yüklenemedi:', err);
      }
    };
    fetchBranches();
  }, []);

  const fetchReport = useCallback(async () => {
    if (!fromDate || !toDate) return;
    setLoading(true);
    setError(null);
    try {
      const data = await orderService.getDiscountMarginReport({
        fromDate,
        toDate,
        organizationUnitId: selectedOuId || undefined,
      });
      setReport(data);
    } catch (err: any) {
      const parsed = parseApiError(err, 'İndirim–marj raporu sunucudan alınamadı.');
      setError(parsed);
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, selectedOuId]);

  useEffect(() => {
    if (canViewDiscountMarginReport && activeTab === 'discount-margin') {
      fetchReport();
    }
  }, [canViewDiscountMarginReport, activeTab, fetchReport]);

  if (!canViewDiscountMarginReport) {
    return (
      <ForbiddenView
        title={l('ReportAccessRestricted', 'Rapor Erişim Yetkisi Gerekli')}
        description={l('ViewDiscountMarginFinanci',
          'İndirim–marj ve finansal kârlılık raporlarını görüntülemek için "Order.Orders.ViewDiscountMarginReport" iznine sahip olmanız gerekmektedir.'
        )}
      />
    );
  }

  const formatCurrency = (val?: number) => {
    return `₺${(val ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatPercent = (val?: number) => {
    return `%${(val ?? 0).toFixed(1)}`;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title={l('ReportsAndAnalytics', 'Raporlar & Analizler')}
        description={`${l('ReportsSubtitle', 'Gelir, indirim, marj ve kârlılık performans göstergeleri')} • Saat Dilimi: UTC+03:00 (Europe/Istanbul)`}
        icon={TrendingUp}
        actions={
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchReport}
              disabled={loading}
              className="btn btn-secondary inline-flex items-center gap-2"
              title="Yenile"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              <span>{l('Refresh', 'Yenile')}</span>
            </button>
            <button
              type="button"
              disabled
              title="CSV/XLSX dışa aktarma endpoint'i backend hazırlık aşamasındadır (FED-60)."
              className="btn btn-secondary inline-flex items-center gap-2 opacity-60 cursor-not-allowed"
            >
              <Download size={16} />
              <span>{l('Export', 'Dışa Aktar')}</span>
            </button>
          </div>
        }
      />

      {/* Module Navigation Tabs */}
      <div className="flex gap-2 border-b border-slate-200 bg-white px-4 pt-3 rounded-2xl shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('discount-margin')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'discount-margin'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Percent size={17} />
          <span>{l('DiscountMarginReport', 'İndirim & Marj Raporu')}</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Canlı
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stock-risk')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'stock-risk'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers size={17} />
          <span>{l('StockCostReportTab', 'Stok & Fire Raporu (FED-59)')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sales-breakdown')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'sales-breakdown'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Receipt size={17} />
          <span>{l('SalesCategoryReportTab', 'Satış & Kategori Raporu (FED-58)')}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="p-4.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* From Date */}
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Calendar size={16} className="text-slate-500" />
            <span className="text-xs font-semibold text-slate-600">{l('From', 'Başlangıç')}:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-transparent outline-none cursor-pointer"
            />
          </div>

          {/* To Date */}
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Calendar size={16} className="text-slate-500" />
            <span className="text-xs font-semibold text-slate-600">{l('To', 'Bitiş')}:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-transparent outline-none cursor-pointer"
            />
          </div>

          {/* Branch Filter */}
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Building2 size={16} className="text-slate-500" />
            <span className="text-xs font-semibold text-slate-600">{l('Branch', 'Şube')}:</span>
            <select
              value={selectedOuId}
              onChange={(e) => setSelectedOuId(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-transparent outline-none cursor-pointer"
            >
              <option value="">{l('AllBranches', 'Tüm Şubeler')}</option>
              {accessibleBranches.map((ou) => (
                <option key={ou.id} value={ou.id}>
                  {ou.displayName || ou.code || ou.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchReport}
          disabled={loading || !fromDate || !toDate}
          className="btn btn-primary px-5 py-2 text-xs font-bold w-full sm:w-auto"
        >
          {loading ? l('Loading', 'Yükleniyor...') : l('ApplyFilter', 'Filtreyi Uygula')}
        </button>
      </div>

      {/* Main Content Area Based on Active Tab */}
      {activeTab === 'discount-margin' && (
        <div className="space-y-6">
          {loading ? (
            <div className="space-y-4">
              <LoadingSkeleton height={120} />
              <LoadingSkeleton height={240} />
            </div>
          ) : error ? (
            <ErrorState
              title={error.title}
              message={error.message}
              onRetry={fetchReport}
            />
          ) : !report ? (
            <EmptyState
              title={l('NoReportData', 'Rapor Verisi Bulunamadı')}
              description={l(
                'NoReportDataDesc',
                'Seçili tarih ve şube aralığında herhangi bir sipariş veya indirim hareketi tespit edilmedi.'
              )}
              icon={Receipt}
            />
          ) : (
            <>
              {/* Financial KPI Cards */}
              <StatsGrid>
                <StatCard
                  title={l('GrossRevenue', 'Brüt Satış Geliri')}
                  value={formatCurrency(report.grossRevenue)}
                  icon={DollarSign}
                  subtext={l('GrossSalesAmount', 'Brüt Satış Tutarı')}
                />

                <StatCard
                  title={l('TotalDiscount', 'Toplam İndirim Tutarı')}
                  value={formatCurrency(report.totalDiscountAmount)}
                  icon={Percent}
                  subtext={report.grossRevenue > 0 ? `%${((report.totalDiscountAmount / report.grossRevenue) * 100).toFixed(1)} İndirim Oranı` : '—'}
                />

                <StatCard
                  title={l('NetRevenueAfterDiscount', 'İndirim Sonrası Net Gelir')}
                  value={formatCurrency(report.netRevenueAfterDiscount)}
                  icon={TrendingUp}
                  subtext={l('DiscountedRevenue', 'İndirimli Ciro')}
                />

                <StatCard
                  title={l('NetRevenueExclTax', 'KDV Hariç Net Gelir')}
                  value={formatCurrency(report.netRevenueExcludingTax)}
                  icon={Receipt}
                  subtext="Vergisiz Tutar"
                />
              </StatsGrid>

              {/* Margin Comparison and Analysis */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Margin Comparison Card */}
                <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <TrendingUp className="text-emerald-600" size={20} />
                      <span>{l('MarginComparison', 'Kârlılık & Marj Karşılaştırması')}</span>
                    </h3>
                    <StatusBadge
                      status={report.marginAfterDiscount >= 0 ? 'success' : 'danger'}
                      label={report.marginAfterDiscount >= 0 ? 'Pozitif Marj' : 'Negatif Marj Uyarısı'}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Before Discount */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {l('BeforeDiscount', 'İndirim Öncesi Marj')}
                      </div>
                      <div className="text-2xl font-black text-slate-800">
                        {formatCurrency(report.marginBeforeDiscount)}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                        <span className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700">
                          {formatPercent(report.marginBeforeDiscountPercentage)}
                        </span>
                        <span>{l('ProfitMarginLower', 'kâr marjı')}</span>
                      </div>
                    </div>

                    {/* After Discount */}
                    <div className={`p-4 rounded-xl border space-y-2 ${
                      report.marginAfterDiscount >= 0 ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50/50 border-rose-200'
                    }`}>
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {l('AfterDiscount', 'İndirim Sonrası Gerçekleşen Marj')}
                      </div>
                      <div className={`text-2xl font-black ${
                        report.marginAfterDiscount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {formatCurrency(report.marginAfterDiscount)}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className={`px-2 py-0.5 rounded-md ${
                          report.marginAfterDiscount >= 0
                            ? 'bg-emerald-200/70 text-emerald-800'
                            : 'bg-rose-200/70 text-rose-800'
                        }`}>
                          {formatPercent(report.marginAfterDiscountPercentage)}
                        </span>
                        <span className="text-slate-600">efektif marj</span>
                      </div>
                    </div>
                  </div>

                  {/* Impact Summary Bar */}
                  <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between flex-wrap gap-3 text-xs">
                    <div className="flex items-center gap-2 text-amber-900 font-medium">
                      <Info size={16} className="text-amber-600 shrink-0" />
                      <span>
                        İndirimlerin kâr marjı üzerindeki net etkisi:{' '}
                        <strong>
                          {formatPercent(report.marginBeforeDiscountPercentage - report.marginAfterDiscountPercentage)} puan düşüş
                        </strong>{' '}
                        ({formatCurrency(report.totalDiscountAmount)} feragat edilen kâr)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Operational Volume Card */}
                <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-5">
                  <div className="pb-3 border-b border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Receipt className="text-blue-600" size={20} />
                      <span>{l('OperationalVolume', 'Operasyonel Hacim')}</span>
                    </h3>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-600">{l('OrderCount', 'Toplam Sipariş Adedi')}</span>
                      <span className="text-base font-black text-slate-900">{report.orderCount.toLocaleString('tr-TR')}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-600">{l('LineCount', 'Toplam Satılan Kalem')}</span>
                      <span className="text-base font-black text-slate-900">{report.lineCount.toLocaleString('tr-TR')}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-600">{l('TotalCost', 'Reçete/Ürün Maliyeti')}</span>
                      <span className="text-base font-black text-slate-900">{formatCurrency(report.totalCost)}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-xs font-semibold text-slate-600">{l('AvgOrderValue', 'Ortalama Sipariş Tutarı')}</span>
                      <span className="text-base font-black text-slate-900">
                        {report.orderCount > 0
                          ? formatCurrency(report.netRevenueAfterDiscount / report.orderCount)
                          : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 font-normal leading-relaxed">
                    * Veriler backend tarafından sağlanan resmi <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">discount-margin-report</code> sözleşmesinden doğrudan okunur.
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Stock & Waste Reports Placeholder (FED-59) */}
      {activeTab === 'stock-risk' && (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
            <Layers size={24} />
          </div>
          <h3 className="text-base font-bold text-slate-900">{l('StockCostAndWasteReportingModule', 'Stok, Maliyet ve Fire Raporlama Modülü (FED-59)')}</h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
            Kritik stok seviyeleri, SKT riskleri ve zayi analizleri anlık olarak Envanter Takibi ekranlarından incelenebilir. Birleşik tarihsel maliyet aggregate endpoint'i tamamlandığında bu sekmede drill-down tablosu aktif olacaktır.
          </p>
        </div>
      )}

      {/* Sales Breakdown Reports Placeholder (FED-58) */}
      {activeTab === 'sales-breakdown' && (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mx-auto">
            <Receipt size={24} />
          </div>
          <h3 className="text-base font-bold text-slate-900">{l('SalesByCategoryReport', 'Satış & Kategori Kırılım Raporu (FED-58)')}</h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto leading-relaxed">
            Satış kanalları (InStore/Phone/OnlinePlatform), ürün varyantları ve kampanya kırılımlı satış analizi backend aggregate kontratı sağlandığında bu sekmede listelenecektir.
          </p>
        </div>
      )}
    </div>
  );
};

export default ReportsView;
