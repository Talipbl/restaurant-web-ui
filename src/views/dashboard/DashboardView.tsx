import React, { useState } from 'react';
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
} from 'lucide-react';

import { useLocalization } from '../../context/AbpContext';
import { useTheme } from '../../context/ThemeContext';
import { AnimatedGreeting } from '../../components/common/AnimatedGreeting';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { l } = useLocalization();
  const { greeting } = useTheme();
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');
  const [searchQuery, setSearchQuery] = useState('');

  const recentOrders = [
    { id: '#TR-4921', table: l('DashboardTable12', 'Masa 12'), amount: '₺420.00', status: l('Preparing', 'Hazırlanıyor'), time: l('MinutesAgo10', '10 dk önce'), statusType: 'warning' },
    { id: '#TR-4920', table: l('TakeoutService', 'Paket Servis'), amount: '₺185.50', status: l('Completed', 'Tamamlandı'), time: l('MinutesAgo15', '15 dk önce'), statusType: 'success' },
    { id: '#TR-4919', table: l('DashboardTable04', 'Masa 04'), amount: '₺890.00', status: l('PaymentPending', 'Ödeme Bekliyor'), time: l('MinutesAgo22', '22 dk önce'), statusType: 'info' },
    { id: '#TR-4918', table: l('DashboardTable21', 'Masa 21'), amount: '₺310.00', status: l('Cancelled', 'İptal Edildi'), time: l('MinutesAgo30', '30 dk önce'), statusType: 'danger' },
    { id: '#TR-4917', table: l('DashboardTable08', 'Masa 08'), amount: '₺1,250.00', status: l('Completed', 'Tamamlandı'), time: l('MinutesAgo45', '45 dk önce'), statusType: 'success' },
  ];

  const filteredOrders = recentOrders.filter(
    (order) =>
      order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.table.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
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
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '0.3rem 0.85rem',
              borderRadius: '9999px',
              background: '#0078C8',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: '#FFFFFF',
              marginBottom: '0.75rem',
              letterSpacing: '0.02em',
            }}
          >
            {l('OperationalStatusActive', 'Operasyonel Durum: Aktif')}
          </div>
          <h1 className="hero-banner-title" style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.4rem 0' }}>
            <AnimatedGreeting />, <span style={{ color: '#FFB800' }}>GustoERP</span> {l('DashboardWelcomeSuffix', 'Paneline Hoş Geldiniz')}
          </h1>
          <p className="hero-banner-subtitle" style={{ fontSize: '0.875rem', color: '#E2E8F0', margin: 0, opacity: 0.95 }}>
            {l('DashboardDailySummary', 'Bugün Nişantaşı şubesinde yoğun bir öğle servisi bekleniyor. Mevcut stok seviyeleri yeterli.')}
          </p>
        </div>
      </div>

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
                18
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardList size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="badge badge-success" style={{ gap: '0.2rem', padding: '0.2rem 0.5rem', fontWeight: 700 }}>
              <ArrowUpRight size={12} /> %12
            </span>
            <span style={{ color: '#64748B' }}>{l('ComparedToLastHour', 'son 1 saate göre')}</span>
          </div>
        </div>

        {/* Metric 2: Bugünkü Toplam Ciro */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('TodaysTotalRevenue', 'Bugünkü Toplam Ciro')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                ₺48,250.00
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="badge badge-success" style={{ gap: '0.2rem', padding: '0.2rem 0.5rem', fontWeight: 700 }}>
              <ArrowUpRight size={12} /> %24
            </span>
            <span style={{ color: '#64748B' }}>{l('ComparedToYesterday', 'düne göre')}</span>
          </div>
        </div>

        {/* Metric 3: Ortalama Servis Süresi */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('AverageServiceTime', 'Ortalama Servis Süresi')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                14.2 dk
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="badge badge-danger" style={{ gap: '0.2rem', padding: '0.2rem 0.5rem', fontWeight: 700 }}>
              <ArrowDownRight size={12} /> %5
            </span>
            <span style={{ color: '#64748B' }}>{l('BelowTarget', 'hedefin altında')}</span>
          </div>
        </div>

        {/* Metric 4: Müşteri Memnuniyeti */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748B', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {l('CustomerSatisfaction', 'Müşteri Memnuniyeti')}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.25rem' }}>
                4.8/5
              </div>
            </div>
            <div style={{ padding: '0.65rem', borderRadius: '12px', background: 'rgba(2, 132, 199, 0.15)', color: '#0284C7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={20} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.775rem' }}>
            <span className="badge badge-success" style={{ gap: '0.2rem', padding: '0.2rem 0.5rem', fontWeight: 700 }}>
              <ArrowUpRight size={12} /> %2
            </span>
            <span style={{ color: '#64748B' }}>{l('NewReviewsCount', '128 yeni yorum')}</span>
          </div>
        </div>
      </div>

      {/* 3. MIDDLE SECTION GRID (CHART & SIDE PANELS) */}
      <div className="dashboard-middle-grid">
        {/* Left Chart Card (8 Columns Desktop) */}
        <div className="card dashboard-col-left" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
                {l('HourlySalesTrend', 'Saatlik Satış Trendi')}
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#94A3B8', margin: '0.25rem 0 0 0' }}>
                {l('IntradayVolumeRevenueDist', 'Gün içindeki yoğunluk ve gelir dağılımı')}
              </p>
            </div>
            <div style={{ display: 'flex', padding: '3px', borderRadius: '8px', gap: '2px' }}>
              <button
                type="button"
                onClick={() => setActiveTab('weekly')}
                className={`btn ${activeTab === 'weekly' ? 'btn-outline' : ''}`}
                style={{
                  padding: '0.35rem 0.85rem',
                  fontSize: '0.775rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                {l('Weekly', 'Haftalık')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('daily')}
                className={`btn ${activeTab === 'daily' ? 'btn-outline' : ''}`}
                style={{
                  padding: '0.35rem 0.85rem',
                  fontSize: '0.775rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  cursor: 'pointer',
                }}
              >
                {l('Daily', 'Günlük')}
              </button>
            </div>
          </div>

          {/* Curved Line Area Chart SVG matching mockup */}
          <div style={{ position: 'relative', width: '100%', height: '220px', marginTop: '0.75rem' }}>
            <svg width="100%" height="100%" viewBox="0 0 600 200" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284C7" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1="45" y1="20" x2="585" y2="20" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="65" x2="585" y2="65" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="110" x2="585" y2="110" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="45" y1="155" x2="585" y2="155" stroke="#E2E8F0" strokeWidth="1" />

              {/* Y Axis Labels */}
              <text x="5" y="24" fill="#94A3B8" fontSize="10" fontWeight="500">₺14k</text>
              <text x="5" y="69" fill="#94A3B8" fontSize="10" fontWeight="500">₺10.5k</text>
              <text x="5" y="114" fill="#94A3B8" fontSize="10" fontWeight="500">₺7k</text>
              <text x="5" y="159" fill="#94A3B8" fontSize="10" fontWeight="500">₺3.5k</text>

              {/* Curved Area Fill matching mockup curve */}
              <path
                d="M 45 150 C 95 100, 135 90, 180 120 C 225 150, 275 140, 320 100 C 370 50, 420 40, 475 90 C 525 135, 555 145, 585 155 L 585 155 L 45 155 Z"
                fill="url(#chartGradient)"
              />

              {/* Curved Line Stroke */}
              <path
                d="M 45 150 C 95 100, 135 90, 180 120 C 225 150, 275 140, 320 100 C 370 50, 420 40, 475 90 C 525 135, 555 145, 585 155"
                fill="none"
                stroke="#0284C7"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>

            {/* X Axis Hours Labels */}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '45px', paddingRight: '15px', fontSize: '0.75rem', color: '#94A3B8', marginTop: '0.35rem' }}>
              <span>11:00</span>
              <span>13:00</span>
              <span>15:00</span>
              <span>17:00</span>
              <span>19:00</span>
              <span>21:00</span>
              <span>23:00</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', fontSize: '0.775rem', color: '#64748B', marginTop: '0.5rem' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#0284C7' }}></span>
            <span style={{ fontWeight: 600 }}>{l('SalesCurrency', 'Satışlar (₺)')}</span>
          </div>
        </div>

        {/* Right Side Stack Cards (4 Columns Desktop) */}
        <div className="dashboard-col-right" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Low Stock Warning Card */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.75rem' }}>
              <Clock size={18} color="#EF4444" />
              <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
                {l('CriticalStockAlerts', 'Kritik Stok Uyarıları')}
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {/* Item 1 */}
              <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.75rem', borderRadius: '10px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.825rem' }}>{l('FreshSalmon', 'Taze Somon')}</div>
                  <div style={{ fontSize: '0.725rem', opacity: 0.7 }}>{l('FreshSalmonStock', 'Kalan: 2.4 kg (Eşik: 5 kg)')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('ingredients')}
                  className="btn btn-outline"
                  style={{ fontSize: '0.675rem', padding: '0.3rem 0.6rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, borderRadius: '6px' }}
                >
                  {l('PlaceOrder', 'Sipariş Geç')}
                </button>
              </div>

              {/* Item 2 */}
              <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.75rem', borderRadius: '10px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.825rem' }}>{l('ExtraVirginOliveOil', 'Zeytinyağı (Sızma)')}</div>
                  <div style={{ fontSize: '0.725rem', opacity: 0.7 }}>{l('OliveOilStock', 'Kalan: 4 Lt (Eşik: 10 Lt)')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('ingredients')}
                  className="btn btn-outline"
                  style={{ fontSize: '0.675rem', padding: '0.3rem 0.6rem', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700, borderRadius: '6px' }}
                >
                  {l('PlaceOrder', 'Sipariş Geç')}
                </button>
              </div>

              {/* Item 3 */}
              <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.75rem', borderRadius: '10px' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.825rem' }}>{l('WholeMilk', 'Süt (Tam Yağlı)')}</div>
                  <div style={{ fontSize: '0.725rem', opacity: 0.7 }}>{l('WholeMilkStock', 'Kalan: 12 Lt (Eşik: 20 Lt)')}</div>
                </div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#EF4444', padding: '0.2rem 0.5rem' }}>
                  {l('Pending', 'Beklemede')}
                </span>
              </div>
            </div>
          </div>

          {/* Monthly Target Performance Blue Card */}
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
                {l('MonthlyTargetPerformance', 'Aylık Hedef Performansı')}
              </h4>
              <p style={{ fontSize: '0.775rem', color: '#E0F2FE', margin: 0, lineHeight: 1.45, opacity: 0.95 }}>
                {l('YouHaveReached78', "Satış hedefinizin %78'ine ulaştınız. Harika gidiyorsunuz!")}
              </p>
            </div>

            {/* Progress Bar */}
            <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.25)', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{ width: '78%', height: '100%', background: '#FFFFFF', borderRadius: '9999px' }} />
            </div>
          </div>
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
              {l('RecentOrderActivityAcross', 'Restoran genelindeki son sipariş hareketleri')}
            </p>
          </div>

          {/* Search Bar matching mockup */}
          <div style={{ position: 'relative', minWidth: '240px' }}>
            <Search size={15} color="#94A3B8" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder={l('SearchOrderOrTable', 'Sipariş veya masa ara..')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-control"
              style={{ paddingLeft: '2.25rem', height: '38px', fontSize: '0.825rem', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}
            />
          </div>
        </div>

        {/* Operations Table matching mockup */}
        <div className="table-container" style={{ border: 'none', boxShadow: 'none' }}>
          <table className="table">
            <thead>
              <tr>
                <th>{l('OrderId', 'Sipariş ID')}</th>
                <th>{l('LocationTable', 'Lokasyon / Masa')}</th>
                <th>{l('Amount', 'Tutar')}</th>
                <th>{l('Status', 'Durum')}</th>
                <th>{l('Time', 'Zaman')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td style={{ fontWeight: 700, color: '#0284C7' }}>{order.id}</td>
                  <td style={{ fontWeight: 600, color: '#0F172A' }}>{order.table}</td>
                  <td style={{ fontWeight: 700, color: '#0F172A' }}>{order.amount}</td>
                  <td>
                    {order.statusType === 'warning' && (
                      <span className="badge badge-warning" style={{ gap: '0.35rem', background: '#FEF3C7', color: '#DC2626', padding: '0.25rem 0.65rem' }}>
                        <Clock size={12} /> {order.status}
                      </span>
                    )}
                    {order.statusType === 'success' && (
                      <span className="badge badge-success" style={{ gap: '0.35rem', background: '#DCFCE7', color: '#16A34A', padding: '0.25rem 0.65rem' }}>
                        <CheckCircle2 size={12} /> {order.status}
                      </span>
                    )}
                    {order.statusType === 'info' && (
                      <span style={{ fontSize: '0.775rem', fontWeight: 700, color: '#0284C7' }}>
                        {order.status}
                      </span>
                    )}
                    {order.statusType === 'danger' && (
                      <span style={{ fontSize: '0.775rem', fontWeight: 700, color: '#DC2626' }}>
                        {order.status}
                      </span>
                    )}
                  </td>
                  <td style={{ color: '#64748B', fontSize: '0.8rem' }}>{order.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* View All Orders Button */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.5rem' }}>
          <button
            onClick={() => onNavigate('pos')}
            className="btn btn-outline"
            style={{ fontSize: '0.85rem', padding: '0.6rem 1.35rem', background: '#F8FAFC', color: '#334155', fontWeight: 600, borderRadius: '10px' }}
          >
            {l('ViewAllOrders', 'Tüm Siparişleri Görüntüle')}
          </button>
        </div>
      </div>

      {/* 5. PAGE FOOTER */}
      <footer style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E2E8F0', paddingTop: '1.25rem', marginTop: '0.5rem', fontSize: '0.775rem', color: '#94A3B8', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          {l('DashboardCopyright', '© 2024 RestoERP Pro - Lezzet Yönetim Sistemi')}
        </div>
        <div style={{ display: 'flex', gap: '1.25rem' }}>
          <span style={{ cursor: 'pointer' }}>{l('Support', 'Destek')}</span>
          <span style={{ cursor: 'pointer' }}>{l('KnowledgeBase', 'Bilgi Bankası')}</span>
          <span style={{ cursor: 'pointer' }}>{l('SystemStatus', 'Sistem Durumu')}</span>
        </div>
      </footer>
    </div>
  );
};

export default DashboardView;
