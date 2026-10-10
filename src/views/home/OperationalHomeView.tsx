import React, { useMemo } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LifeBuoy, Settings as SettingsIcon, LayoutDashboard } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useBranchConnection } from '../../context/BranchConnectionContext';
import { isBoxEnvironment } from '../../config/env';
import {
  OPERATIONAL_LAUNCHER_TILES,
  isVisibleInCurrentEnvironment,
  PERMISSION_WORKSPACE_MANAGEMENT,
  type OperationalLauncherTile,
} from '../../config/navigation';
import { TouchTile } from '../../components/touch/TouchTile';
import { useTouchBreakpoint } from '../../hooks/useTouchBreakpoint';
import { useOperationalLauncherMetrics } from './useOperationalLauncherMetrics';
import { HomeStatusPanel } from './components/HomeStatusPanel';

export const OperationalHomeView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { state: branchConnState } = useBranchConnection();
  const { isTerminal, isTablet, isPhone } = useTouchBreakpoint();
  const navigate = useNavigate();

  const metrics = useOperationalLauncherMetrics();
  const isBox = isBoxEnvironment();
  const isOffline = branchConnState === 'offline' || branchConnState === 'branch_unreachable';
  const canAccessManagement = isGranted(PERMISSION_WORKSPACE_MANAGEMENT);

  // İzin ve Kutu Ortamı Filtresi
  const visibleTiles = useMemo(() => {
    return OPERATIONAL_LAUNCHER_TILES.filter((tile) => {
      // 1. İzin kontrolü
      if (tile.requiredPermission && !isGranted(tile.requiredPermission)) {
        return false;
      }
      if (tile.requiredAnyPermissions && !tile.requiredAnyPermissions.some((p) => isGranted(p))) {
        return false;
      }
      // 2. Kutu ortamı kontrolü
      if (!isVisibleInCurrentEnvironment(tile.availableInBox, isBox)) {
        return false;
      }
      return true;
    });
  }, [isGranted, isBox]);

  // Dinamik Alt Bilgi & Rozet Üretimi
  const getTileDynamicProps = (tile: OperationalLauncherTile) => {
    let subtitle = l(tile.subtitleKey, tile.defaultSubtitle);
    let badgeCount: number | undefined;
    let isDisabled = false;

    // Çevrimdışı kontrolü
    if (isOffline && tile.offlineCapability === 'disabled') {
      isDisabled = true;
      subtitle = l('OfflineRequiresInternet', 'İnternet bağlantısı gerekir');
    } else {
      // Dinamik metrik bağlama
      if (tile.id === 'tables') {
        if (metrics.tableOccupancy.totalCount !== null) {
          subtitle = `${metrics.tableOccupancy.occupiedCount ?? 0} / ${metrics.tableOccupancy.totalCount} ${l('TablesOccupied', 'masa dolu')}`;
        } else if (metrics.tableOccupancy.hasError) {
          subtitle = '—';
        }
      } else if (tile.id === 'pos-delivery') {
        if (metrics.deliveryPending.count !== null) {
          subtitle = `${metrics.deliveryPending.count} ${l('PendingDelivery', 'bekleyen paket')}`;
          badgeCount = metrics.deliveryPending.count > 0 ? metrics.deliveryPending.count : undefined;
        } else if (metrics.deliveryPending.hasError) {
          subtitle = '—';
        }
      } else if (tile.id === 'kds') {
        if (metrics.kitchenPending.count !== null) {
          subtitle = `${metrics.kitchenPending.count} ${l('PreparingItems', 'hazırlanan ürün')}`;
          badgeCount = metrics.kitchenPending.count > 0 ? metrics.kitchenPending.count : undefined;
        } else if (metrics.kitchenPending.hasError) {
          subtitle = '—';
        }
      } else if (tile.id === 'orders') {
        if (metrics.openOrders.count !== null) {
          subtitle = `${metrics.openOrders.count} ${l('OpenOrdersCount', 'açık adisyon')}`;
        } else if (metrics.openOrders.hasError) {
          subtitle = '—';
        }
      } else if (tile.id === 'cash-sessions') {
        if (metrics.cashSession.isOpen) {
          subtitle = `${metrics.cashSession.sessionName} · ${l('Open', 'Açık')}`;
        } else if (metrics.cashSession.hasError) {
          subtitle = '—';
        } else {
          subtitle = l('Closed', 'Kapalı');
        }
      }
    }

    return { subtitle, badgeCount, isDisabled };
  };

  const handleTileClick = (path: string) => {
    navigate({ to: path as any });
  };

  return (
    <div className="operational-home-container min-h-[calc(100vh-68px)] flex flex-col bg-slate-100/60 dark:bg-slate-900">
      {/* ── 1. TERMINAL DÜZENİ (≥ 1024px) ── */}
      {isTerminal && (
        <div className="flex flex-1 w-full" data-testid="home-terminal-layout">
          {/* Sol 330px Durum Paneli */}
          <HomeStatusPanel metrics={metrics} variant="terminal" />

          {/* Sağ Kolon: 3 Sütunlu Kart Izgarası */}
          <main className="flex-1 p-8 flex items-center justify-center">
            <div className="grid grid-cols-3 gap-6 w-full max-w-5xl">
              {visibleTiles.map((tile) => {
                const { subtitle, badgeCount, isDisabled } = getTileDynamicProps(tile);
                return (
                  <TouchTile
                    key={tile.id}
                    title={l(tile.titleKey, tile.defaultTitle)}
                    subtitle={subtitle}
                    icon={tile.icon}
                    badgeCount={badgeCount}
                    variant={tile.variant}
                    disabled={isDisabled}
                    onClick={() => handleTileClick(tile.path)}
                    className="shadow-sm hover:shadow-md transition-shadow"
                  />
                );
              })}
            </div>
          </main>
        </div>
      )}

      {/* ── 2. TABLET DÜZENİ (600px - 1023px) ── */}
      {isTablet && (
        <div className="flex flex-col flex-1 p-6 gap-6" data-testid="home-tablet-layout">
          {/* Üst Durum Şeridi */}
          <HomeStatusPanel metrics={metrics} variant="tablet" />

          {/* 3 Sütunlu Kart Izgarası */}
          <main className="grid grid-cols-3 gap-4 flex-1 items-center">
            {visibleTiles.map((tile) => {
              const { subtitle, badgeCount, isDisabled } = getTileDynamicProps(tile);
              return (
                <TouchTile
                  key={tile.id}
                  title={l(tile.titleKey, tile.defaultTitle)}
                  subtitle={subtitle}
                  icon={tile.icon}
                  badgeCount={badgeCount}
                  variant={tile.variant}
                  disabled={isDisabled}
                  onClick={() => handleTileClick(tile.path)}
                  className="shadow-sm"
                />
              );
            })}
          </main>

          {/* Tablet Alt Bar */}
          <footer className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 min-h-[48px] min-w-[48px]"
                onClick={() => alert(l('SupportInfo', 'Teknik Destek: 0850 123 45 67'))}
              >
                <LifeBuoy size={16} />
                <span>{l('Support', 'Destek')}</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 min-h-[48px] min-w-[48px]"
                onClick={() => navigate({ to: '/settings' })}
              >
                <SettingsIcon size={16} />
                <span>{l('DeviceSettings', 'Cihaz ayarları')}</span>
              </button>
            </div>

            {canAccessManagement && (
              <button
                type="button"
                onClick={() => navigate({ to: '/dashboard' })}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs shadow-sm min-h-[48px]"
              >
                <LayoutDashboard size={16} />
                <span>{l('ManagementPanel', 'Yönetim paneli')}</span>
              </button>
            )}
          </footer>
        </div>
      )}

      {/* ── 3. TELEFON DÜZENİ (< 600px) ── */}
      {isPhone && (
        <div className="flex flex-col flex-1 p-3.5 gap-4" data-testid="home-phone-layout">
          {/* Kompakt Durum Paneli */}
          <HomeStatusPanel metrics={metrics} variant="phone" />

          {/* 2 Sütunlu Kart Izgarası */}
          <main className="grid grid-cols-2 gap-3 flex-1">
            {visibleTiles.map((tile) => {
              const { subtitle, badgeCount, isDisabled } = getTileDynamicProps(tile);
              return (
                <TouchTile
                  key={tile.id}
                  title={l(tile.titleKey, tile.defaultTitle)}
                  subtitle={subtitle}
                  icon={tile.icon}
                  badgeCount={badgeCount}
                  variant={tile.variant}
                  disabled={isDisabled}
                  onClick={() => handleTileClick(tile.path)}
                  className="shadow-sm"
                />
              );
            })}
          </main>

          {/* Telefon Sarmalanan Alt Bar */}
          <footer className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-1">
              <button
                type="button"
                className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 py-2 px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 min-h-[48px]"
                onClick={() => alert(l('SupportInfo', 'Teknik Destek: 0850 123 45 67'))}
              >
                <LifeBuoy size={15} />
                <span>{l('Support', 'Destek')}</span>
              </button>
              <button
                type="button"
                className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 py-2 px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 min-h-[48px]"
                onClick={() => navigate({ to: '/settings' })}
              >
                <SettingsIcon size={15} />
                <span>{l('DeviceSettings', 'Ayarlar')}</span>
              </button>
            </div>

            {canAccessManagement && (
              <button
                type="button"
                onClick={() => navigate({ to: '/dashboard' })}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs shadow-sm min-h-[48px]"
              >
                <LayoutDashboard size={15} />
                <span>{l('ManagementPanel', 'Yönetim paneli')}</span>
              </button>
            )}
          </footer>
        </div>
      )}
    </div>
  );
};

export default OperationalHomeView;
