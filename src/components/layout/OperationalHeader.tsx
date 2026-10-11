import React from 'react';
import { useRouterState, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Warehouse } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import ThemeToggle from '../common/ThemeToggle';
import OperationalConnectionBadge from './OperationalConnectionBadge';
import HeaderUserMenu from './HeaderUserMenu';
import FullscreenToggle from './FullscreenToggle';
import { OperationalTabsNav, useVisibleOperationalTabs } from './OperationalTabs';
import { useVisibleLogisticsTabs } from './LogisticsHeader';


export interface OperationalHeaderProps {
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
}

export const OperationalHeader: React.FC<OperationalHeaderProps> = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const operationalTabs = useVisibleOperationalTabs();
  const logisticsTabs = useVisibleLogisticsTabs();
  // Depo & Lojistik grubuna geçiş: görünür ilk lojistik ekranına gider
  const logisticsTarget = logisticsTabs[0]?.path;

  const isHome = pathname === '/home';

  return (
    <header className="operational-top-header" role="banner">
      {/* ── SOL BÖLÜM: Ana Ekrana Dön + Logo + Operasyon başlığı + Şube ── */}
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
          <span className="logistics-brand-sub">OPERASYON</span>
        </div>

        <div className="operational-ou-chip">
          <OrganizationUnitSelector variant="navbar" />
        </div>
      </div>
      {/* ── ORTA BÖLÜM: Operasyon menüsü (ana ekran hariç; orada başlatıcı kutucuklar var) ── */}
      {!isHome && <OperationalTabsNav tabs={operationalTabs} />}

      {/* ── SAĞ BÖLÜM: Bağlantı, Depo geçişi, Tema, Tam Ekran, Kullanıcı Menüsü ── */}
      <div className="operational-header-right">
        {/* Bağlantı Noktaları (İnternet ve Şube Kutusu) */}
        <OperationalConnectionBadge />

        {/* Depo & Lojistik grubuna geçiş */}
        {logisticsTarget && (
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

        <ThemeToggle />
        <FullscreenToggle />

        {/* Kullanıcı Menüsü: Kilitle / Kullanıcı Değiştir / Çıkış */}
        <HeaderUserMenu />
      </div>
    </header>
  );
};

export default OperationalHeader;
