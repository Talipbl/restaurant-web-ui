import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ChevronDown, Lock, LogOut, UserRoundCog } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useAuthSnapshot, logout } from '../../auth/authService';
import { sessionLockService } from '../../api/services';
import { setSessionLocked } from '../../state/sessionLockStore';
import LogoutModal from '../common/LogoutModal';
import { cn } from '../../lib/utils';

const getInitials = (name?: string, surname?: string, username?: string) => {
  if (name && surname) return `${name.charAt(0)}${surname.charAt(0)}`.toUpperCase();
  if (name) return name.slice(0, 2).toUpperCase();
  if (username) return username.slice(0, 2).toUpperCase();
  return 'G';
};

/**
 * Operasyon ve Depo/Lojistik üst barlarının ortak kullanıcı menüsü.
 * Oturumu Kilitle (gerçek oturum kilidi), Kullanıcı Değiştir (/lock) ve Çıkış Yap (BFF logout).
 */
export const HeaderUserMenu: React.FC = () => {
  const { l } = useLocalization();
  const { user } = useAuthSnapshot();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const userName = user?.name || user?.userName || l('Staff', 'Personel');
  const userInitials = getInitials(user?.name, user?.surName, user?.userName);

  const handleLock = useCallback(async () => {
    setIsOpen(false);
    try {
      await sessionLockService.lock();
    } finally {
      setSessionLocked(true);
    }
  }, []);

  const handleSwitchUser = () => {
    setIsOpen(false);
    navigate({ to: '/lock' });
  };

  const handleOpenLogout = () => {
    setIsOpen(false);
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

  const itemClass =
    'flex w-full items-center gap-2.5 rounded-xl px-3 py-3 text-sm font-semibold text-left cursor-pointer transition-colors min-h-[48px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800';

  return (
    <div className="relative inline-flex items-center" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="operational-user-chip"
        title={userName}
        aria-label={l('UserMenu', 'Kullanıcı Menüsü')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        data-testid="operational-user-chip"
      >
        <span className="operational-user-avatar">{userInitials}</span>
        <span className="operational-user-name hidden sm:inline">{userName}</span>
        <ChevronDown size={16} className={cn('transition-transform text-slate-400', isOpen && 'rotate-180')} />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-60 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl"
          data-testid="header-user-menu"
        >
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={handleLock}
            aria-label={l('LockSession', 'Oturumu Kilitle')}
            data-testid="operational-lock-btn"
          >
            <Lock size={18} />
            {l('LockSession', 'Oturumu Kilitle')}
          </button>
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={handleSwitchUser}
            aria-label={l('SwitchUserWithPin', 'Kullanıcı Değiştir (PIN)')}
            data-testid="operational-switch-user-btn"
          >
            <UserRoundCog size={18} />
            {l('SwitchUserWithPin', 'Kullanıcı Değiştir (PIN)')}
          </button>
          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          <button
            type="button"
            role="menuitem"
            className={cn(itemClass, 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30')}
            onClick={handleOpenLogout}
            aria-label={l('Logout', 'Çıkış Yap')}
            data-testid="operational-logout-btn"
          >
            <LogOut size={18} />
            {l('Logout', 'Çıkış Yap')}
          </button>
        </div>
      )}

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirmLogout={handleConfirmLogout}
        user={user}
        isLoggingOut={isLoggingOut}
      />
    </div>
  );
};

export default HeaderUserMenu;
