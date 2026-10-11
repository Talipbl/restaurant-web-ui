import React, { useMemo } from 'react';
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
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { isBoxEnvironment } from '../../config/env';
import {
  PERMISSION_WORKSPACE_MANAGEMENT,
  isVisibleInCurrentEnvironment,
  NAVIGATION_MODULES,
} from '../../config/navigation';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import { BranchConnectionBadge } from '../common/BranchConnectionBadge';
import LanguageSelector from '../common/LanguageSelector';
import ThemeToggle from '../common/ThemeToggle';

export interface LogisticsTab {
  id: string;
  path: string;
  nameKey: string;
  defaultName: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  requiredPermission?: string;
  availableInBox?: boolean;
}

export const LOGISTICS_TABS: LogisticsTab[] = [
  {
    id: 'goods-receipts',
    path: '/goods-receipts',
    nameKey: 'GoodsReceipts',
    defaultName: 'Mal Kabul',
    icon: PackageCheck,
    requiredPermission: 'Warehouse.GoodsReceipts.View',
    availableInBox: true,
  },
  {
    id: 'purchase-orders',
    path: '/purchase-orders',
    nameKey: 'PurchaseOrders',
    defaultName: 'Satın Alma',
    icon: ShoppingBag,
    requiredPermission: 'Procurement.PurchaseOrders.View',
    availableInBox: true,
  },
  {
    id: 'supplier-returns',
    path: '/supplier-returns',
    nameKey: 'SupplierReturns',
    defaultName: 'Tedarikçi İade',
    icon: Undo2,
    requiredPermission: 'Procurement.SupplierReturns.View',
    availableInBox: true,
  },
  {
    id: 'stock-counts',
    path: '/stock-counts',
    nameKey: 'StockCounts',
    defaultName: 'Stok Sayımı',
    icon: Boxes,
    requiredPermission: 'Inventory.StockCounts.View',
    availableInBox: true,
  },
  {
    id: 'stock-transfers',
    path: '/stock-transfers',
    nameKey: 'StockTransfers',
    defaultName: 'Transferler',
    icon: ArrowLeftRight,
    requiredPermission: 'Inventory.StockTransfers.View',
    availableInBox: true,
  },
  {
    id: 'order-suggestions',
    path: '/order-suggestions',
    nameKey: 'OrderSuggestions',
    defaultName: 'Sipariş Önerileri',
    icon: Lightbulb,
    requiredPermission: 'Procurement.OrderSuggestions.View',
    availableInBox: false,
  },
  {
    id: 'production-orders',
    path: '/production-orders',
    nameKey: 'ProductionOrders',
    defaultName: 'Üretim',
    icon: Factory,
    requiredPermission: 'Production.ProductionOrders.View',
    availableInBox: true,
  },
  {
    id: 'suppliers',
    path: '/suppliers',
    nameKey: 'Suppliers',
    defaultName: 'Tedarikçiler',
    icon: Truck,
    requiredPermission: 'Procurement.Suppliers.View',
    availableInBox: true,
  },
];

export const LogisticsHeader: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const isBox = isBoxEnvironment();
  const canAccessManagement = isGranted(PERMISSION_WORKSPACE_MANAGEMENT);

  // NAVIGATION_MODULES'tan subItem meta verilerini toplayan lookup (FED-207)
  const navSubItemMetaMap = useMemo(() => {
    const map = new Map<
      string,
      { requiredPermission?: string; requiredAnyPermissions?: string[]; availableInBox?: boolean }
    >();
    for (const mod of NAVIGATION_MODULES) {
      if (mod.subItems) {
        for (const sub of mod.subItems) {
          map.set(sub.path, {
            requiredPermission: sub.requiredPermission,
            requiredAnyPermissions: sub.requiredAnyPermissions,
            availableInBox: sub.availableInBox,
          });
        }
      }
    }
    return map;
  }, []);

  // Sekmeler NAVIGATION_MODULES'taki izin ve availableInBox bilgisiyle filtrelenir
  const visibleTabs = useMemo(() => {
    return LOGISTICS_TABS.filter((tab) => {
      const navMeta = navSubItemMetaMap.get(tab.path);
      const effectiveAvailableInBox = navMeta?.availableInBox ?? tab.availableInBox;
      const effectiveReqPermission = navMeta?.requiredPermission ?? tab.requiredPermission;
      const effectiveReqAny = navMeta?.requiredAnyPermissions;

      // 1. Kutu ortamı filtresi (Şube kutusunda yayınlanmayan ekranlar gizlenir)
      if (!isVisibleInCurrentEnvironment(effectiveAvailableInBox, isBox)) {
        return false;
      }

      // 2. İzin filtresi
      if (effectiveReqPermission && !isGranted(effectiveReqPermission)) {
        return false;
      }
      if (effectiveReqAny && !effectiveReqAny.some((p) => isGranted(p))) {
        return false;
      }

      return true;
    });
  }, [isBox, isGranted, navSubItemMetaMap]);

  const isTabActive = (tabPath: string) => {
    return pathname === tabPath || pathname.startsWith(tabPath + '/');
  };

  return (
    <header className="logistics-top-header" data-testid="logistics-top-header">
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
              aria-label={l(tab.nameKey, tab.defaultName)}
              data-testid={`logistics-tab-${tab.id}`}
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
        {/* Hızlı POS / Ana Ekran Moduna Geçiş (Kabul kriteri: POS düğmesi /home'a gider) */}
        <button
          type="button"
          className="logistics-pos-btn"
          onClick={() => navigate({ to: '/home' })}
          title={l('BackToHome', 'Ana Ekrana Dön')}
          aria-label={l('BackToHome', 'Ana Ekrana Dön')}
          data-testid="logistics-home-btn"
        >
          <Monitor size={15} />
          <span className="hidden md:inline">{l('OperationalHome', 'POS / Ana Ekran')}</span>
        </button>

        {/* Yönetim Paneline Dönüş (Kabul kriteri: Yalnız Shared.Workspaces.Management ile görünür) */}
        {canAccessManagement && (
          <button
            type="button"
            className="logistics-management-btn"
            onClick={() => navigate({ to: '/dashboard' })}
            title={l('SwitchToManagement', 'Yönetim Moduna Geç')}
            aria-label={l('SwitchToManagement', 'Yönetim Moduna Geç')}
            data-testid="logistics-management-btn"
          >
            <LayoutDashboard size={15} />
            <span className="hidden md:inline">{l('Management', 'Yönetim')}</span>
          </button>
        )}

        <LanguageSelector />
        <ThemeToggle />
      </div>
    </header>
  );
};

export default LogisticsHeader;
