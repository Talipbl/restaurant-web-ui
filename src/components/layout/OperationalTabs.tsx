import React, { useMemo } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import {
  PackageCheck,
  ShoppingBag,
  Lightbulb,
  Undo2,
  Boxes,
  ArrowLeftRight,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { isBoxEnvironment } from '../../config/env';
import {
  OPERATIONAL_LAUNCHER_TILES,
  NAVIGATION_MODULES,
  isVisibleInCurrentEnvironment,
  type OperationalLauncherTile,
} from '../../config/navigation';

/**
 * Operasyon üst menüsünde yer almayan başlatıcı kartları:
 * - 'logistics': Sağ bölümde grup geçiş butonu olarak gösterilir.
 * - 'pos-delivery': Operasyon üst menüsünde yalnız Masa, Hızlı Satış, Mutfak, Siparişler ve Kasa yer alır.
 */
const EXCLUDED_OPERATIONAL_TAB_IDS = new Set(['logistics', 'pos-delivery']);

/** Geçerli kullanıcı ve ortam için görünür operasyon menüsü sekmeleri. */
export function useVisibleOperationalTabs(): OperationalLauncherTile[] {
  const { isGranted } = usePermission();
  const isBox = isBoxEnvironment();

  return useMemo(
    () =>
      OPERATIONAL_LAUNCHER_TILES.filter((tile) => {
        if (EXCLUDED_OPERATIONAL_TAB_IDS.has(tile.id)) return false;
        if (tile.requiredPermission && !isGranted(tile.requiredPermission)) return false;
        if (tile.requiredAnyPermissions && !tile.requiredAnyPermissions.some((p) => isGranted(p))) return false;
        return isVisibleInCurrentEnvironment(tile.availableInBox, isBox);
      }),
    [isGranted, isBox],
  );
}

export interface LogisticsTab {
  id: string;
  path: string;
  nameKey: string;
  defaultName: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  requiredPermission?: string;
  availableInBox?: boolean;
}

/**
 * Depo & Mal Kabul üst menü sekmeleri:
 * 1. Mal Kabul Belgeleri
 * 2. Satın Alma Siparişleri
 * 3. Otomatik Sipariş Önerileri
 * 4. Tedarikçiye İadeler
 * 5. Stok Sayımı
 * 6. Stok Transferleri
 */
export const LOGISTICS_TABS: LogisticsTab[] = [
  {
    id: 'goods-receipts',
    path: '/goods-receipts',
    nameKey: 'GoodsReceipts',
    defaultName: 'Mal Kabul Belgeleri',
    icon: PackageCheck,
    requiredPermission: 'Procurement.GoodsReceipts.View',
    availableInBox: true,
  },
  {
    id: 'purchase-orders',
    path: '/purchase-orders',
    nameKey: 'PurchaseOrders',
    defaultName: 'Satın Alma Siparişleri',
    icon: ShoppingBag,
    requiredPermission: 'Procurement.PurchaseOrders.View',
    availableInBox: true,
  },
  {
    id: 'order-suggestions',
    path: '/order-suggestions',
    nameKey: 'OrderSuggestions',
    defaultName: 'Otomatik Sipariş Önerileri',
    icon: Lightbulb,
    requiredPermission: 'Procurement.OrderSuggestions.View',
    availableInBox: false,
  },
  {
    id: 'supplier-returns',
    path: '/supplier-returns',
    nameKey: 'SupplierReturns',
    defaultName: 'Tedarikçiye İadeler',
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
    defaultName: 'Stok Transferleri',
    icon: ArrowLeftRight,
    requiredPermission: 'Inventory.StockTransfers.View',
    availableInBox: true,
  },
];

/** Geçerli kullanıcı ve ortam için görünür Depo & Mal Kabul sekmeleri. */
export function useVisibleLogisticsTabs(): LogisticsTab[] {
  const { isGranted } = usePermission();
  const isBox = isBoxEnvironment();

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

  return useMemo(() => {
    return LOGISTICS_TABS.filter((tab) => {
      const navMeta = navSubItemMetaMap.get(tab.path);
      const effectiveAvailableInBox = navMeta?.availableInBox ?? tab.availableInBox;
      const effectiveReqPermission = navMeta?.requiredPermission ?? tab.requiredPermission;
      const effectiveReqAny = navMeta?.requiredAnyPermissions;

      if (!isVisibleInCurrentEnvironment(effectiveAvailableInBox, isBox)) {
        return false;
      }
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

/** Operasyon grubundaki ekranlar arası geçiş menüsü (üst bar). */
export const OperationalTabsNav: React.FC<{ tabs: OperationalLauncherTile[] }> = ({ tabs }) => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (tabs.length === 0) return null;

  const isActive = (tilePath: string) => {
    const [tileRoute] = tilePath.split('?');
    return pathname === tileRoute || pathname.startsWith(`${tileRoute}/`);
  };

  return (
    <nav className="logistics-tabs-nav operational-tabs-nav" aria-label="Operasyon Ekranları" data-testid="operational-tabs-nav">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const label = l(tab.titleKey, tab.defaultTitle);
        const active = isActive(tab.path);
        return (
          <button
            key={tab.id}
            type="button"
            className={`logistics-tab-btn ${active ? 'active' : ''}`}
            onClick={() => navigate({ to: tab.path as never })}
            title={label}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            data-testid={`operational-tab-${tab.id}`}
          >
            <Icon size={16} />
            <span className="logistics-tab-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};

/** Depo & Mal Kabul grubundaki ekranlar arası geçiş menüsü (üst bar). */
export const LogisticsTabsNav: React.FC<{ tabs: LogisticsTab[] }> = ({ tabs }) => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (tabs.length === 0) return null;

  const isTabActive = (tabPath: string) => {
    return pathname === tabPath || pathname.startsWith(`${tabPath}/`);
  };

  return (
    <nav
      className="logistics-tabs-nav operational-tabs-nav"
      aria-label="Depo ve Lojistik Ekranları"
      data-testid="logistics-tabs-nav"
    >
      {tabs.map((tab) => {
        const active = isTabActive(tab.path);
        const Icon = tab.icon;
        const label = l(tab.nameKey, tab.defaultName);
        return (
          <button
            key={tab.id}
            type="button"
            className={`logistics-tab-btn ${active ? 'active' : ''}`}
            onClick={() => navigate({ to: tab.path as never })}
            title={label}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            data-testid={`logistics-tab-${tab.id}`}
          >
            <Icon size={16} />
            <span className="logistics-tab-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default OperationalTabsNav;
