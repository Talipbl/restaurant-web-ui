import React from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Flame,
  Utensils,
  Package,
  Truck,
  ArrowLeftRight,
  Settings,
  Shield,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { l } = useLocalization();

  const quickModules = [
    { id: 'pos', name: 'POS Hızlı Satış Terminali', desc: 'Canlı sipariş ve adisyon yönetimi', icon: ShoppingBag, color: '#10b981' },
    { id: 'kds', name: 'Mutfak Ekranı (KDS)', desc: 'Mutfağa düşen siparişlerin canlı takibi', icon: Flame, color: '#f59e0b' },
    { id: 'tables', name: 'Masa Yönetimi', desc: 'Masa durumları ve hesap kapatma', icon: Utensils, color: '#3b82f6' },
    { id: 'ingredients', name: 'Hammadde Yönetimi', desc: 'Stoklar ve birim dönüşümleri', icon: Package, color: '#8b5cf6' },
    { id: 'stock-transfers', name: 'Şubeler Arası Transfer', desc: 'Stok kaydırma ve sevk yönetimi', icon: ArrowLeftRight, color: '#ec4899' },
    { id: 'suppliers', name: 'Tedarikçiler & Fiyatlandırma', desc: 'Satın alma maliyet matrisi', icon: Truck, color: '#06b6d4' },
    { id: 'settings', name: 'Sistem Ayarları', desc: 'Satış ve stok kuralları', icon: Settings, color: '#64748b' },
    { id: 'admin', name: 'Kullanıcı & Rol Yönetimi', desc: 'ABP Identity & Swagger portalı', icon: Shield, color: '#ef4444' },
  ];

  return (
    <div>
      {/* Executive Header */}
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <LayoutDashboard color="#10b981" size={28} />
            <span>{l('ExecutivePortal', 'GustoERP Kurumsal Yönetim Paneli', 'Shared')}</span>
          </h1>
          <p className="page-description">
            Restoran ve şube operasyonlarına hızlı erişim portali.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="badge badge-success" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
            <Sparkles size={14} style={{ marginRight: '0.35rem' }} />
            On-Demand Lazy Loading Aktif
          </span>
        </div>
      </header>

      {/* Overview Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem', marginTop: '1rem' }}>
        {quickModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <div
              key={mod.id}
              className="card"
              onClick={() => onNavigate(mod.id)}
              style={{
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = mod.color)}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div style={{ padding: '0.75rem', borderRadius: '12px', background: `${mod.color}15`, color: mod.color }}>
                    <Icon size={24} />
                  </div>
                  <ArrowRight size={18} color="hsl(240 5% 45%)" />
                </div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem', color: '#0f172a' }}>{mod.name}</h3>
                <p style={{ fontSize: '0.85rem', color: 'hsl(240 5% 45%)', margin: 0 }}>{mod.desc}</p>
              </div>

              <div style={{ marginTop: '1.25rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9', fontSize: '0.8rem', fontWeight: 600, color: mod.color, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <span>Modüle Git</span>
                <ArrowRight size={14} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DashboardView;
