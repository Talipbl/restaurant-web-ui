import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  TrendingUp,
  Clock,
  Users,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  BarChart2,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  AlertTriangle,
  Package,
  Layers,
  UtensilsCrossed,
  DollarSign,
  AlertCircle,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useTheme } from '../../context/ThemeContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { AnimatedGreeting } from '../../components/common/AnimatedGreeting';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import StatusBadge from '../../components/common/StatusBadge';
import ErrorState from '../../components/common/ErrorState';
import {
  dashboardService,
  type DashboardSnapshotDto,
  OrderStatus,
  ServiceType,
} from '../../api/services';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';
import ProfileCompletionCard from '../../components/common/ProfileCompletionCard';
import { isBoxEnvironment } from '../../config/env';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n);

const getRelativeTime = (isoString?: string) => {
  if (!isoString) return '—';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return 'Az önce';
  if (diffMinutes < 60) return `${diffMinutes} dk önce`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} sa önce`;
  return new Date(isoString).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
};

const SERVICE_TYPE_NAMES: Record<number, string> = {
  [ServiceType.Table]: 'Masa Servisi',
  [ServiceType.Takeout]: 'Gel-Al (Takeout)',
  [ServiceType.Delivery]: 'Paket Servis',
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { isBranchSelected, currentOu, currentOuId } = useRestaurant();

  const [metricView, setMetricView] = useState<'revenue' | 'orders'>('revenue');
  const [searchQuery, setSearchQuery] = useState('');
  const [snapshot, setSnapshot] = useState<DashboardSnapshotDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // İzinler
  const canViewOrders = isGranted('Order.Orders.View');
  const canViewIngredients = isGranted('Inventory.Ingredients.View');
  const canViewDailyOps = isGranted('Shared.BusinessDay.View');
  const canViewCashSessions = isGranted('Shared.CashSessions.View');
  const canViewKitchen = isGranted('Shared.KitchenPerformance.View') || isGranted('Reports.KitchenPerformance.View');

  const loadData = useCallback(async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardService.getSnapshot({
        organizationUnitId: currentOuId ?? undefined,
        permissions: {
          canViewOrders,
          canViewIngredients,
          canViewDailyOps,
          canViewCashSessions,
          canViewKitchen,
        },
      });
      setSnapshot(data);
    } catch (err: any) {
      setError(parseApiError(err, 'Dashboard operasyon verileri yüklenemedi.'));
    } finally {
      setLoading(false);
    }
  }, [isBranchSelected, currentOuId, canViewOrders, canViewIngredients, canViewDailyOps, canViewCashSessions, canViewKitchen]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sipariş Arama Filtresi
  const filteredOrders = useMemo(() => {
    if (!snapshot?.recentOrders) return [];
    if (!searchQuery.trim()) return snapshot.recentOrders;
    const q = searchQuery.toLowerCase();
    return snapshot.recentOrders.filter(
      (order) =>
        order.orderNumber.toLowerCase().includes(q) ||
        (order.tableNumber && order.tableNumber.toLowerCase().includes(q)) ||
        (SERVICE_TYPE_NAMES[order.serviceType] &&
          SERVICE_TYPE_NAMES[order.serviceType].toLowerCase().includes(q))
    );
  }, [snapshot?.recentOrders, searchQuery]);

  // Saatlik Grafik Hesaplamaları
  const chartData = useMemo(() => {
    const hours = snapshot?.hourlySales ?? [];
    const values = hours.map((h) => (metricView === 'revenue' ? h.revenue : h.orderCount));
    const maxValue = Math.max(...values, 10);
    return {
      hours,
      values,
      maxValue,
    };
  }, [snapshot?.hourlySales, metricView]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('Dashboard', 'Canlı Operasyon Paneli')} />;
  }

  if (loading) {
    return (
      <div className="space-y-6 pb-12 animate-pulse" aria-busy="true">
        <div className="h-44 rounded-2xl bg-slate-800/20" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title={error.title} message={error.message} onRetry={loadData} />;
  }

  const kpis = snapshot?.kpis;
  const businessDay = snapshot?.businessDay;
  const criticalStocks = snapshot?.criticalStocks ?? [];
  const alerts = snapshot?.alerts ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="pb-12">
      {/* Eksik işletme profili tamamlama kartı */}
      <ProfileCompletionCard />

      {/* 1. HERO BANNER CARD WITH BLURRED BACKGROUND KITCHEN IMAGE */}
      <div
        className="hero-banner"
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: '16px',
          padding: '1.75rem 2rem',
          color: '#FFFFFF',
          boxShadow: '0 4px 16px rgba(1, 33, 48, 0.15)',
          minHeight: '165px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        {/* Blurred Image Layer */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `linear-gradient(90deg, rgba(1, 30, 45, 0.94) 0%, rgba(2, 45, 68, 0.88) 55%, rgba(2, 60, 90, 0.45) 100%), url('https://images.unsplash.com/photo-1556910103-1c02745aae4d?q=80&w=1600&auto=format&fit=crop')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center 40%',
            filter: 'blur(3px)',
            transform: 'scale(1.05)',
            zIndex: 1,
          }}
        />

        {/* Content Layer */}
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div className="flex items-center gap-3 flex-wrap mb-3">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.85rem',
                borderRadius: '9999px',
                background: businessDay?.isOpen ? '#10B981' : '#F59E0B',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#FFFFFF',
                letterSpacing: '0.02em',
              }}
            >
              <span className="inline-block w-2 h-2 rounded-full bg-white animate-pulse" />
              {businessDay?.isOpen
                ? l('OperationalStatusActive', 'Operasyonel Durum: Aktif İş Günü')
                : l('OperationalStatusClosed', 'Operasyonel Durum: İş Günü Açık Değil')}
            </div>

            {businessDay?.businessDate && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/15 text-slate-100">
                Tarih: {businessDay.businessDate}
              </span>
            )}
          </div>

          <h1 className="hero-banner-title" style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.4rem 0' }}>
            <AnimatedGreeting />, <span style={{ color: '#FFB800' }}>GustoERP</span> {l('DashboardWelcomeSuffix', 'Paneline Hoş Geldiniz')}
          </h1>

          <p className="hero-banner-subtitle" style={{ fontSize: '0.875rem', color: '#E2E8F0', margin: 0, opacity: 0.95 }}>
            {currentOu?.displayName || 'Şube'} için anlık canlı operasyon, mutfak ve kasa durumu izleniyor.
          </p>
        </div>
      </div>

      {/* Operasyon ve İş Günü Uyarıları */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-sm transition-colors ${alert.severity === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : alert.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle size={18} className="shrink-0" />
                <span className="font-medium truncate">{alert.message}</span>
              </div>
              {alert.targetRoute && (
                <button
                  type="button"
                  onClick={() => onNavigate(alert.targetRoute!.replace(/^\//, ''))}
                  className="font-bold underline text-xs shrink-0 hover:opacity-80 flex items-center gap-1"
                >
                  İşlem Yap <ChevronRight size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 2. 4 KPI METRIC CARDS GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        {/* Metric 1: Açık Siparişler */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('OpenOrders', 'Açık Siparişler')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                {kpis?.openOrderCount ?? 0}
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardList size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="font-semibold text-slate-600">
              Tamamlanan: {kpis?.closedOrderCount ?? 0} sipariş
            </span>
          </div>
        </div>

        {/* Metric 2: Bugünkü Toplam Ciro */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('TodaysTotalRevenue', 'Bugünkü Toplam Ciro')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem', color: '#0F172A' }}>
                {formatMoney(kpis?.grossRevenue ?? 0)}
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="text-slate-600 font-medium">
              Ort. Sepet: <strong className="text-slate-900">{formatMoney(kpis?.averageTicketAmount ?? 0)}</strong>
            </span>
          </div>
        </div>

        {/* Metric 3: Mutfak & Servis Süresi */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('KitchenPreparationTime', 'Mutfak Hazırlık Süresi')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                {kpis?.avgFiredToReadyMinutes != null
                  ? `${kpis.avgFiredToReadyMinutes.toFixed(1)} dk`
                  : '—'}
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="text-slate-600">
              {kpis?.avgReadyToDeliveredMinutes != null
                ? `Teslim: ${kpis.avgReadyToDeliveredMinutes.toFixed(1)} dk`
                : 'Fired → Ready'}
            </span>
          </div>
        </div>

        {/* Metric 4: Kasa & Kritik Stok */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('CashAndInventoryStatus', 'Kasa & Stok Durumu')}
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '0.45rem' }}>
                {kpis?.isCashSessionOpen ? (
                  <span className="text-emerald-700 font-bold">Kasa Açık ({kpis.activeCashSessionCount})</span>
                ) : (
                  <span className="text-amber-700 font-bold">Kasa Kapalı</span>
                )}
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.15)', color: '#6366F1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <DollarSign size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className={kpis?.criticalStockCount ? 'text-rose-700 font-bold' : 'text-slate-600'}>
              {kpis?.criticalStockCount ? `${kpis.criticalStockCount} kritik stok uyarısı` : 'Stok seviyeleri yeterli'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. MIDDLE SECTION GRID (CHART & SIDE PANELS) */}
      <div className="dashboard-middle-grid">
        {/* Left Chart Card (8 Columns Desktop) */}
        <div className="card dashboard-col-left" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                {l('HourlySalesTrend', 'Saatlik Satış Trendi')}
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#94A3B8', margin: '0.25rem 0 0 0' }}>
                {l('IntradayVolumeRevenueDist', 'İş günü içindeki saatlik yoğunluk ve ciro dağılımı')}
              </p>
            </div>
            <div style={{ display: 'flex', padding: '3px', borderRadius: '8px', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setMetricView('revenue')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${metricView === 'revenue'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Ciro (₺)
              </button>
              <button
                type="button"
                onClick={() => setMetricView('orders')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${metricView === 'orders'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Sipariş Adedi
              </button>
            </div>
          </div>

          {/* Dynamic SVG Area / Bar Chart */}
          <div style={{ position: 'relative', width: '100%', height: '220px', marginTop: '0.75rem' }}>
            <svg width="100%" height="100%" viewBox="0 0 600 200" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGradientLive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284C7" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1="45" y1="20" x2="585" y2="20" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="65" x2="585" y2="65" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="110" x2="585" y2="110" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="155" x2="585" y2="155" stroke="#E2E8F0" strokeWidth="1" />

              {/* Y Axis Labels */}
              <text x="5" y="24" fill="#94A3B8" fontSize="10" fontWeight="500">
                {metricView === 'revenue' ? `₺${Math.round(chartData.maxValue)}` : `${Math.round(chartData.maxValue)}`}
              </text>
              <text x="5" y="69" fill="#94A3B8" fontSize="10" fontWeight="500">
                {metricView === 'revenue' ? `₺${Math.round(chartData.maxValue * 0.66)}` : `${Math.round(chartData.maxValue * 0.66)}`}
              </text>
              <text x="5" y="114" fill="#94A3B8" fontSize="10" fontWeight="500">
                {metricView === 'revenue' ? `₺${Math.round(chartData.maxValue * 0.33)}` : `${Math.round(chartData.maxValue * 0.33)}`}
              </text>
              <text x="5" y="159" fill="#94A3B8" fontSize="10" fontWeight="500">
                0
              </text>

              {/* Data Points and Path */}
              {chartData.values.length > 0 ? (
                (() => {
                  const points = chartData.values.map((v, i) => {
                    const x = 50 + (i / Math.max(chartData.values.length - 1, 1)) * 530;
                    const y = 155 - (v / (chartData.maxValue || 1)) * 135;
                    return { x, y };
                  });
                  const pathD = points.reduce(
                    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
                    ''
                  );
                  const areaD = `${pathD} L ${points[points.length - 1].x} 155 L ${points[0].x} 155 Z`;

                  return (
                    <>
                      <path d={areaD} fill="url(#chartGradientLive)" />
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#0284C7"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {points.map((p, i) => (
                        <circle
                          key={i}
                          cx={p.x}
                          cy={p.y}
                          r="4"
                          fill="#0284C7"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                      ))}
                    </>
                  );
                })()
              ) : null}
            </svg>

            {/* X Axis Hours Labels */}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '45px', paddingRight: '15px', fontSize: '0.75rem', color: '#94A3B8', marginTop: '0.35rem' }}>
              <span>08:00</span>
              <span>11:00</span>
              <span>14:00</span>
              <span>17:00</span>
              <span>20:00</span>
              <span>23:00</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', fontSize: '0.775rem', color: '#64748B', marginTop: '0.5rem' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#0284C7' }}></span>
            <span style={{ fontWeight: 600 }}>
              {metricView === 'revenue' ? l('SalesCurrency', 'Satışlar (₺)') : 'Sipariş Hacmi (Adet)'}
            </span>
          </div>
        </div>

        {/* Right Side Stack Cards (4 Columns Desktop) */}
        <div className="dashboard-col-right" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Low Stock Warning Card */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(0,0,0,0.06)', paddingBottom: '0.75rem' }}>
              <div className="flex items-center gap-2">
                <Clock size={18} color="#EF4444" />
                <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
                  {l('CriticalStockAlerts', 'Kritik Stok Uyarıları')}
                </h3>
              </div>
              {canViewIngredients && (
                <button
                  type="button"
                  onClick={() => onNavigate('ingredients')}
                  className="text-xs font-bold text-sky-600 hover:text-sky-800"
                >
                  Tümü ({criticalStocks.length})
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {criticalStocks.length > 0 ? (
                criticalStocks.map((stock) => (
                  <div
                    key={stock.ingredientId}
                    className="card"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.825rem' }}>{stock.ingredientName}</div>
                      <div style={{ fontSize: '0.725rem', color: '#64748B' }}>
                        Kalan: <strong className={stock.isDepleted ? 'text-rose-600' : 'text-amber-600'}>{stock.currentStock} {stock.unitName}</strong> (Eşik: {stock.minThreshold} {stock.unitName})
                      </div>
                    </div>
                    {canViewIngredients && (
                      <button
                        type="button"
                        onClick={() => onNavigate('ingredients')}
                        className="btn btn-outline"
                        style={{
                          fontSize: '0.675rem',
                          padding: '0.3rem 0.6rem',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          fontWeight: 700,
                          borderRadius: '6px',
                        }}
                      >
                        {l('PlaceOrder', 'Sipariş Geç')}
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-xs text-slate-500 py-3 text-center">
                  Kritik eşiğin altında hammadde bulunmuyor.
                </div>
              )}
            </div>
          </div>

          {/* Quick Operations Navigation Blue Card.
              Kart yalnızca Satış Raporu ve Mutfak Süresi ekranlarına kısayoldur; ikisi de bulut
              otoritesindedir ve kutuda yayınlanmaz. Menüden gizlenip bu kısayol bırakılsaydı,
              kutuda gizlenen sayfalara giden tek yol olarak kalırdı. */}
          {!isBoxEnvironment() && (
          <div
            style={{
              background: 'linear-gradient(135deg, #0074C8 0%, #00599E 100%)',
              borderRadius: '16px',
              padding: '1.35rem',
              color: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '1rem',
              boxShadow: '0 4px 14px rgba(0, 116, 200, 0.25)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ padding: '0.5rem', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart2 size={20} color="#FFFFFF" />
              </div>
              <ArrowUpRight size={20} color="#E0F2FE" />
            </div>

            <div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0 0 0.35rem 0', color: '#FFFFFF' }}>
                Hızlı Operasyon & Raporlar
              </h4>
              <p style={{ fontSize: '0.775rem', color: '#E0F2FE', margin: 0, lineHeight: 1.45, opacity: 0.95 }}>
                Satış kırılımları, masa devir hızları ve mutfak performans raporlarına tek tıkla ulaşın.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onNavigate('reports/sales')}
                className="flex-1 py-2 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs transition-colors text-center"
              >
                Satış Raporu
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports/kitchen-performance')}
                className="flex-1 py-2 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs transition-colors text-center"
              >
                Mutfak Süresi
              </button>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* 4. BOTTOM SECTION: RECENT OPERATIONS TABLE */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
              {l('RecentOperations', 'Son Operasyonlar')}
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.2rem 0 0 0' }}>
              {l('RecentOrderActivityAcross', 'Seçili şubedeki canlı sipariş ve adisyon hareketleri')}
            </p>
          </div>

          {/* Search Bar */}
          <div style={{ position: 'relative', minWidth: '240px' }}>
            <Search size={15} color="#94A3B8" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder={l('SearchOrderOrTable', 'Sipariş no veya masa ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-control"
              style={{ paddingLeft: '2.25rem', height: '38px', fontSize: '0.825rem', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}
            />
          </div>
        </div>

        {/* Operations Table */}
        <div className="table-container" style={{ border: 'none', boxShadow: 'none' }}>
          <table className="table">
            <thead>
              <tr>
                <th>{l('OrderId', 'Sipariş No')}</th>
                <th>{l('LocationTable', 'Lokasyon / Servis')}</th>
                <th>{l('Amount', 'Tutar')}</th>
                <th>{l('Status', 'Durum')}</th>
                <th>{l('Time', 'Zaman')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const isOpen = Number(order.status) === OrderStatus.Open;
                  const isClosed = Number(order.status) === OrderStatus.Closed;
                  const isCancelled = Number(order.status) === OrderStatus.Cancelled;

                  return (
                    <tr key={order.id}>
                      <td style={{ fontWeight: 700, color: '#0284C7' }}>
                        {order.orderNumber}
                      </td>
                      <td style={{ fontWeight: 600, color: '#0F172A' }}>
                        {order.tableNumber || SERVICE_TYPE_NAMES[order.serviceType] || 'Sipariş'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#0F172A' }}>
                        {formatMoney(order.totalAmount)}
                      </td>
                      <td>
                        {isOpen && <StatusBadge status="warning" label="Açık (İşlemde)" />}
                        {isClosed && <StatusBadge status="active" label="Tamamlandı" />}
                        {isCancelled && <StatusBadge status="inactive" label="İptal Edildi" />}
                      </td>
                      <td style={{ color: '#64748B', fontSize: '0.8rem' }}>
                        {getRelativeTime(order.creationTime)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-slate-500 text-xs">
                    {searchQuery ? 'Arama kriterlerine uygun sipariş bulunamadı.' : 'Henüz bugün için sipariş kaydı bulunmuyor.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* View All Orders Button */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.5rem', gap: '0.75rem' }}>
          {canViewOrders && (
            <button
              onClick={() => onNavigate('orders')}
              className="btn btn-outline"
              style={{ fontSize: '0.85rem', padding: '0.6rem 1.35rem', background: '#F8FAFC', color: '#334155', fontWeight: 600, borderRadius: '10px' }}
            >
              {l('ViewAllOrders', 'Tüm Siparişleri Görüntüle')}
            </button>
          )}
          <button
            onClick={() => onNavigate('pos')}
            className="btn btn-primary"
            style={{ fontSize: '0.85rem', padding: '0.6rem 1.35rem', fontWeight: 600, borderRadius: '10px' }}
          >
            {l('OpenPosScreen', 'POS Ekranına Git')}
          </button>
        </div>
      </div>

      {/* 5. PAGE FOOTER */}
      <footer style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E2E8F0', paddingTop: '1.25rem', marginTop: '0.5rem', fontSize: '0.775rem', color: '#94A3B8', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          {l('DashboardCopyright', '© 2026 GustoERP Pro - Canlı Operasyon Yönetimi')}
        </div>
        <div style={{ display: 'flex', gap: '1.25rem' }}>
          <span style={{ cursor: 'pointer' }} onClick={() => onNavigate('daily-operations')}>{l('DailyOperations', 'Günlük Operasyon')}</span>
          <span style={{ cursor: 'pointer' }} onClick={() => onNavigate('cash-sessions')}>{l('CashSessions', 'Kasa')}</span>
          <span style={{ cursor: 'pointer' }} onClick={() => onNavigate('reports/sales')}>{l('Reports', 'Raporlar')}</span>
        </div>
      </footer>
    </div>
  );
};

export default DashboardView;
