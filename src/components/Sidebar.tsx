import React, { useState, useEffect } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import {
  ChefHat,
  Menu,
  X,
  LogOut,
  Monitor,
  UtensilsCrossed,
  LayoutDashboard,
  Package,
  Boxes,
  Truck,
  ChevronDown,
  ChevronRight,
  Circle,
  Lock,
} from 'lucide-react';
import type { User } from 'oidc-client-ts';
import { logout } from '../auth/authService';
import { useLocalization } from '../context/AbpContext';
import LanguageSelector from './common/LanguageSelector';
import OrganizationUnitSelector from './common/OrganizationUnitSelector';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user?: User | null;
}

interface SubMenuItem {
  id: string;
  path: string;
  name: string;
}

interface MenuItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number; color?: string }>;
  path?: string;
  subItems?: SubMenuItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  user
}) => {
  const { l } = useLocalization();
  const location = useLocation();

  // ── 3-TIER SIDEBAR ARCHITECTURE ──────────────────────────────────────────
  const modules: MenuItem[] = [
    {
      id: 'dashboard',
      name: l('Dashboard', 'Genel Bakış'),
      icon: LayoutDashboard,
      path: '/dashboard',
    },
    {
      id: 'pos-tables-module',
      name: l('PosTerminal', 'Hızlı Satış & Masa Düzeni'),
      icon: Monitor,
      path: '/pos',
      subItems: [
        { id: 'pos', path: '/pos', name: l('PosTerminal', 'POS Sipariş Ekranı') },
        { id: 'tables', path: '/tables', name: l('Tables', 'Masa Düzeni & Salon') },
      ],
    },
    {
      id: 'kds-module',
      name: l('KitchenDisplay', 'Mutfak Ekranı (KDS)'),
      icon: UtensilsCrossed,
      path: '/kds',
    },
    {
      id: 'product-module',
      name: l('Products', 'Ürün & Reçete Yönetimi'),
      icon: Package,
      path: '/products',
      subItems: [
        { id: 'products', path: '/products', name: l('Products', 'Ürün - Fiyat Kataloğu') },
        { id: 'categories', path: '/categories', name: l('ProductCategories', 'Kategori Yönetimi') },
        { id: 'recipes', path: '/recipes', name: l('Recipes', 'Reçete Yönetimi') },
      ],
    },
    {
      id: 'inventory-module',
      name: l('Ingredients', 'Stok & Envanter Takibi'),
      icon: Boxes,
      path: '/ingredients',
      subItems: [
        { id: 'ingredients', path: '/ingredients', name: l('Ingredients', 'Stok Takibi') },
        { id: 'stock-transactions', path: '/stock-transactions', name: l('StockTransactions', 'Stok Hareketleri & Raporlar') },
        { id: 'stock-transfers', path: '/stock-transfers', name: l('StockTransfers', 'Stok Transferleri') },
        { id: 'stock-counts', path: '/stock-counts', name: l('StockCounts', 'Stok Sayımı') },
        { id: 'production-orders', path: '/production-orders', name: l('ProductionOrders', 'Üretim Emirleri') },
      ],
    },
    {
      id: 'purchase-module',
      name: l('Suppliers', 'Mal Kabul & Satın Alma'),
      icon: Truck,
      path: '/suppliers',
      subItems: [
        { id: 'suppliers', path: '/suppliers', name: l('Suppliers', 'Mal Kabul & Tedarikçiler') },
        { id: 'supplier-pricing', path: '/supplier-pricing', name: l('SupplierPricing', 'Tedarikçi Fiyat Listesi') },
        { id: 'order-suggestions', path: '/order-suggestions', name: l('OrderSuggestions', 'Otomatik Sipariş Önerileri') },
        { id: 'purchase-orders', path: '/purchase-orders', name: l('PurchaseOrders', 'Satın Alma Siparişleri') },
      ],
    },
    {
      id: 'settings',
      name: l('Settings', 'Sistem Ayarları'),
      icon: Lock,
      path: '/settings',
    },
    {
      id: 'admin',
      name: l('AdminManagement', 'Yönetim & Yetkiler'),
      icon: Lock,
      path: '/admin',
    },
  ];

  // Accordion state for expandable sub-menus
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  // Auto-expand module containing active route
  useEffect(() => {
    const currentPath = location.pathname;
    const initialExpanded: Record<string, boolean> = {};

    modules.forEach((mod) => {
      if (mod.subItems && mod.subItems.some((sub) => sub.path === currentPath)) {
        initialExpanded[mod.id] = true;
      }
    });

    setExpandedModules((prev) => ({ ...prev, ...initialExpanded }));
  }, [location.pathname]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleLogout = async () => {
    console.log('[handleLogout] click, before confirm');
    const ok = window.confirm(l('AreYouSureToLogout', 'Oturumu kapatmak / kasayı kilitlemek istediğinize emin misiniz?', 'Shared'));
    console.log('[handleLogout] confirm result:', ok);
    if (ok) {
      await logout();
    }
  };

  const username = user?.profile?.name || user?.profile?.preferred_username || user?.profile?.email || 'Caner Yıldız';
  const roleName = 'Yönetici / Kasadar';

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(false)}
      />

      {/* Mobile / POS Quick Header */}
      <div className="mobile-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon-wrapper">
            <ChefHat size={20} />
          </div>
          <span className="sidebar-logo-text">Gusto<span>ERP</span></span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <OrganizationUnitSelector variant="navbar" />
          <LanguageSelector />
          <button className="btn btn-danger btn-icon" onClick={handleLogout} title={l('Logout', 'Çıkış Yap', 'Shared')} style={{ minWidth: '40px', minHeight: '40px' }}>
            <LogOut size={18} />
          </button>
          <button className="btn btn-secondary btn-icon" onClick={() => setIsOpen(!isOpen)} style={{ minWidth: '40px', minHeight: '40px' }}>
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* 3-TIER VERTICAL SIDEBAR */}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        {/* ── 1. TOP SECTION (Üst Kısım: Marka & Şube Bilgisi) ───────────────── */}
        <div className="sidebar-top">
          {/* Desktop/Tablet Logo & Business Name */}
          <Link to="/dashboard" className="sidebar-logo" style={{ textDecoration: 'none' }}>
            <div className="sidebar-logo-icon-wrapper">
              <ChefHat size={20} />
            </div>
            <span className="sidebar-logo-text">Gusto<span>ERP</span></span>
          </Link>

          {/* Functional Sidebar Branch Selector Dropdown */}
          <OrganizationUnitSelector variant="sidebar" />
        </div>

        <div className="sidebar-divider" />

        {/* ── 2. MIDDLE SECTION (Orta Kısım: Öncelikli Operasyonel Navigasyon) ── */}
        <div className="sidebar-middle" style={{ flex: 1, overflowY: 'auto' }}>
          {/* Vibrant Quick Action POS & KDS Buttons */}
          <div className="sidebar-quick-actions">
            <Link
              to="/pos"
              className={`sidebar-quick-btn primary ${location.pathname === '/pos' ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)',
                fontWeight: 700,
              }}
            >
              <Monitor size={18} />
              <span>Hızlı POS Satış</span>
            </Link>
            <Link
              to="/kds"
              className={`sidebar-quick-btn secondary ${location.pathname === '/kds' ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
              style={{
                background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(217, 119, 6, 0.3)',
                fontWeight: 700,
                border: 'none',
              }}
            >
              <UtensilsCrossed size={18} />
              <span>Mutfak Ekranı KDS</span>
            </Link>
          </div>

          <div className="sidebar-divider" style={{ margin: '0.65rem 0' }} />

          <nav>
            <ul className="sidebar-menu">
              {modules.map((mod) => {
                const Icon = mod.icon;
                const hasSub = !!mod.subItems && mod.subItems.length > 0;
                const isParentActive = hasSub
                  ? mod.subItems?.some((sub) => sub.path === location.pathname)
                  : location.pathname === mod.path;
                const isExpanded = !!expandedModules[mod.id];

                return (
                  <li key={mod.id}>
                    {hasSub ? (
                      <div>
                        <div
                          className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                          style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                          onClick={() => toggleModule(mod.id)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <Icon className="sidebar-item-icon" />
                            <span>{mod.name}</span>
                          </div>
                          {isExpanded ? (
                            <ChevronDown size={14} color={isParentActive ? '#012130' : '#94A3B8'} />
                          ) : (
                            <ChevronRight size={14} color={isParentActive ? '#012130' : '#94A3B8'} />
                          )}
                        </div>

                        {isExpanded && (
                          <ul className="sidebar-submenu">
                            {mod.subItems?.map((sub) => {
                              const isSubActive = location.pathname === sub.path;
                              return (
                                <li key={sub.id}>
                                  <Link
                                    to={sub.path}
                                    className={`sidebar-subitem ${isSubActive ? 'active' : ''}`}
                                    onClick={() => setIsOpen(false)}
                                  >
                                    <Circle size={5} fill={isSubActive ? '#FFB800' : 'none'} color={isSubActive ? '#FFB800' : '#64748B'} />
                                    <span>{sub.name}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <Link
                        to={mod.path!}
                        className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}
                      >
                        <Icon className="sidebar-item-icon" />
                        <span>{mod.name}</span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="sidebar-divider" />

        {/* ── 3. BOTTOM SECTION (Alt Kısım: Sistem & Kullanıcı) ──────────────── */}
        <div className="sidebar-bottom">
          {/* Vardiya / Kasa Kilitle Button */}
          <button
            type="button"
            onClick={handleLogout}
            className="btn"
            style={{
              width: '100%',
              justifyContent: 'center',
              gap: '0.5rem',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#FCA5A5',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              fontSize: '0.8rem',
              padding: '0.55rem 0.75rem',
              marginBottom: '0.65rem',
              borderRadius: '10px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title="Vardiya Kapat / Kasa Kilitle"
          >
            <Lock size={15} />
            <span>Vardiya / Kasa Kilitle</span>
          </button>

          {/* Active Employee User Profile Box */}
          <div className="user-profile-box">
            <div className="user-avatar-container">
              <div className="user-avatar-badge">
                {username.charAt(0).toUpperCase()}
              </div>
              <div className="user-status-dot" title="Çevrimiçi" />
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.825rem', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {username}
              </div>
              <div style={{ fontSize: '0.725rem', color: '#94A3B8' }}>
                {roleName}
              </div>
            </div>
            <button
              onClick={handleLogout}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                padding: '0.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '6px',
                transition: 'color 0.2s ease',
              }}
              title="Çıkış Yap"
              onMouseEnter={(e) => (e.currentTarget.style.color = '#EF4444')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
