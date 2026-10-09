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
  ArrowRightLeft,
  LayoutDashboard,
  Menu,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import { BranchConnectionBadge } from '../common/BranchConnectionBadge';
import LanguageSelector from '../common/LanguageSelector';
import ThemeToggle from '../common/ThemeToggle';
import Sidebar from '../Sidebar';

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
  const { user } = useAuthSnapshot();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFlyoutOpen, setIsFlyoutOpen] = useState(false);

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

  const handleSwitchToManagement = () => {
    navigate({ to: '/dashboard' });
  };

  const handleLockSession = () => {
    navigate({ to: '/lock' });
  };

  return (
    <>
      <header className="operational-top-header">
        {/* Sol Bölüm: Menü Çekmecesi, Logo & Şube Bilgisi */}
        <div className="operational-header-left">
          <button
            type="button"
            className="operational-menu-toggle-btn"
            onClick={() => setIsFlyoutOpen(true)}
            title={l('OpenMenu', 'Yönetim Menüsünü Aç')}
            aria-label="Open Navigation Drawer"
          >
            <Menu size={20} />
          </button>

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
                <Icon size={18} />
                <span className="operational-tab-label">
                  {l(tab.nameKey, tab.defaultName)}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Sağ Bölüm: Tam Ekran, Kilit, Dil, Tema ve Yönetim Moduna Geçiş */}
        <div className="operational-header-right">
          {/* Tam Ekran Kiosk Butonu */}
          <button
            type="button"
            className="operational-icon-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? l('ExitFullscreen', 'Tam Ekrandan Çık') : l('Fullscreen', 'Tam Ekran (Kiosk)')}
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          {/* Hızlı Kilit Butonu */}
          <button
            type="button"
            className="operational-icon-btn operational-lock-btn"
            onClick={handleLockSession}
            title={l('LockSession', 'Oturumu Kilitle')}
            aria-label="Lock Session"
          >
            <Lock size={18} />
          </button>

          <LanguageSelector />
          <ThemeToggle />

          {/* Yönetim / Arka Ofis Moduna Geçiş Butonu */}
          <button
            type="button"
            className="operational-switch-mode-btn"
            onClick={handleSwitchToManagement}
            title={l('SwitchToBackOffice', 'Yönetim Moduna Geç (Sidebar)')}
          >
            <LayoutDashboard size={16} />
            <span className="operational-switch-label">
              {l('ManagementMode', 'Yönetim Paneli')}
            </span>
          </button>
        </div>
      </header>

      {/* Dokunmatik Hızlı Yönetim Çekmecesi (Flyout Drawer) */}
      {isFlyoutOpen && (
        <div
          className="operational-flyout-overlay"
          onClick={() => setIsFlyoutOpen(false)}
        >
          <div
            className="operational-flyout-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="operational-flyout-header">
              <span className="font-bold text-slate-900 dark:text-white">
                {l('QuickManagementMenu', 'Hızlı Menü')}
              </span>
              <button
                type="button"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => setIsFlyoutOpen(false)}
                aria-label="Close Menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="operational-flyout-content">
              <Sidebar
                isOpen={true}
                setIsOpen={setIsFlyoutOpen}
                user={user}
                isCollapsed={false}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OperationalHeader;
