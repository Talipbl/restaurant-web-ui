import React, { useState, useEffect, useCallback } from 'react';
import { useRouterState, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Lock, Maximize2, Minimize2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useAuthSnapshot } from '../../auth/authService';
import OrganizationUnitSelector from '../common/OrganizationUnitSelector';
import OperationalConnectionBadge from './OperationalConnectionBadge';
import { getRouteMeta } from '../../config/navigation';

import { useOperationalHeader } from './OperationalHeaderContext';

export interface OperationalHeaderProps {
  title?: string;
  subtitle?: string;
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
}

export const OperationalHeader: React.FC<OperationalHeaderProps> = ({
  title: customTitle,
  subtitle: customSubtitle,
}) => {
  const { l } = useLocalization();
  const { user } = useAuthSnapshot();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { headerInfo } = useOperationalHeader();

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

  const isHome = pathname === '/home';

  // Dinamik Başlık ve Alt Başlık (Hub & Spoke modül ekranları)
  const routeMeta = getRouteMeta(pathname);
  const title = customTitle || headerInfo?.title || (routeMeta?.titleKey ? l(routeMeta.titleKey, routeMeta.defaultTitle) : '');
  const subtitle = customSubtitle || headerInfo?.subtitle || (routeMeta?.parentTitleKey ? l(routeMeta.parentTitleKey, routeMeta.parentDefaultTitle) : '');

  // Kullanıcı avatar baş harfleri ve adı
  const userName = user?.name || user?.userName || l('Staff', 'Personel');
  const getInitials = (name?: string, surname?: string, username?: string) => {
    if (name && surname) return `${name.charAt(0)}${surname.charAt(0)}`.toUpperCase();
    if (name) return name.slice(0, 2).toUpperCase();
    if (username) return username.slice(0, 2).toUpperCase();
    return 'G';
  };
  const userInitials = getInitials(user?.name, user?.surName, user?.userName);

  const handleNavigateHome = () => {
    navigate({ to: '/home' });
  };

  const handleSwitchUserOrLock = () => {
    navigate({ to: '/lock' });
  };

  return (
    <header className="operational-top-header" role="banner">
      {/* ── SOL BÖLÜM ── */}
      <div className="operational-header-left">
        {isHome ? (
          // ANA EKRAN MODU: Logo + Marka Adı + Şube Seçici Chip
          <div className="flex items-center gap-3">
            <div className="operational-logo-box" aria-label="GustoERP">
              <span className="operational-logo-letter">G</span>
            </div>

            <div className="operational-brand-text hidden sm:flex flex-col">
              <span className="operational-brand-title font-black tracking-tight text-slate-900 dark:text-white leading-none">
                GustoERP
              </span>
              <span className="operational-brand-sub text-[10px] font-bold tracking-widest text-orange-600 uppercase mt-0.5">
                OPERASYON
              </span>
            </div>

            <div className="operational-ou-chip">
              <OrganizationUnitSelector variant="navbar" />
            </div>
          </div>
        ) : (
          // MODÜL EKRANLARI MODU: ← (Geri Dön) + Logo + Ekran Başlığı & Alt Başlık
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={handleNavigateHome}
              className="operational-back-btn"
              title={l('BackToHome', 'Ana Ekrana Dön')}
              aria-label={l('BackToHome', 'Ana Ekrana Dön')}
              data-testid="operational-back-btn"
            >
              <ArrowLeft size={22} />
            </button>

            <div className="operational-logo-box hidden sm:flex" aria-hidden="true">
              <span className="operational-logo-letter">G</span>
            </div>

            <div className="flex flex-col min-w-0">
              <h1 className="operational-module-title truncate font-bold text-slate-900 dark:text-white text-base sm:text-lg leading-tight">
                {title}
              </h1>
              {subtitle && (
                <span className="operational-module-subtitle truncate text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {subtitle}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── SAĞ BÖLÜM: Bağlantı Noktaları + Kullanıcı Chip'i + Kilit ── */}
      <div className="operational-header-right">
        {/* Bağlantı Noktaları (İnternet ve Şube Kutusu) */}
        <OperationalConnectionBadge />

        {/* Kullanıcı Chip'i: Avatar + İsim + Değiştir */}
        <button
          type="button"
          onClick={handleSwitchUserOrLock}
          className="operational-user-chip"
          title={l('SwitchUserWithPin', 'Kullanıcı Değiştir (PIN)')}
          aria-label={l('SwitchUserWithPin', 'Kullanıcı Değiştir (PIN)')}
          data-testid="operational-user-chip"
        >
          <span className="operational-user-avatar">
            {userInitials}
          </span>
          <span className="operational-user-name hidden sm:inline">
            {userName}
          </span>
          <span className="operational-user-switch-badge hidden md:inline">
            {l('Switch', 'Değiştir')}
          </span>
        </button>

        {/* Hızlı Kilit Butonu */}
        <button
          type="button"
          className="operational-icon-btn operational-lock-btn"
          onClick={handleSwitchUserOrLock}
          title={l('LockSession', 'Oturumu Kilitle')}
          aria-label={l('LockSession', 'Oturumu Kilitle')}
          data-testid="operational-lock-btn"
        >
          <Lock size={20} />
        </button>

        {/* Tam Ekran Kiosk Butonu */}
        <button
          type="button"
          className="operational-icon-btn operational-fullscreen-btn hidden sm:flex"
          onClick={toggleFullscreen}
          title={isFullscreen ? l('ExitFullscreen', 'Tam Ekrandan Çık') : l('Fullscreen', 'Tam Ekran (Kiosk)')}
          aria-label="Toggle Fullscreen"
          data-testid="operational-fullscreen-btn"
        >
          {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
        </button>
      </div>
    </header>
  );
};

export default OperationalHeader;
