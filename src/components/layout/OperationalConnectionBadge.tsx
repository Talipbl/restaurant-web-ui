import React, { useState, useRef, useEffect } from 'react';
import { Wifi, WifiOff, Server, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBranchConnection } from '../../context/BranchConnectionContext';
import { cn } from '../../lib/utils';

export interface OperationalConnectionBadgeProps {
  className?: string;
}

export const OperationalConnectionBadge: React.FC<OperationalConnectionBadgeProps> = ({ className }) => {
  const { t } = useTranslation();
  const {
    state,
    boxStatus,
    pendingCount,
    isCatalogStale,
    isChecking,
    lastCheckedAt,
    refresh,
  } = useBranchConnection();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const isInternetOnline = state !== 'offline' && state !== 'branch_unreachable';
  const isBoxOnline = state !== 'branch_unreachable';

  return (
    <div className={cn('relative inline-flex items-center', className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-3 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 shadow-2xs transition-colors min-h-[48px] cursor-pointer"
        title={t('ConnectionStatus', 'Bağlantı Durumu')}
        aria-label={t('ConnectionStatus', 'Bağlantı Durumu')}
        aria-expanded={isOpen}
        data-testid="operational-connection-badge"
      >
        {/* İnternet */}
        <span
          title={isInternetOnline ? t('InternetConnected', 'İnternet Bağlı') : t('InternetDisconnected', 'İnternet Kesik')}
          data-testid="connection-internet-icon"
          data-online={isInternetOnline}
          className="inline-flex"
        >
          {isInternetOnline ? (
            <Wifi size={20} className="text-emerald-500" />
          ) : (
            <WifiOff size={20} className="text-amber-500" />
          )}
        </span>

        {/* Şube Kutusu */}
        <span
          title={isBoxOnline ? t('BranchBoxConnected', 'Şube Kutusu Aktif') : t('BranchBoxError', 'Şube Sunucusuna Ulaşılamıyor')}
          data-testid="connection-box-icon"
          data-state={state}
          className="inline-flex"
        >
          <Server
            size={20}
            className={cn(
              'transition-colors',
              state === 'branch_unreachable' && 'text-rose-500 animate-pulse',
              state === 'syncing' && 'text-sky-500 animate-pulse',
              state !== 'branch_unreachable' && state !== 'syncing' && 'text-emerald-500'
            )}
          />
        </span>
      </button>

      {/* Popover */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-slate-700 dark:text-slate-200 shadow-xl animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 mb-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {t('SystemConnections', 'Sistem Bağlantıları')}
            </h4>
            <button
              type="button"
              onClick={() => refresh()}
              disabled={isChecking}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              title={t('Refresh', 'Yenile')}
            >
              <RefreshCw className={cn('size-3.5', isChecking && 'animate-spin')} />
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="text-slate-500 dark:text-slate-400">{t('Internet', 'İnternet')}</span>
              <span className={cn('font-semibold', isInternetOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500')}>
                {isInternetOnline ? t('Connected', 'Bağlı') : t('Disconnected', 'Kesik')}
              </span>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-slate-500 dark:text-slate-400">{t('BranchBox', 'Şube Kutusu')}</span>
              <span className={cn('font-semibold', state === 'branch_unreachable' ? 'text-rose-500' : state === 'syncing' ? 'text-sky-500' : 'text-emerald-600 dark:text-emerald-400')}>
                {state === 'branch_unreachable'
                  ? t('Unreachable', 'Erişilemez')
                  : state === 'syncing'
                  ? `${t('Syncing', 'Senkronlanıyor')} (${pendingCount})`
                  : t('Active', 'Aktif')}
              </span>
            </div>

            {isCatalogStale && (
              <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-700 dark:text-amber-300">
                {t('CatalogStaleWarning', 'Ürün kataloğu yerelde güncel değil')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default OperationalConnectionBadge;
