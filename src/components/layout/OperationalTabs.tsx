import React, { useMemo } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { isBoxEnvironment } from '../../config/env';
import {
  OPERATIONAL_LAUNCHER_TILES,
  isVisibleInCurrentEnvironment,
  type OperationalLauncherTile,
} from '../../config/navigation';

/** Depo & Lojistik kutucuğu operasyon menüsünde sekme değil, grup geçiş düğmesidir. */
const LOGISTICS_TILE_ID = 'logistics';

/** Geçerli kullanıcı ve ortam için görünür operasyon menüsü sekmeleri. */
export function useVisibleOperationalTabs(): OperationalLauncherTile[] {
  const { isGranted } = usePermission();
  const isBox = isBoxEnvironment();

  return useMemo(
    () =>
      OPERATIONAL_LAUNCHER_TILES.filter((tile) => {
        if (tile.id === LOGISTICS_TILE_ID) return false;
        if (tile.requiredPermission && !isGranted(tile.requiredPermission)) return false;
        if (tile.requiredAnyPermissions && !tile.requiredAnyPermissions.some((p) => isGranted(p))) return false;
        return isVisibleInCurrentEnvironment(tile.availableInBox, isBox);
      }),
    [isGranted, isBox],
  );
}

const getServiceType = (search: unknown): string | null => {
  if (!search) return null;
  if (typeof search === 'string') return new URLSearchParams(search).get('serviceType');
  const value = (search as Record<string, unknown>).serviceType;
  return typeof value === 'string' ? value : null;
};

/** Operasyon grubundaki ekranlar arası geçiş menüsü (üst bar). */
export const OperationalTabsNav: React.FC<{ tabs: OperationalLauncherTile[] }> = ({ tabs }) => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => (s.location as { search?: unknown }).search });

  if (tabs.length === 0) return null;

  const isActive = (tilePath: string) => {
    const [tileRoute, tileQuery] = tilePath.split('?');
    const routeMatches = pathname === tileRoute || pathname.startsWith(`${tileRoute}/`);
    if (!routeMatches) return false;
    if (!tileQuery) return true;
    return new URLSearchParams(tileQuery).get('serviceType') === getServiceType(search);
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

export default OperationalTabsNav;
