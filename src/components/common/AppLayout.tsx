import React, { useState, useEffect } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { Bell, PanelLeft, Sun, Moon, Monitor } from 'lucide-react';
import { useAuthSnapshot } from '../../auth/authService';
import { isHostUser } from '../../auth/hostAuthorization';
import { useLocalization } from '../../context/AbpContext';
import { RestaurantProvider } from '../../context/RestaurantContext';
import { ThemeProvider, useTheme } from '../../context/ThemeContext';
import Sidebar from '../Sidebar';
import Breadcrumbs from './Breadcrumbs';
import OrganizationUnitSelector from './OrganizationUnitSelector';
import LanguageSelector from './LanguageSelector';
import QuickAccessMenu from './QuickAccessMenu';
import ErrorBoundary from './ErrorBoundary';
import { getRouteMeta } from '../../config/navigation';
import BranchFreezeAlert from './BranchFreezeAlert';

export interface AppLayoutProps {
  children?: React.ReactNode;
}

const ThemeToggleButton: React.FC = () => {
  const { themeMode, cycleThemeMode, effectiveTheme } = useTheme();
  const { l } = useLocalization();

  const getLabel = () => {
    if (themeMode === 'auto') return `${l('ThemeAuto', 'Otomatik (Güneş Batımı)')} [${effectiveTheme === 'dark' ? 'Koyu' : 'Açık'}]`;
    if (themeMode === 'dark') return l('ThemeDark', 'Koyu Mod');
    return l('ThemeLight', 'Açık Mod');
  };

  return (
    <button
      type="button"
      className="btn btn-outline btn-icon"
      onClick={cycleThemeMode}
      style={{ borderRadius: '8px', width: '36px', height: '36px', padding: 0 }}
      title={getLabel()}
      aria-label="Toggle Theme"
    >
      {themeMode === 'auto' ? (
        <Monitor size={16} color={effectiveTheme === 'dark' ? '#60A5FA' : '#64748B'} />
      ) : themeMode === 'dark' ? (
        <Moon size={16} color="#60A5FA" />
      ) : (
        <Sun size={16} color="#F59E0B" />
      )}
    </button>
  );
};

export const AppLayoutContent: React.FC<AppLayoutProps> = ({ children }) => {
  const { user } = useAuthSnapshot();
  const { l } = useLocalization();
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

  return (
    <RestaurantProvider>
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
                title={isSidebarCollapsed ? l('ExpandSidebar', 'Menüyü Genişlet') : l('CollapseSidebar', 'Menüyü Daralt')}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              {!isHost && <OrganizationUnitSelector variant="navbar" />}
              {!isHost && <QuickAccessMenu />}
              <LanguageSelector />
              <button
                type="button"
                className="btn btn-outline btn-icon"
                style={{ borderRadius: '8px', width: '36px', height: '36px', padding: 0 }}
                title={l('Notifications', 'Bildirimler')}
              >
                <Bell size={16} color="#64748B" />
              </button>
              <ThemeToggleButton />
            </div>
          </header>

          <BranchFreezeAlert />

          <main className="main-content">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
        </div>
      </div>
    </RestaurantProvider>
  );
};

export const AppLayout: React.FC<AppLayoutProps> = (props) => (
  <ThemeProvider>
    <AppLayoutContent {...props} />
  </ThemeProvider>
);

export default AppLayout;
