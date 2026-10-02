import React, { useState, useEffect, useMemo } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import {
  ChefHat,
  Menu,
  X,
  LogOut,
  Monitor,
  UtensilsCrossed,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Circle,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  WifiOff,
} from 'lucide-react';
import type { CurrentUser } from '../types/abp';
import { logout } from '../auth/authService';
import { sessionLockService } from '../api/services';
import { setSessionLocked } from '../state/sessionLockStore';
import { useLocalization, usePermission } from '../context/AbpContext';
import { useBranchConnection } from '../context/BranchConnectionContext';
import LanguageSelector from './common/LanguageSelector';
import OrganizationUnitSelector from './common/OrganizationUnitSelector';
import QuickAccessMenu from './common/QuickAccessMenu';
import LogoutModal from './common/LogoutModal';
import {
  NAVIGATION_MODULES,
  getRouteMeta,
  isVisibleToAudience,
  isVisibleInCurrentEnvironment,
  type NavModuleItem,
} from '../config/navigation';
import { isHostUser } from '../auth/hostAuthorization';
import { isBoxEnvironment } from '../config/env';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user?: CurrentUser | null;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
}

/**
 * Kenar çubuğundaki kullanıcı kimliği bloğu. Bulutta profil sayfasına bağlantıdır; kutuda
 * profil ekranı yayınlanmadığı için yalnız bilgi gösterir (bkz. `availableInBox`).
 */
const ProfileIdentity: React.FC<{
  isBox: boolean;
  label: string;
  style: React.CSSProperties;
  children: React.ReactNode;
}> = ({ isBox, label, style, children }) => {
  if (isBox) {
    return (
      <div style={style} title={label}>
        {children}
      </div>
    );
  }

  return (
    <Link to="/profile" title={label} style={style}>
      {children}
    </Link>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  user,
  isCollapsed = false,
  setIsCollapsed,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { isOffline, isBranchUnreachable } = useBranchConnection();
  const isOfflineMode = isOffline || isBranchUnreachable;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [isHovered, setIsHovered] = useState(false);

  // Effective expanded state: fully open or temporarily opened on hover
  const isExpanded = !isCollapsed || isHovered;

  // Host ve kiracı ayrımı kullanıcı kimliğine göre yapılır.
  const isHost = isHostUser(user);

  // Kutuda bulut otoritesindeki ekranlar menüde HİÇ gösterilmez: o uçlar kutunun beyaz
  // listesinde olmadığı için kutu çevrimiçiyken bile 404 döner ve personel çalışmayan bir
  // sayfayla karşılaşır (bkz. isVisibleInCurrentEnvironment).
  const isBox = isBoxEnvironment();

  // ── FILTER MODULES & SUB-ITEMS BY AUDIENCE + ENVIRONMENT + PERMISSIONS ────
  const modules = useMemo(() => {
    return NAVIGATION_MODULES.filter((mod) => {
      if (!isVisibleToAudience(mod.audience, isHost)) {
        return false;
      }
      if (!isVisibleInCurrentEnvironment(mod.availableInBox, isBox)) {
        return false;
      }
      // Check top level permission
      if (mod.requiredPermission && !isGranted(mod.requiredPermission)) {
        return false;
      }
      if (mod.requiredAnyPermissions && !mod.requiredAnyPermissions.some(isGranted)) {
        return false;
      }
      return true;
    }).map((mod) => {
      if (!mod.subItems) return mod;

      // Filter sub items by audience + permission
      const filteredSubItems = mod.subItems.filter((sub) => {
        if (!isVisibleToAudience(sub.audience, isHost)) {
          return false;
        }
        if (!isVisibleInCurrentEnvironment(sub.availableInBox, isBox)) {
          return false;
        }
        if (sub.requiredPermission && !isGranted(sub.requiredPermission)) {
          return false;
        }
        if (sub.requiredAnyPermissions && !sub.requiredAnyPermissions.some(isGranted)) {
          return false;
        }
        return true;
      });

      return {
        ...mod,
        subItems: filteredSubItems,
      };
    }).filter((mod) => {
      // If a module relies purely on subItems and all subItems were filtered out, hide parent
      if (mod.subItems && mod.subItems.length === 0 && !mod.path) {
        return false;
      }
      return true;
    });
  }, [isGranted, isHost, isBox]);

  // Accordion state for expandable sub-menus
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  // Auto-expand module containing active route
  useEffect(() => {
    const currentPath = pathname;
    const initialExpanded: Record<string, boolean> = {};

    modules.forEach((mod) => {
      if (mod.subItems && mod.subItems.some((sub) => sub.path === currentPath)) {
        initialExpanded[mod.id] = true;
      }
    });

    setExpandedModules((prev) => ({ ...prev, ...initialExpanded }));
  }, [pathname, modules]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleOpenLogoutModal = () => {
    setIsLogoutModalOpen(true);
  };

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
    } catch (err) {
      console.error('Çıkış hatası:', err);
    } finally {
      setIsLoggingOut(false);
      setIsLogoutModalOpen(false);
    }
  };

  // Oturumu kilitleme işlemi.
  const handleLock = async () => {
    try {
      await sessionLockService.lock();
    } finally {
      setSessionLocked(true);
    }
  };

  const username = user?.name || user?.userName || user?.email || 'Caner Yıldız';
  const roleName = 'Yönetici / Kasadar';

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(false)}
      />

      {/* Mobile / POS Quick Header */}
      <div className="mobile-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon-wrapper">
            <ChefHat size={20} />
          </div>
          <span className="sidebar-logo-text">Gusto<span>ERP</span></span>
        </div>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          {/* Host kullanıcıları şube seçicisinden ve operasyonel hızlı erişimden muaftır. */}
          {!isHost && <OrganizationUnitSelector variant="navbar" />}
          {!isHost && <QuickAccessMenu />}
          <LanguageSelector />
          <button
            className="btn btn-danger btn-icon"
            onClick={handleOpenLogoutModal}
            title={l('Logout', 'Çıkış Yap', 'Shared')}
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px', padding: 0 }}
          >
            <LogOut size={16} />
          </button>
          <button
            className="btn btn-secondary btn-icon"
            onClick={() => setIsOpen(!isOpen)}
            style={{ width: '36px', height: '36px', minWidth: '36px', minHeight: '36px', padding: 0 }}
          >
            {isOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* 3-TIER VERTICAL SIDEBAR */}
      <aside
        className={`sidebar ${isOpen ? 'open' : ''} ${isCollapsed ? 'collapsed' : ''} ${isCollapsed && isHovered ? 'hover-expanded' : ''}`}
        onMouseEnter={() => {
          if (isCollapsed) setIsHovered(true);
        }}
        onMouseLeave={() => {
          if (isCollapsed) setIsHovered(false);
        }}
        data-testid="app-sidebar"
      >
        {/* ── 1. TOP SECTION (Üst Kısım: Marka, Şube & Daraltma Butonu) ─────── */}
        <div className="sidebar-top">
          <div className="sidebar-header-row">
            {/* Desktop/Tablet Logo & Business Name */}
            <Link
              to={isHost ? '/host' : '/dashboard'}
              className="sidebar-logo"
              style={{ textDecoration: 'none' }}
              title={!isExpanded ? 'GustoERP' : undefined}
            >
              <div className="sidebar-logo-icon-wrapper">
                <ChefHat size={20} />
              </div>
              {isExpanded && (
                <span className="sidebar-logo-text">Gusto<span>ERP</span></span>
              )}
            </Link>
            {setIsCollapsed && (
              <button
                type="button"
                className="sidebar-collapse-btn"
                onClick={() => setIsCollapsed((prev) => !prev)}
                title={isCollapsed ? l('ExpandSidebar', 'Menüyü Genişlet') : l('CollapseSidebar', 'Menüyü Daralt')}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              </button>
            )}
          </div>

          {/* Glowing Host Management Panel Badge (Single color glowing badge) */}
          {isExpanded && isHost && (
            <div className="sidebar-management-badge mt-2 px-0.5">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/60 px-2.5 py-1.5 border border-indigo-300/80 dark:border-indigo-700/60 shadow-[0_0_12px_rgba(99,102,241,0.22)] backdrop-blur-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600 dark:bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.9)]" />
                  </span>
                  <span className="text-[11px] font-extrabold tracking-wide uppercase text-indigo-700 dark:text-indigo-300 truncate">
                    {l('HostManagementPanelBadge', 'Yönetim Paneli')}
                  </span>
                </div>
                <span className="shrink-0 rounded-md bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-300 uppercase border border-indigo-200 dark:border-indigo-800">
                  Host
                </span>
              </div>
            </div>
          )}

          {/* Functional Sidebar Branch Selector Dropdown (Shown when expanded) */}
          {isExpanded && !isHost && (
            <div className="sidebar-branch-wrapper">
              <OrganizationUnitSelector variant="sidebar" />
            </div>
          )}
        </div>

        <div className="sidebar-divider" />

        {/* ── 2. MIDDLE SECTION (Orta Kısım: Öncelikli Operasyonel Navigasyon) ── */}
        <div className="sidebar-middle" style={{ flex: 1, overflowY: 'auto' }}>
          {/* POS ve KDS operasyonel kısayolları (yalnızca kiracı kullanıcıları için) */}
          {!isHost && (
          <div className={`sidebar-quick-actions ${!isExpanded ? 'collapsed-actions' : ''}`}>
            <Link
              to="/pos"
              className={`sidebar-quick-btn primary ${pathname === '/pos' ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
              title={l('QuickPosSale', 'Hızlı POS Satış')}
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)',
                fontWeight: 700,
              }}
            >
              <Monitor size={18} />
              {isExpanded && <span>{l('QuickPosSale', 'Hızlı POS Satış')}</span>}
            </Link>
            <Link
              to="/kds"
              className={`sidebar-quick-btn secondary ${pathname === '/kds' ? 'active' : ''}`}
              onClick={() => setIsOpen(false)}
              title={l('KitchenDisplayKds', 'Mutfak Ekranı KDS')}
              style={{
                background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(217, 119, 6, 0.3)',
                fontWeight: 700,
                border: 'none',
              }}
            >
              <UtensilsCrossed size={18} />
              {isExpanded && <span>{l('KitchenDisplayKds', 'Mutfak Ekranı KDS')}</span>}
            </Link>
          </div>
          )}

          {!isHost && <div className="sidebar-divider" style={{ margin: '0.65rem 0' }} />}

          <nav>
            <ul className="sidebar-menu">
              {modules.map((mod: NavModuleItem) => {
                const Icon = mod.icon;
                const hasSub = !!mod.subItems && mod.subItems.length > 0;
                const isParentActive = hasSub
                  ? mod.subItems?.some((sub) => sub.path === pathname)
                  : pathname === mod.path;
                const isItemExpanded = !!expandedModules[mod.id];
                const displayName = l(mod.nameKey, mod.defaultName);

                // Daraltılmış modda doğrudan hedef veya ilk alt menü rotası kullanılır.
                if (!isExpanded) {
                  const ownPathVisible =
                    mod.path !== undefined &&
                    isVisibleToAudience(getRouteMeta(mod.path)?.audience, isHost);
                  const targetPath =
                    (ownPathVisible ? mod.path : undefined) ||
                    (hasSub && mod.subItems && mod.subItems.length > 0
                      ? mod.subItems[0].path
                      : mod.path) ||
                    '#';
                  return (
                    <li key={mod.id}>
                      <Link
                        to={targetPath}
                        className={`sidebar-item sidebar-item-collapsed ${isParentActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}
                        title={displayName}
                        aria-label={displayName}
                      >
                        <Icon className="sidebar-item-icon" />
                      </Link>
                    </li>
                  );
                }

                const isModOfflineDisabled = isOfflineMode && !isHost && (
                  hasSub
                    ? mod.subItems?.every((sub) => sub.offlineCapability === 'disabled')
                    : mod.offlineCapability === 'disabled'
                );

                // When expanded (pinned or hover-expanded), show full menu with sub-items
                return (
                  <li key={mod.id}>
                    {hasSub ? (
                      <div>
                        <div
                          className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                          style={{
                            cursor: 'pointer',
                            justifyContent: 'space-between',
                            opacity: isModOfflineDisabled ? 0.6 : 1,
                          }}
                          onClick={() => toggleModule(mod.id)}
                          title={isModOfflineDisabled ? `${displayName} (${l('OfflineRequiresInternet', 'Bu ekran internet bağlantısı gerektirir')})` : displayName}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden', flex: 1, minWidth: 0 }}>
                            <Icon className="sidebar-item-icon" style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                            {isModOfflineDisabled && (
                              <span title={l('OfflineRequiresInternet', 'Bu ekran internet bağlantısı gerektirir')}>
                                <WifiOff size={13} className="text-amber-500/80" />
                              </span>
                            )}
                            {isItemExpanded ? (
                              <ChevronDown size={14} color={isParentActive ? '#1D4ED8' : '#64748B'} />
                            ) : (
                              <ChevronRight size={14} color={isParentActive ? '#1D4ED8' : '#64748B'} />
                            )}
                          </div>
                        </div>

                        {isItemExpanded && (
                          <ul className="sidebar-submenu">
                            {mod.subItems?.map((sub) => {
                              const isSubActive = pathname === sub.path;
                              const isSubOfflineDisabled = isOfflineMode && !isHost && sub.offlineCapability === 'disabled';
                              const subDisplayName = l(sub.nameKey, sub.defaultName);
                              return (
                                <li key={sub.id}>
                                  <Link
                                    to={isSubOfflineDisabled ? '#' : sub.path}
                                    className={`sidebar-subitem ${isSubActive ? 'active' : ''}`}
                                    onClick={(e) => {
                                      if (isSubOfflineDisabled) {
                                        e.preventDefault();
                                        return;
                                      }
                                      setIsOpen(false);
                                    }}
                                    title={isSubOfflineDisabled ? `${subDisplayName} (${l('OfflineRequiresInternet', 'Bu ekran internet bağlantısı gerektirir')})` : subDisplayName}
                                    style={{
                                      opacity: isSubOfflineDisabled ? 0.5 : 1,
                                      cursor: isSubOfflineDisabled ? 'not-allowed' : 'pointer',
                                    }}
                                  >
                                    <Circle
                                      size={5}
                                      fill={isSubActive ? '#1D4ED8' : '#64748B'}
                                      color={isSubActive ? '#1D4ED8' : '#64748B'}
                                      style={{ flexShrink: 0 }}
                                    />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                                      {subDisplayName}
                                    </span>
                                    {isSubOfflineDisabled && (
                                      <WifiOff size={11} className="text-slate-500 shrink-0" />
                                    )}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <Link
                        to={isModOfflineDisabled ? '#' : mod.path!}
                        className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                        onClick={(e) => {
                          if (isModOfflineDisabled) {
                            e.preventDefault();
                            return;
                          }
                          setIsOpen(false);
                        }}
                        title={isModOfflineDisabled ? `${displayName} (${l('OfflineRequiresInternet', 'Bu ekran internet bağlantısı gerektirir')})` : displayName}
                        style={{
                          opacity: isModOfflineDisabled ? 0.5 : 1,
                          cursor: isModOfflineDisabled ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <Icon className="sidebar-item-icon" style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>{displayName}</span>
                        {isModOfflineDisabled && (
                          <WifiOff size={13} className="text-slate-500 shrink-0" />
                        )}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="sidebar-divider" />

        {/* ── 3. BOTTOM SECTION (Alt Kısım: Sistem & Kullanıcı) ──────────────── */}
        <div className="sidebar-bottom">
          {/* Oturum kilitleme butonu (yalnızca PIN kullanan kiracı kullanıcıları için) */}
          {!isHost && (
          <button
            type="button"
            onClick={() => void handleLock()}
            className={`w-full flex items-center justify-center gap-2 rounded-xl transition-all cursor-pointer font-semibold text-xs py-2 mb-2.5 ${isExpanded
              ? 'px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 shadow-xs'
              : 'h-9 w-9 mx-auto bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 shadow-xs'
              }`}
            title={l('LockSession', 'Oturumu Kilitle')}
            aria-label={l('LockSession', 'Oturumu Kilitle')}
          >
            <Lock size={15} />
            {isExpanded && <span>{l('LockSession', 'Kilitle')}</span>}
          </button>
          )}

          {/* Active Employee User Profile Box */}
          <div
            className={`user-profile-box ${!isExpanded ? 'user-profile-box-collapsed' : ''}`}
            title={!isExpanded ? `${username} (${roleName})` : undefined}
          >
            {/* Kullanıcı profil sayfasına bağlantı.
                Kutuda profil bulut otoritesindedir (/api/account/my-profile kutuda yayınlanmaz),
                bu yüzden kimlik bilgisi gösterilir ama tıklanabilir DEĞİLDİR — link bırakılsaydı
                personeli "Kayıt Bulunamadı" veren bir sayfaya götürürdü. */}
            <ProfileIdentity
              isBox={isBox}
              label={l('MyProfile', 'Profilim')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                minWidth: 0,
                flex: isExpanded ? 1 : undefined,
                textDecoration: 'none',
              }}
            >
              <div className="user-avatar-container">
                <div className="user-avatar-badge">
                  {username.charAt(0).toUpperCase()}
                </div>
                <div className="user-status-dot" title={l('Online', 'Çevrimiçi')} />
              </div>

              {isExpanded && (
                <div style={{ overflow: 'hidden', flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.825rem', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {username}
                  </div>
                  <div style={{ fontSize: '0.725rem', color: '#94A3B8' }}>
                    {roleName}
                  </div>
                </div>
              )}
            </ProfileIdentity>

            {isExpanded && (
              <>
                <button
                  onClick={handleOpenLogoutModal}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#94A3B8',
                    cursor: 'pointer',
                    padding: '0.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    transition: 'color 0.2s ease',
                  }}
                  title={l('LogOut', 'Çıkış Yap')}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#EF4444')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
                >
                  <LogOut size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirmLogout={handleConfirmLogout}
        user={user}
        isLoggingOut={isLoggingOut}
      />
    </>
  );
};

export default Sidebar;
