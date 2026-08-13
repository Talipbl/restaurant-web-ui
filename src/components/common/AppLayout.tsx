import React, { useState, useEffect } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { Bell } from 'lucide-react';
import { useAuthSnapshot } from '../../auth/authService';
import { useLocalization } from '../../context/AbpContext';
import { RestaurantProvider } from '../../context/RestaurantContext';
import Sidebar from '../Sidebar';
import Breadcrumbs from './Breadcrumbs';
import OrganizationUnitSelector from './OrganizationUnitSelector';
import LanguageSelector from './LanguageSelector';
import ErrorBoundary from './ErrorBoundary';
import { ROUTE_REGISTRY } from '../../config/navigation';

export interface AppLayoutProps {
  children?: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { user } = useAuthSnapshot();
  const { l, currentLanguage } = useLocalization();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const meta = ROUTE_REGISTRY[pathname];
  const currentTitle = meta ? l(meta.titleKey, meta.defaultTitle) : l('Dashboard', 'Genel Bakış');

  useEffect(() => {
    document.title = `GustoERP | ${currentTitle}`;
  }, [currentTitle]);

  const localeCode =
    currentLanguage === 'en' ? 'en-US' : currentLanguage === 'ru' ? 'ru-RU' : 'tr-TR';
  const currentDateStr = new Date().toLocaleDateString(localeCode, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });

  return (
    <RestaurantProvider>
      <div className="app-container">
        <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} user={user} />
        <div className="app-main-wrapper">
          {/* Top Header Bar */}
          <header
            className="top-header"
            style={{ height: 'auto', minHeight: '64px', padding: '0.75rem 1.25rem' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <Breadcrumbs />
              <div className="top-header-title">
                <span style={{ fontSize: '1.05rem', fontWeight: 800 }}>{currentTitle}</span>
                <span style={{ color: '#CBD5E1', margin: '0 0.25rem' }}>|</span>
                <span className="top-header-date">{currentDateStr}</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
              <OrganizationUnitSelector variant="navbar" />
              <LanguageSelector />
              <button
                type="button"
                className="btn btn-outline btn-icon"
                style={{ borderRadius: '8px', width: '36px', height: '36px', padding: 0 }}
                title={l('Notifications', 'Bildirimler')}
              >
                <Bell size={16} color="#64748B" />
              </button>
            </div>
          </header>

          <main className="main-content">
            <ErrorBoundary>{children}</ErrorBoundary>
          </main>
        </div>
      </div>
    </RestaurantProvider>
  );
};

export default AppLayout;
