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
} from 'lucide-react';
import type { CurrentUser } from '../types/abp';
import { logout } from '../auth/authService';
import { sessionLockService } from '../api/services';
import { setSessionLocked } from '../state/sessionLockStore';
import { useLocalization, usePermission } from '../context/AbpContext';
import LanguageSelector from './common/LanguageSelector';
import OrganizationUnitSelector from './common/OrganizationUnitSelector';
import QuickAccessMenu from './common/QuickAccessMenu';
import LogoutModal from './common/LogoutModal';
import { NAVIGATION_MODULES, type NavModuleItem } from '../config/navigation';
import { canAccessHostTenantManagement } from '../auth/hostAuthorization';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user?: CurrentUser | null;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  setIsOpen,
  user,
  isCollapsed = false,
  setIsCollapsed,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [isHovered, setIsHovered] = useState(false);

  // Effective expanded state: fully open or temporarily opened on hover
  const isExpanded = !isCollapsed || isHovered;

  // ── FILTER MODULES & SUB-ITEMS BY USER PERMISSIONS ───────────────────────
  const modules = useMemo(() => {
    return NAVIGATION_MODULES.filter((mod) => {
      if (mod.hostOnly && !canAccessHostTenantManagement(user, isGranted)) {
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

      // Filter sub items by permission
      const filteredSubItems = mod.subItems.filter((sub) => {
        if (sub.hostOnly && !canAccessHostTenantManagement(user, isGranted)) {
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
  }, [isGranted, user]);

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

  // bkz. REST-233 - "Kilitle" ve "Çıkış" AYRI eylemler. Bu buton eskiden yanlışlıkla
  // handleOpenLogoutModal'ı çağırıyordu (yani "Kilitle" yazıp aslında çıkış yapıyordu).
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
          <OrganizationUnitSelector variant="navbar" />
          <QuickAccessMenu />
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
              to="/dashboard"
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

          {/* Functional Sidebar Branch Selector Dropdown (Shown when expanded) */}
          {isExpanded && (
            <div className="sidebar-branch-wrapper">
              <OrganizationUnitSelector variant="sidebar" />
            </div>
          )}
        </div>

        <div className="sidebar-divider" />

        {/* ── 2. MIDDLE SECTION (Orta Kısım: Öncelikli Operasyonel Navigasyon) ── */}
        <div className="sidebar-middle" style={{ flex: 1, overflowY: 'auto' }}>
          {/* Vibrant Quick Action POS & KDS Buttons */}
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

          <div className="sidebar-divider" style={{ margin: '0.65rem 0' }} />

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

                // When collapsed and not hovered, show ONLY top-level menu icon
                if (!isExpanded) {
                  const targetPath = mod.path || (hasSub && mod.subItems ? mod.subItems[0].path : '#');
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

                // When expanded (pinned or hover-expanded), show full menu with sub-items
                return (
                  <li key={mod.id}>
                    {hasSub ? (
                      <div>
                        <div
                          className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                          style={{ cursor: 'pointer', justifyContent: 'space-between' }}
                          onClick={() => toggleModule(mod.id)}
                          title={displayName}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden', flex: 1, minWidth: 0 }}>
                            <Icon className="sidebar-item-icon" style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</span>
                          </div>
                          {isItemExpanded ? (
                            <ChevronDown size={14} color={isParentActive ? '#1D4ED8' : '#64748B'} style={{ flexShrink: 0 }} />
                          ) : (
                            <ChevronRight size={14} color={isParentActive ? '#1D4ED8' : '#64748B'} style={{ flexShrink: 0 }} />
                          )}
                        </div>

                        {isItemExpanded && (
                          <ul className="sidebar-submenu">
                            {mod.subItems?.map((sub) => {
                              const isSubActive = pathname === sub.path;
                              const subDisplayName = l(sub.nameKey, sub.defaultName);
                              return (
                                <li key={sub.id}>
                                  <Link
                                    to={sub.path}
                                    className={`sidebar-subitem ${isSubActive ? 'active' : ''}`}
                                    onClick={() => setIsOpen(false)}
                                    title={subDisplayName}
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
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <Link
                        to={mod.path!}
                        className={`sidebar-item ${isParentActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}
                        title={displayName}
                      >
                        <Icon className="sidebar-item-icon" style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>{displayName}</span>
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

          {/* Active Employee User Profile Box */}
          <div
            className={`user-profile-box ${!isExpanded ? 'user-profile-box-collapsed' : ''}`}
            title={!isExpanded ? `${username} (${roleName})` : undefined}
          >
            <div className="user-avatar-container">
              <div className="user-avatar-badge">
                {username.charAt(0).toUpperCase()}
              </div>
              <div className="user-status-dot" title={l('Online', 'Çevrimiçi')} />
            </div>

            {isExpanded && (
              <>
                <div style={{ overflow: 'hidden', flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.825rem', color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {username}
                  </div>
                  <div style={{ fontSize: '0.725rem', color: '#94A3B8' }}>
                    {roleName}
                  </div>
                </div>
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
