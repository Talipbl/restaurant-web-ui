import React from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import {
  Grid,
  UtensilsCrossed,
  Package,
  ChefHat,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  ShoppingBag,
  Utensils,
  Flame,
  Truck,
  ShoppingCart,
  LayoutDashboard,
  ClipboardList,
  History,
  ArrowLeftRight,
  DollarSign,
  Settings,
  Shield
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
    { id: 'dashboard', path: '/dashboard', name: l('Dashboard', 'Ana Sayfa (ERP Portal)', 'Shared'), icon: LayoutDashboard },
    { id: 'pos', path: '/pos', name: l('PosTerminal', 'POS Hızlı Satış', 'Order'), icon: ShoppingBag, permission: 'Order.Orders' },
    { id: 'kds', path: '/kds', name: l('KitchenDisplay', 'Mutfak Ekranı (KDS)', 'Order'), icon: Flame, permission: 'Order.Orders' },
    { id: 'tables', path: '/tables', name: l('Tables', 'Masa Yönetimi', 'Order'), icon: Utensils, permission: 'Order.Tables' },
    { id: 'categories', path: '/categories', name: l('ProductCategories', 'Kategori Yönetimi', 'Product'), icon: Grid, permission: 'Product.ProductCategories' },
    { id: 'ingredients', path: '/ingredients', name: l('Ingredients', 'Hammadde Yönetimi', 'Inventory'), icon: Package, permission: 'Inventory.Ingredients' },
    { id: 'suppliers', path: '/suppliers', name: l('Suppliers', 'Tedarikçi Yönetimi', 'Inventory'), icon: Truck, permission: 'Inventory.Suppliers' },
    { id: 'supplier-pricing', path: '/supplier-pricing', name: l('SupplierPricing', 'Tedarikçi Fiyatlandırma', 'Inventory'), icon: DollarSign, permission: 'Inventory.Suppliers' },
    { id: 'order-suggestions', path: '/order-suggestions', name: l('OrderSuggestions', 'Sipariş Önerileri', 'Inventory'), icon: ShoppingCart, permission: 'Inventory.PurchaseOrders' },
    { id: 'purchase-orders', path: '/purchase-orders', name: l('PurchaseOrders', 'Satın Alma Siparişleri', 'Inventory'), icon: ShoppingBag, permission: 'Inventory.PurchaseOrders' },
    { id: 'stock-transfers', path: '/stock-transfers', name: l('StockTransfers', 'Şubeler Arası Transfer', 'Inventory'), icon: ArrowLeftRight, permission: 'Inventory.StockTransactions' },
    { id: 'stock-counts', path: '/stock-counts', name: l('StockCounts', 'Stok Sayımı', 'Inventory'), icon: ClipboardList, permission: 'Inventory.StockCounts' },
    { id: 'stock-transactions', path: '/stock-transactions', name: l('StockTransactions', 'Stok Hareketleri', 'Inventory'), icon: History, permission: 'Inventory.StockTransactions' },
    { id: 'production-orders', path: '/production-orders', name: l('ProductionOrders', 'Üretim Emirleri', 'Inventory'), icon: Utensils, permission: 'Inventory.ProductionOrders' },
    { id: 'products', path: '/products', name: l('Products', 'Ürün Yönetimi', 'Product'), icon: UtensilsCrossed, permission: 'Product.Products' },
    { id: 'recipes', path: '/recipes', name: l('Recipes', 'Reçete Yönetimi', 'Recipe'), icon: ChefHat, permission: 'Recipe.Recipes' },
    { id: 'settings', path: '/settings', name: l('Settings', 'Sistem Ayarları', 'Shared'), icon: Settings },
    { id: 'admin', path: '/admin', name: l('AdminManagement', 'Kullanıcı & Rol Yönetimi', 'Shared'), icon: Shield },
  ].filter(item => !item.permission || isGranted(item.permission));

  const handleLogout = async () => {
    if (window.confirm(l('AreYouSureToLogout', 'Oturumu kapatmak istediğinize emin misiniz?', 'Shared'))) {
      await logout();
    }
  };

  const username = user?.profile?.name || user?.profile?.preferred_username || user?.profile?.email || l('User', 'Kullanıcı', 'Shared');
  const tenantName = localStorage.getItem('__tenant');

  return (
    <>
      {/* Mobile Header */}
      <div className="mobile-header">
        <div className="sidebar-logo">
          <ChefHat className="sidebar-logo-icon" size={24} />
          <span className="sidebar-logo-text">GustoERP</span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <OrganizationUnitSelector />
          <LanguageSelector />
          <button className="btn btn-danger btn-icon" onClick={handleLogout} title={l('Logout', 'Çıkış Yap', 'Shared')} style={{ minWidth: '44px', minHeight: '44px' }}>
            <LogOut size={18} />
          </button>
          <button className="btn btn-secondary btn-icon" onClick={() => setIsOpen(!isOpen)} style={{ minWidth: '44px', minHeight: '44px' }}>
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-logo" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'stretch' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ChefHat className="sidebar-logo-icon" size={28} />
              <span className="sidebar-logo-text">GustoERP</span>
            </div>
            <LanguageSelector />
          </div>

          {/* Organizasyon Birimi / Şube Seçici */}
          <div style={{ marginTop: '0.25rem' }}>
            <OrganizationUnitSelector />
          </div>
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
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      width: '100%',
                      minHeight: '48px',
                      textDecoration: 'none'
                    }}
                  >
                    <Icon className="sidebar-item-icon" />
                    <span>{item.name}</span>
                  </Link>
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
                {tenantName ? `${l('Tenant', 'Kiracı', 'Shared')}: ${tenantName}` : l('HostTenant', 'Ana Kiracı (Host)', 'Shared')}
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
            <span>{l('Logout', 'Çıkış Yap', 'Shared')}</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
