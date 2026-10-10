import React, { useState, useEffect, useCallback } from 'react';
import { Link, useRouterState, useNavigate } from '@tanstack/react-router';
import {
  Monitor,
  UtensilsCrossed,
  Grid,
  ShoppingBag,
  Banknote,
  Maximize2,
  Minimize2,
  Lock,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import { BranchConnectionBadge } from '../common/BranchConnectionBadge';
import LanguageSelector from '../common/LanguageSelector';
import ThemeToggle from '../common/ThemeToggle';

interface OperationalHeaderProps {
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
}

interface OperationalTab {
  id: string;
  path: string;
  nameKey: string;
  defaultName: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  requiredPermission?: string;
}

const OPERATIONAL_TABS: OperationalTab[] = [
  {
    id: 'pos',
    path: '/pos',
    nameKey: 'PosTerminal',
    defaultName: 'POS Satış',
    icon: Monitor,
  },
  {
    id: 'tables',
    path: '/tables',
    nameKey: 'Tables',
    defaultName: 'Masa Düzeni',
    icon: Grid,
  },
  {
    id: 'kds',
    path: '/kds',
    nameKey: 'KitchenDisplay',
    defaultName: 'Mutfak (KDS)',
    icon: UtensilsCrossed,
  },
  {
    id: 'orders',
    path: '/orders',
    nameKey: 'OrdersList',
    defaultName: 'Siparişler',
    icon: ShoppingBag,
  },
  {
    id: 'cash-sessions',
    path: '/cash-sessions',
    nameKey: 'CashSessions',
    defaultName: 'Kasa',
    icon: Banknote,
    requiredPermission: 'Shared.CashSessions.View',
  },
];

export const OperationalHeader: React.FC<OperationalHeaderProps> = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fullscreen state takibi
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Tarayıcı izin vermeyebilir
    }
  }, []);

  const visibleTabs = OPERATIONAL_TABS.filter((tab) => {
    if (tab.requiredPermission && !isGranted(tab.requiredPermission)) {
      return false;
    }
    return true;
  });

  const isTabActive = (tabPath: string) => {
    if (tabPath === '/pos' && pathname === '/pos') return true;
    if (tabPath === '/tables' && pathname === '/tables') return true;
    if (tabPath === '/kds' && pathname === '/kds') return true;
    if (tabPath === '/orders' && (pathname === '/orders' || pathname.startsWith('/orders/'))) return true;
    if (tabPath === '/cash-sessions' && pathname === '/cash-sessions') return true;
    return pathname === tabPath;
  };

  const handleLockSession = () => {
    navigate({ to: '/lock' });
  };

  return (
    <header className="operational-top-header">
      {/* Sol Bölüm: Logo & Şube Bilgisi */}
      <div className="operational-header-left">
        <div className="operational-brand-badge">
          <span className="operational-brand-title">GustoERP</span>
          <span className="operational-brand-sub">OPERASYON</span>
        </div>

        <OrganizationUnitSelector variant="navbar" />
        <BranchConnectionBadge />
      </div>

      {/* Orta Bölüm: Dokunmatik Büyük Sekmeler */}
      <nav className="operational-tabs-nav" aria-label="Operasyonel Ekranlar">
        {visibleTabs.map((tab) => {
          const active = isTabActive(tab.path);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              to={tab.path}
              className={`operational-tab-btn ${active ? 'active' : ''}`}
              title={l(tab.nameKey, tab.defaultName)}
            >
              <Icon size={20} />
              <span className="operational-tab-label">
                {l(tab.nameKey, tab.defaultName)}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Sağ Bölüm: Tam Ekran, Kilit, Dil, Tema */}
      <div className="operational-header-right">
        {/* Tam Ekran Kiosk Butonu */}
        <button
          type="button"
          className="operational-icon-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? l('ExitFullscreen', 'Tam Ekrandan Çık') : l('Fullscreen', 'Tam Ekran (Kiosk)')}
          aria-label="Toggle Fullscreen"
        >
          {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
        </button>

        {/* Hızlı Kilit Butonu */}
        <button
          type="button"
          className="operational-icon-btn operational-lock-btn"
          onClick={handleLockSession}
          title={l('LockSession', 'Oturumu Kilitle')}
          aria-label="Lock Session"
        >
          <Lock size={20} />
        </button>

        <LanguageSelector />
        <ThemeToggle />
      </div>
    </header>
  );
};

export default OperationalHeader;
