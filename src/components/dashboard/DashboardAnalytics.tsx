import React from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  Flame,
  Utensils,
  Package,
  ChefHat,
  Truck,
  ArrowRight,
  Sparkles,
  PieChart
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useLocalization } from '../../context/AbpContext';

interface DashboardAnalyticsProps {
  onNavigate: (tab: string) => void;
}

export const DashboardAnalytics: React.FC<DashboardAnalyticsProps> = ({ onNavigate }) => {
  const { l } = useLocalization();
  const { orders, ingredients, products, recipes, tables } = useRestaurant();

  // Metric Calculations
  const activeOrders = orders.filter(o => o.status === 1);
  const totalRevenueToday = orders
    .filter(o => o.status === 2 || o.paidAmount > 0)
    .reduce((sum, o) => sum + (o.paidAmount || o.totalAmount), 0);

  const lowStockIngredients = ingredients.filter(i => i.isBelowReorderPoint || i.currentStock <= i.reorderPoint);
  const totalInventoryValue = ingredients.reduce((sum, i) => sum + (i.totalValue ?? (i.unitCost * i.currentStock)), 0);

  const occupiedTables = tables.filter(t => t.isOccupied).length;
  const totalTables = tables.length;

  return (
    <div style={{ paddingBottom: '2rem' }}>
      {/* Executive Header */}
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <LayoutDashboard color="#10b981" size={28} />
            <span>{l('DashboardTitle', 'GustoERP Restoran Kontrol Merkezi', 'Shared')}</span>
          </h1>
          <p className="page-description">
            {l('DashboardSubTitle', 'Canlı satışlar, mutfak performansı, kritik stok uyarıları ve finansal özet göstergeleri.', 'Shared')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <span className="badge badge-success" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
            <Sparkles size={14} style={{ marginRight: '0.35rem' }} />
            {l('SystemOnline', 'Sistem Canlı (Çevrimiçi)', 'Shared')}
          </span>
        </div>
      </header>

      {/* Primary KPI Cards Grid */}
      <div className="grid grid-cols-4" style={{ marginBottom: '2rem' }}>
        {/* KPI 1: Günlük Ciro */}
        <div className="card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="card-title" style={{ color: '#10b981' }}>{l('DailyRevenue', 'Günlük Toplam Ciro', 'Order')}</div>
              <div className="card-value" style={{ color: '#ffffff', fontSize: '1.8rem', marginTop: '0.25rem' }}>
                ₺{totalRevenueToday.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(16, 185, 129, 0.2)', borderRadius: '12px', color: '#10b981' }}>
              <TrendingUp size={24} />
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#a1a1aa', marginTop: '0.75rem' }}>Ödenmiş & Kapatılmış Adisyonlar</div>
        </div>

        {/* KPI 2: Aktif Siparişler */}
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('pos')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="card-title">{l('ActiveOrdersCount', 'Aktif Açık Siparişler', 'Order')}</div>
              <div className="card-value" style={{ fontSize: '1.8rem', marginTop: '0.25rem' }}>
                {activeOrders.length}
              </div>
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(59, 130, 246, 0.2)', borderRadius: '12px', color: '#3b82f6' }}>
              <ShoppingBag size={24} />
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#a1a1aa', marginTop: '0.75rem' }}>Masa & Paket Serviste Açık</div>
        </div>

        {/* KPI 3: Masa Doluluk Oranı */}
        <div className="card" style={{ cursor: 'pointer' }} onClick={() => onNavigate('tables')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="card-title">{l('TableOccupancy', 'Masa Doluluk Oranı', 'Order')}</div>
              <div className="card-value" style={{ fontSize: '1.8rem', marginTop: '0.25rem' }}>
                {totalTables > 0 ? `%${Math.round((occupiedTables / totalTables) * 100)}` : '%0'}
              </div>
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(168, 85, 247, 0.2)', borderRadius: '12px', color: '#a855f7' }}>
              <Utensils size={24} />
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#a1a1aa', marginTop: '0.75rem' }}>
            {occupiedTables} Dolu / {totalTables} Toplam Masa
          </div>
        </div>

        {/* KPI 4: Kritik Stok Uyarısı */}
        <div
          className="card"
          style={{
            borderColor: lowStockIngredients.length > 0 ? 'rgba(239, 68, 68, 0.4)' : '#27272a',
            background: lowStockIngredients.length > 0 ? 'rgba(239, 68, 68, 0.05)' : '#18181b',
            cursor: 'pointer',
          }}
          onClick={() => onNavigate('order-suggestions')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="card-title">{l('LowStockAlerts', 'Kritik Stok Uyarısı', 'Inventory')}</div>
              <div className="card-value" style={{ color: lowStockIngredients.length > 0 ? '#ef4444' : '#ffffff', fontSize: '1.8rem', marginTop: '0.25rem' }}>
                {lowStockIngredients.length}
              </div>
            </div>
            <div style={{ padding: '0.6rem', background: lowStockIngredients.length > 0 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)', borderRadius: '12px', color: lowStockIngredients.length > 0 ? '#ef4444' : '#a1a1aa' }}>
              <AlertTriangle size={24} />
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: lowStockIngredients.length > 0 ? '#ef4444' : '#a1a1aa', marginTop: '0.75rem' }}>
            {lowStockIngredients.length > 0 ? 'Tedarik alım emri bekleniyor' : 'Tüm stoklar yeterli'}
          </div>
        </div>
      </div>

      {/* Module Shortcuts Grid */}
      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '1rem', color: '#ffffff' }}>Modül Hızlı Yönlendirmeleri</h2>

      <div className="grid grid-cols-3" style={{ gap: '1.25rem' }}>
        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('pos')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}>
              <ShoppingBag size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>POS Hızlı Satış Terminali</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>Dokunmatik satış & canlı adisyon</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#10b981', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Terminali Aç</span> <ArrowRight size={16} />
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('kds')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
              <Flame size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>Mutfak Şefi Ekranı (KDS)</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>Canlı sipariş takibi & hazırlık</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#f59e0b', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Ekranı Aç</span> <ArrowRight size={16} />
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('tables')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7' }}>
              <Utensils size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>Masa Kat Planı</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>Salon ve teras masaları doluluk takibi</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#a855f7', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Haritayı Gör</span> <ArrowRight size={16} />
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('ingredients')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' }}>
              <Package size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>Hammadde & Envanter</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>{ingredients.length} hammadde stok takibi</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#3b82f6', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Depoyu Yönet</span> <ArrowRight size={16} />
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('recipes')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(236, 72, 153, 0.15)', color: '#ec4899' }}>
              <ChefHat size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>Reçete & Maliyet Hesabı</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>{recipes.length} reçeteli yemek kârlılık analizi</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#ec4899', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Reçeteleri Düzenle</span> <ArrowRight size={16} />
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => onNavigate('suppliers')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', marginBottom: '0.75rem' }}>
            <div style={{ padding: '0.6rem', borderRadius: '10px', background: 'rgba(14, 165, 233, 0.15)', color: '#0ea5e9' }}>
              <Truck size={22} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0 }}>Tedarikçiler & Satın Alma</h3>
              <p style={{ fontSize: '0.8rem', color: '#a1a1aa', margin: 0 }}>Firma alım siparişleri ve mal kabul</p>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#0ea5e9', fontSize: '0.85rem', fontWeight: 600, alignItems: 'center', gap: '0.25rem' }}>
            <span>Tedarikçileri Gör</span> <ArrowRight size={16} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardAnalytics;
