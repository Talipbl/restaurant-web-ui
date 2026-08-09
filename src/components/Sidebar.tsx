import React from 'react';
import { Grid, UtensilsCrossed, Package, ChefHat, Menu, X, LogOut, User as UserIcon, ShoppingBag } from 'lucide-react';
import type { User } from 'oidc-client-ts';
import { logout } from '../auth/authService';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user?: User | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  user
}) => {
  const menuItems = [
    { id: 'pos', name: 'POS Hızlı Satış (Dokunmatik)', icon: ShoppingBag },
    { id: 'categories', name: 'Kategori Yönetimi', icon: Grid },
    { id: 'ingredients', name: 'Hammadde Yönetimi', icon: Package },
    { id: 'products', name: 'Ürün Yönetimi', icon: UtensilsCrossed },
    { id: 'recipes', name: 'Reçete Yönetimi', icon: ChefHat },
  ];

  const handleLogout = async () => {
    if (window.confirm('Oturumu kapatmak istediğinize emin misiniz?')) {
      await logout();
    }
  };

  const username = user?.profile?.name || user?.profile?.preferred_username || user?.profile?.email || 'Kullanıcı';
  const tenantName = localStorage.getItem('__tenant');

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      <div className="mobile-header">
        <div className="sidebar-logo">
          <ChefHat className="sidebar-logo-icon" size={24} />
          <span className="sidebar-logo-text">GustoERP</span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button className="btn btn-danger btn-icon" onClick={handleLogout} title="Çıkış Yap" style={{ minWidth: '44px', minHeight: '44px' }}>
            <LogOut size={18} />
          </button>
          <button className="btn btn-secondary btn-icon" onClick={() => setIsOpen(!isOpen)} style={{ minWidth: '44px', minHeight: '44px' }}>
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
              return (
                <li key={item.id}>
                  <button
                    className={`sidebar-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsOpen(false);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '48px',
                      border: 'none',
                      background: 'none',
                      textAlign: 'left'
                    }}
                  >
                    <Icon className="sidebar-item-icon" />
                    <span>{item.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User Info & Logout Footer */}
        <div className="sidebar-footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', flexDirection: 'column', alignItems: 'stretch' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.75rem',
            padding: '0.625rem 0.75rem',
            borderRadius: '10px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0'
          }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: '#dcfce7',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <UserIcon size={18} />
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {username}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {tenantName ? `Kiracı: ${tenantName}` : 'Ana Kiracı (Host)'}
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="btn"
            style={{
              width: '100%',
              minHeight: '48px',
              justifyContent: 'center',
              gap: '0.5rem',
              color: '#dc2626',
              borderColor: '#fecaca',
              background: '#fef2f2',
              fontSize: '0.85rem'
            }}
          >
            <LogOut size={18} />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
