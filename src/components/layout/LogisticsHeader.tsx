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
  UtensilsCrossed,
  LayoutDashboard,
  ArrowLeft,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { isBoxEnvironment } from '../../config/env';
import {
  PERMISSION_WORKSPACE_MANAGEMENT,
  isVisibleInCurrentEnvironment,
  NAVIGATION_MODULES,
} from '../../config/navigation';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import ThemeToggle from '../common/ThemeToggle';
import OperationalConnectionBadge from './OperationalConnectionBadge';
import HeaderUserMenu from './HeaderUserMenu';
import FullscreenToggle from './FullscreenToggle';
import { useVisibleOperationalTabs } from './OperationalTabs';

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

/** Geçerli kullanıcı ve ortam için görünür Depo & Lojistik sekmeleri (FED-207). */
export function useVisibleLogisticsTabs(): LogisticsTab[] {
  const { isGranted } = usePermission();
  const isBox = isBoxEnvironment();

  // NAVIGATION_MODULES'tan subItem meta verilerini toplayan lookup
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
  return useMemo(() => {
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
}

export const LogisticsHeader: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const canAccessManagement = isGranted(PERMISSION_WORKSPACE_MANAGEMENT);
  const visibleTabs = useVisibleLogisticsTabs();
  const operationalTabs = useVisibleOperationalTabs();
  // Operasyon grubuna geçiş: görünür ilk operasyon ekranına gider
  const operationsTarget = operationalTabs[0]?.path;

  const isTabActive = (tabPath: string) => {
    return pathname === tabPath || pathname.startsWith(tabPath + '/');
  };

  return (
    <header className="logistics-top-header" data-testid="logistics-top-header">
      {/* Sol Bölüm: Ana Ekrana Dön + Logo & Şube Bilgisi */}
      <div className="logistics-header-left">
        <button
          type="button"
          onClick={() => navigate({ to: '/home' })}
          className="operational-back-btn"
          title={l('BackToHome', 'Ana Ekrana Dön')}
          aria-label={l('BackToHome', 'Ana Ekrana Dön')}
          data-testid="logistics-home-btn"
        >
          <ArrowLeft size={22} />
        </button>

        <div className="operational-logo-box hidden sm:flex" aria-label="GustoERP">
          <span className="operational-logo-letter">G</span>
        </div>

        <div className="logistics-brand-badge hidden sm:flex">
          <span className="logistics-brand-title">GustoERP</span>
          <span className="logistics-brand-sub">DEPO & LOJİSTİK</span>
        </div>

        <OrganizationUnitSelector variant="navbar" />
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

      {/* Sağ Bölüm: Bağlantı, Grup Geçişleri, Tema, Tam Ekran ve Kullanıcı Menüsü */}
      <div className="logistics-header-right">
        <OperationalConnectionBadge />

        {/* Operasyon grubuna geçiş */}
        {operationsTarget && (
          <button
            type="button"
            className="operational-group-switch-btn"
            onClick={() => navigate({ to: operationsTarget as never })}
            title={l('SwitchToOperations', 'Operasyon Moduna Geç')}
            aria-label={l('SwitchToOperations', 'Operasyon Moduna Geç')}
            data-testid="logistics-operations-btn"
          >
            <UtensilsCrossed size={18} />
            <span className="hidden lg:inline">{l('Operations', 'Operasyon')}</span>
          </button>
        )}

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

        <ThemeToggle />
        <FullscreenToggle />
        <HeaderUserMenu />
      </div>
    </header>
  );
};

export default LogisticsHeader;