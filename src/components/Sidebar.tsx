import React from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import {
  ChefHat,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Utensils,
  ShoppingBag,
  Package,
  Users,
  BarChart3,
  Settings,
} from 'lucide-react';
import type { User } from 'oidc-client-ts';
import { logout } from '../auth/authService';
import { useLocalization, usePermission } from '../context/AbpContext';
import LanguageSelector from './common/LanguageSelector';
import OrganizationUnitSelector from './common/OrganizationUnitSelector';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user?: User | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  user
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const location = useLocation();

  const menuItems = [
    { id: 'dashboard', path: '/dashboard', name: 'Panel', icon: LayoutDashboard },
    { id: 'tables', path: '/tables', name: l('Tables', 'Masa Düzeni', 'Order'), icon: Utensils, permission: 'Order.Tables' },
    { id: 'pos', path: '/pos', name: l('Pos', 'Sipariş Yönetimi', 'Order'), icon: ShoppingBag, permission: 'Order.Orders' },
    { id: 'ingredients', path: '/ingredients', name: l('Ingredients', 'Stok & Envanter', 'Inventory'), icon: Package, permission: 'Inventory.Ingredients' },
    { id: 'admin', path: '/admin', name: l('Admin', 'Personel', 'Shared'), icon: Users, permission: 'Shared' },
    { id: 'stock-transactions', path: '/stock-transactions', name: l('StockTransactions', 'Raporlar', 'Inventory'), icon: BarChart3, permission: 'Inventory.StockTransactions' },
  ].filter(item => !item.permission || isGranted(item.permission));

  const handleLogout = async () => {
    if (window.confirm(l('AreYouSureToLogout', 'Oturumu kapatmak istediğinize emin misiniz?', 'Shared'))) {
      await logout();
    }
  };

  const username = user?.profile?.name || user?.profile?.preferred_username || user?.profile?.email || 'Caner Yıldız';
  const roleName = 'Yönetici';

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(false)}
      />

      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="sidebar-logo">
          <ChefHat className="sidebar-logo-icon" size={24} />
          <span className="sidebar-logo-text">GustoERP</span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <OrganizationUnitSelector />
          <LanguageSelector />
          <button className="btn btn-danger btn-icon" onClick={handleLogout} title={l('Logout', 'Çıkış Yap', 'Shared')} style={{ minWidth: '40px', minHeight: '40px' }}>
            <LogOut size={18} />
          </button>
          <button className="btn btn-secondary btn-icon" onClick={() => setIsOpen(!isOpen)} style={{ minWidth: '40px', minHeight: '40px' }}>
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <ChefHat className="sidebar-logo-icon" size={28} />
          <span className="sidebar-logo-text">GustoERP</span>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto' }}>
          <ul className="sidebar-menu">
            {menuItems.map(item => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || (item.path === '/dashboard' && location.pathname === '/');
              return (
                <li key={item.id}>
                  <Link
                    to={item.path}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => setIsOpen(false)}
                  >
                    <Icon className="sidebar-item-icon" />
                    <span>{item.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer Area: Settings & User Profile Box */}
        <div className="sidebar-footer">
          <Link
            to="/settings"
            className={`sidebar-item ${location.pathname === '/settings' ? 'active' : ''}`}
            onClick={() => setIsOpen(false)}
          >
            <Settings className="sidebar-item-icon" />
            <span>Ayarlar</span>
          </Link>

          {/* User Profile Card matching mockup */}
          <div className="user-profile-box">
            <div className="user-avatar-badge">
              {username.charAt(0).toUpperCase()}
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
