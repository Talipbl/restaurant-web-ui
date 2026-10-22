import React from 'react';
import { useRouterState, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Warehouse, UtensilsCrossed } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { getRouteWorkspaceGroup } from '../../config/navigation';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import ThemeToggle from '../common/ThemeToggle';
import OperationalConnectionBadge from './OperationalConnectionBadge';
import HeaderUserMenu from './HeaderUserMenu';
import FullscreenToggle from './FullscreenToggle';
import {
  OperationalTabsNav,
  LogisticsTabsNav,
  useVisibleOperationalTabs,
  useVisibleLogisticsTabs,
} from './OperationalTabs';

export type OperationalHeaderMode = 'home' | 'operational' | 'logistics';

export interface OperationalHeaderProps {
  mode?: OperationalHeaderMode;
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
}

export const OperationalHeader: React.FC<OperationalHeaderProps> = ({ mode }) => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const resolvedMode: OperationalHeaderMode =
    mode ??
    (pathname === '/home'
      ? 'home'
      : getRouteWorkspaceGroup(pathname) === 'logistics'
        ? 'logistics'
        : 'operational');

  const isHome = resolvedMode === 'home';
  const isLogistics = resolvedMode === 'logistics';
  const isOperational = resolvedMode === 'operational';

  const operationalTabs = useVisibleOperationalTabs();
  const logisticsTabs = useVisibleLogisticsTabs();

  // Depo & Lojistik grubuna geçiş: görünür ilk lojistik ekranına gider
  const logisticsTarget = logisticsTabs[0]?.path;
  // Operasyon grubuna geçiş: görünür ilk operasyon ekranına gider
  const operationsTarget = operationalTabs[0]?.path;

  return (
    <header
      className={isLogistics ? 'operational-top-header logistics-top-header' : 'operational-top-header'}
      role="banner"
      data-testid={isLogistics ? 'logistics-top-header' : 'operational-top-header'}
    >
      {/* ── SOL BÖLÜM: (Ana ekran dışında Ana Ekrana Dön) + Logo + Başlık + Şube ── */}
      <div className="operational-header-left">
        {!isHome && (
          <button
            type="button"
            onClick={() => navigate({ to: '/home' })}
            className="operational-back-btn"
            title={l('BackToHome', 'Ana Ekrana Dön')}
            aria-label={l('BackToHome', 'Ana Ekrana Dön')}
            data-testid="operational-back-btn"
          >
            <ArrowLeft size={22} />
          </button>
        )}

        <div className="operational-logo-box hidden sm:flex" aria-label="GustoERP">
          <span className="operational-logo-letter">G</span>
        </div>

        <div className="logistics-brand-badge operational-brand-text hidden sm:flex">
          <span className="logistics-brand-title">GustoERP</span>
          <span className="logistics-brand-sub">
            {isLogistics ? 'DEPO & LOJİSTİK' : 'OPERASYON'}
          </span>
        </div>

        <div className="operational-ou-chip">
          <OrganizationUnitSelector variant="navbar" />
        </div>
      </div>

      {/* ── ORTA BÖLÜM: Gruba göre sekme bağlantıları (/home ekranında gösterilmez) ── */}
      {isOperational && <OperationalTabsNav tabs={operationalTabs} />}
      {isLogistics && <LogisticsTabsNav tabs={logisticsTabs} />}

      {/* ── SAĞ BÖLÜM: Bağlantı, Gruba Göre Geçiş Butonu, Tema, Tam Ekran, Kullanıcı Menüsü ── */}
      <div className="operational-header-right">
        {/* Bağlantı Noktaları (İnternet ve Şube Kutusu) */}
        <OperationalConnectionBadge />

        {/* Operasyon grubunda: Depo & Lojistik ekranına giden buton */}
        {isOperational && logisticsTarget && (
          <button
            type="button"
            className="operational-group-switch-btn"
            onClick={() => navigate({ to: logisticsTarget as never })}
            title={l('SwitchToLogistics', 'Depo & Lojistik Moduna Geç')}
            aria-label={l('SwitchToLogistics', 'Depo & Lojistik Moduna Geç')}
            data-testid="operational-logistics-btn"
          >
            <Warehouse size={18} />
            <span className="hidden lg:inline">{l('Logistics', 'Depo & Lojistik')}</span>
          </button>
        )}

        {/* Depo & Mal Kabul grubunda: Operasyon ekranına giden buton */}
        {isLogistics && operationsTarget && (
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

        <ThemeToggle />
        <FullscreenToggle />

        {/* Kullanıcı Menüsü: Kilitle / Kullanıcı Değiştir / Çıkış */}
        <HeaderUserMenu />
      </div>
    </header>
  );
};

export default OperationalHeader;
