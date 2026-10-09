import React from 'react';
import { Link, useRouterState, useNavigate } from '@tanstack/react-router';
import {
  PackageCheck,
  ShoppingBag,
  Undo2,
  Boxes,
  ArrowLeftRight,
  Lightbulb,
  Factory,
  Truck,
  Monitor,
  LayoutDashboard,
  Barcode,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import { BranchConnectionBadge } from '../common/BranchConnectionBadge';
import LanguageSelector from '../common/LanguageSelector';
import ThemeToggle from '../common/ThemeToggle';

interface LogisticsTab {
  id: string;
  path: string;
  nameKey: string;
  defaultName: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  requiredPermission?: string;
}

const LOGISTICS_TABS: LogisticsTab[] = [
  {
    id: 'goods-receipts',
    path: '/goods-receipts',
    nameKey: 'GoodsReceipts',
    defaultName: 'Mal Kabul',
    icon: PackageCheck,
  },
  {
    id: 'purchase-orders',
    path: '/purchase-orders',
    nameKey: 'PurchaseOrders',
    defaultName: 'Satın Alma',
    icon: ShoppingBag,
  },
  {
    id: 'supplier-returns',
    path: '/supplier-returns',
    nameKey: 'SupplierReturns',
    defaultName: 'Tedarikçi İade',
    icon: Undo2,
    requiredPermission: 'Procurement.SupplierReturns.View',
  },
  {
    id: 'stock-counts',
    path: '/stock-counts',
    nameKey: 'StockCounts',
    defaultName: 'Stok Sayımı',
    icon: Boxes,
  },
  {
    id: 'stock-transfers',
    path: '/stock-transfers',
    nameKey: 'StockTransfers',
    defaultName: 'Transferler',
    icon: ArrowLeftRight,
  },
  {
    id: 'order-suggestions',
    path: '/order-suggestions',
    nameKey: 'OrderSuggestions',
    defaultName: 'Sipariş Önerileri',
    icon: Lightbulb,
  },
  {
    id: 'production-orders',
    path: '/production-orders',
    nameKey: 'ProductionOrders',
    defaultName: 'Üretim',
    icon: Factory,
  },
  {
    id: 'suppliers',
    path: '/suppliers',
    nameKey: 'Suppliers',
    defaultName: 'Tedarikçiler',
    icon: Truck,
  },
];

export const LogisticsHeader: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const visibleTabs = LOGISTICS_TABS.filter((tab) => {
    if (tab.requiredPermission && !isGranted(tab.requiredPermission)) {
      return false;
    }
    return true;
  });

  const isTabActive = (tabPath: string) => {
    return pathname === tabPath || pathname.startsWith(tabPath + '/');
  };

  return (
    <header className="logistics-top-header">
      {/* Sol Bölüm: Logo & Şube Bilgisi */}
      <div className="logistics-header-left">
        <div className="logistics-brand-badge">
          <span className="logistics-brand-title">GustoERP</span>
          <span className="logistics-brand-sub">DEPO & LOJİSTİK</span>
        </div>

        <OrganizationUnitSelector variant="navbar" />
        <BranchConnectionBadge />
      </div>

      {/* Orta Bölüm: Lojistik Sekmeleri */}
      <nav className="logistics-tabs-nav" aria-label="Depo ve Lojistik Ekranları">
        {visibleTabs.map((tab) => {
          const active = isTabActive(tab.path);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              to={tab.path}
              className={`logistics-tab-btn ${active ? 'active' : ''}`}
              title={l(tab.nameKey, tab.defaultName)}
            >
              <Icon size={16} />
              <span className="logistics-tab-label">
                {l(tab.nameKey, tab.defaultName)}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Sağ Bölüm: Mod Geçişleri, Dil ve Tema */}
      <div className="logistics-header-right">
        {/* Hızlı POS Satış Moduna Geçiş */}
        <button
          type="button"
          className="logistics-pos-btn"
          onClick={() => navigate({ to: '/pos' })}
          title={l('SwitchToPos', 'POS Satış Moduna Geç')}
        >
          <Monitor size={15} />
          <span className="hidden md:inline">{l('PosTerminal', 'POS Satış')}</span>
        </button>

        {/* Yönetim Paneline Dönüş */}
        <button
          type="button"
          className="logistics-management-btn"
          onClick={() => navigate({ to: '/dashboard' })}
          title={l('SwitchToManagement', 'Yönetim Moduna Geç')}
        >
          <LayoutDashboard size={15} />
          <span className="hidden md:inline">{l('Management', 'Yönetim')}</span>
        </button>

        <LanguageSelector />
        <ThemeToggle />
      </div>
    </header>
  );
};

export default LogisticsHeader;
