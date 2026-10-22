import React, { useState, useRef, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, AlertTriangle, Cloud, CloudOff, Info, CheckCircle2, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBranchConnection } from '../../context/BranchConnectionContext';
import { cn } from '../../lib/utils';

export const BranchConnectionBadge: React.FC<{ className?: string }> = ({ className }) => {
  const { t } = useTranslation();
  const {
    state,
    boxStatus,
    pendingCount,
    oldestPendingAgeSeconds,
    isCatalogStale,
    isChecking,
    lastCheckedAt,
    refresh,
  } = useBranchConnection();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Dışarı tıklandığında popover'ı kapat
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

  const formatAge = (seconds: number | null) => {
    if (seconds === null || seconds === undefined) return null;
    if (seconds < 60) return t('SecondsAgo', { count: seconds, defaultValue: `${seconds} sn önce` });
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return t('MinutesAgo', { count: minutes, defaultValue: `${minutes} dk önce` });
    const hours = Math.floor(minutes / 60);
    return t('HoursAgo', { count: hours, defaultValue: `${hours} sa önce` });
  };

  const statusLabel =
    state === 'branch_unreachable'
      ? t('BranchUnreachableTitle', 'Şube sunucusuna ulaşılamıyor!')
      : state === 'offline'
      ? t('BranchOfflineTitle', 'İnternet bağlantısı yok - Satış yerelde devam ediyor')
      : state === 'syncing'
      ? t('BranchSyncingTitle', 'Merkeze senkronlanıyor')
      : t('BranchOnlineTitle', 'Merkezle tam senkron');

  return (
    <div className={cn('relative inline-block text-left', className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2',
          state === 'online' && 'border-emerald-500/40 bg-emerald-950/30 text-emerald-400 hover:bg-emerald-950/50 focus:ring-emerald-500',
          state === 'syncing' && 'border-sky-500/50 bg-sky-950/30 text-sky-400 hover:bg-sky-950/50 focus:ring-sky-500',
          state === 'offline' && 'border-amber-500/50 bg-amber-950/30 text-amber-400 hover:bg-amber-950/50 focus:ring-amber-500',
          state === 'branch_unreachable' && 'border-rose-500/60 bg-rose-950/40 text-rose-300 hover:bg-rose-950/60 focus:ring-rose-500 animate-pulse'
        )}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={statusLabel}
        title={statusLabel}
      >
        {state === 'online' && <Wifi className="size-4 text-emerald-400" />}
        {state === 'syncing' && <RefreshCw className="size-4 text-sky-400 animate-spin" />}
        {state === 'offline' && <WifiOff className="size-4 text-amber-400" />}
        {state === 'branch_unreachable' && <AlertTriangle className="size-4 text-rose-400" />}

        <span className="hidden sm:inline uppercase tracking-wider">
          {state === 'online' && t('ConnectionStatus_Online', 'Çevrimiçi')}
          {state === 'syncing' && `${t('ConnectionStatus_Syncing', 'Senkronlanıyor')} (${pendingCount})`}
          {state === 'offline' && t('ConnectionStatus_Offline', 'Çevrimdışı')}
          {state === 'branch_unreachable' && t('ConnectionStatus_Unreachable', 'Şube Sunucusu Yok')}
        </span>

        {isCatalogStale && state !== 'branch_unreachable' && (
          <span className="flex size-2 rounded-full bg-amber-400" title={t('CatalogStaleWarning', 'Katalog güncel değil')} />
        )}
      </button>

      {/* Detay Açılır Penceresi (Popover) */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 z-50 rounded-2xl border border-slate-700 bg-slate-900 p-4 text-slate-200 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
            <div className="flex items-center gap-2">
              {state === 'online' && <Cloud className="size-5 text-emerald-400" />}
              {state === 'syncing' && <RefreshCw className="size-5 text-sky-400 animate-spin" />}
              {state === 'offline' && <CloudOff className="size-5 text-amber-400" />}
              {state === 'branch_unreachable' && <AlertTriangle className="size-5 text-rose-400" />}
              <div>
                <h4 className="text-sm font-bold text-white">
                  {state === 'online' && t('StatusDetails_Online', 'Merkez Bağlantısı Aktif')}
                  {state === 'syncing' && t('StatusDetails_Syncing', 'İşlemler Aktarılıyor')}
                  {state === 'offline' && t('StatusDetails_Offline', 'Yerel Satış Modu (İnternetsiz)')}
                  {state === 'branch_unreachable' && t('StatusDetails_Unreachable', 'Şube Sunucusu Erişilemez')}
                </h4>
                <p className="text-xs text-slate-400">
                  {state === 'branch_unreachable'
                    ? t('StatusDesc_Unreachable', 'Kutu veya yerel ağ kesintisi var. Satış durduruldu.')
                    : state === 'offline'
                    ? t('StatusDesc_Offline', 'Satış devam ediyor, işlemler kutunun kuyruğunda birikiyor.')
                    : t('StatusDesc_Connected', 'Tüm işlemler merkeze eksiksiz ulaştırıldı.')}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            {/* Bekleyen İşlem Sayısı */}
            <div className="flex items-center justify-between rounded-lg bg-slate-800/60 p-2">
              <span className="text-slate-400">{t('PendingSyncCommands', 'Merkeze Bekleyen Komut')}:</span>
              <span className={cn('font-bold font-mono', pendingCount > 0 ? 'text-amber-400' : 'text-emerald-400')}>
                {pendingCount} {t('ItemUnit', 'adet')}
              </span>
            </div>

            {/* En Eski Komut Yaşı */}
            {oldestPendingAgeSeconds !== null && oldestPendingAgeSeconds > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-slate-800/60 p-2">
                <span className="text-slate-400">{t('OldestCommandAge', 'En Eski Bekleyen İşlem')}:</span>
                <span className="font-semibold text-slate-200">{formatAge(oldestPendingAgeSeconds)}</span>
              </div>
            )}

            {/* Katalog Durumu */}
            <div className="flex items-center justify-between rounded-lg bg-slate-800/60 p-2">
              <span className="text-slate-400">{t('CatalogStatus', 'Katalog Tazeliği')}:</span>
              <span className={cn('font-semibold', isCatalogStale ? 'text-amber-400 flex items-center gap-1' : 'text-emerald-400')}>
                {isCatalogStale ? (
                  <>
                    <AlertTriangle className="size-3.5" />
                    {t('CatalogStale', 'Güncel Değil')}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5 inline mr-1" />
                    {t('CatalogFresh', 'Güncel')}
                  </>
                )}
              </span>
            </div>

            {/* Son Başarılı Kontrol */}
            {lastCheckedAt && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                <span>{t('LastChecked', 'Son kontrol')}: {lastCheckedAt.toLocaleTimeString()}</span>
              </div>
            )}
          </div>

          {/* Manuel Yenileme */}
          <div className="mt-3 pt-3 border-t border-slate-800 flex justify-end">
            <button
              type="button"
              disabled={isChecking}
              onClick={() => void refresh()}
              aria-label={t('CheckNow', 'Durumu Güncelle')}
              className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={cn('size-3.5', isChecking && 'animate-spin')} />
              {t('CheckNow', 'Durumu Güncelle')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
