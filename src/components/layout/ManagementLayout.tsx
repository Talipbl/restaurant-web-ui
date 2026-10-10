import React, { useState } from 'react';
import { useRouterState, useNavigate } from '@tanstack/react-router';
import { Bell, PanelLeft, Monitor, Zap } from 'lucide-react';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';
import { useLocalization } from '../../context/AbpContext';
import Sidebar from '../Sidebar';
import Breadcrumbs from '../common/Breadcrumbs';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import LanguageSelector from '../common/LanguageSelector';
import QuickAccessMenu from '../common/QuickAccessMenu';
import ErrorBoundary from '../common/ErrorBoundary';
import ThemeToggle from '../common/ThemeToggle';
import BranchFreezeAlert from '../common/BranchFreezeAlert';
import { BranchConnectionBadge } from '../common/BranchConnectionBadge';
import { OfflineDisabledNotice } from '../common/OfflineDisabledNotice';
import { useBranchConnection } from '../../context/BranchConnectionContext';
import { getRouteMeta } from '../../config/navigation';

export interface ManagementLayoutProps {
  children?: React.ReactNode;
}

export const ManagementLayout: React.FC<ManagementLayoutProps> = ({ children }) => {
  const { user } = useAuthSnapshot();
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gusto_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gusto_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const meta = getRouteMeta(pathname);
  const currentTitle = meta ? l(meta.titleKey, meta.defaultTitle) : l('Dashboard', 'Genel Bakış');

  const isHost = isHostUser(user);
  const { isOffline, isBranchUnreachable } = useBranchConnection();
  const isOfflineMode = isOffline || isBranchUnreachable;
  const isCurrentRouteOfflineDisabled = isOfflineMode && !isHost && meta?.offlineCapability === 'disabled';

  return (
    <div className={`app-container ${isSidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        user={user}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
      />
      <div className="app-main-wrapper">
        {/* Top Header Bar */}
        <header
          className="top-header"
          style={{ height: 'auto', minHeight: '64px', padding: '0.75rem 1.25rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-outline btn-icon desktop-header-sidebar-toggle"
              onClick={handleToggleSidebarCollapse}
              title={
                isSidebarCollapsed
                  ? l('ExpandSidebar', 'Menüyü Genişlet')
                  : l('CollapseSidebar', 'Menüyü Daralt')
              }
              aria-label="Toggle Sidebar"
              style={{
                borderRadius: '8px',
                width: '36px',
                height: '36px',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PanelLeft size={18} color="#64748B" />
            </button>
            <Breadcrumbs />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* Restoran Operasyon Moduna Hızlı Geçiş Fırlatıcısı */}
            {!isHost && (
              <button
                type="button"
                className="management-launch-pos-btn"
                onClick={() => navigate({ to: '/home' })}
                title={l('LaunchPosTerminal', 'POS Satış Moduna Geç (Tam Ekran)')}
              >
                <Zap size={15} className="text-amber-300" />
                <span className="hidden sm:inline font-semibold text-xs tracking-wide">
                  {l('PosTerminal', 'POS Satış')}
                </span>
              </button>
            )}

            {!isHost && <BranchConnectionBadge />}
            {!isHost && <OrganizationUnitSelector variant="navbar" />}
            {!isHost && <QuickAccessMenu />}
            <LanguageSelector />

            <button
              type="button"
              className="btn btn-outline btn-icon"
              style={{
                borderRadius: '8px',
                width: '36px',
                height: '36px',
                padding: 0,
              }}
              title={l('Notifications', 'Bildirimler')}
            >
              <Bell size={16} color="#64748B" />
            </button>
            <ThemeToggle />
          </div>
        </header>

        {!isHost && <BranchFreezeAlert />}

        <main className="main-content">
          <ErrorBoundary>
            {isCurrentRouteOfflineDisabled ? (
              <OfflineDisabledNotice routeName={currentTitle} />
            ) : (
              children
            )}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default ManagementLayout;
