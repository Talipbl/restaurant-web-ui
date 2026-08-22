import { useEffect, useState } from 'react';
import { ChefHat, RefreshCw, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

export type ConnectionStatus = 'online' | 'degraded' | 'offline';

interface KdsHeaderProps {
  branchName?: string;
  connectionStatus: ConnectionStatus;
  lastRefreshAt: Date | null;
  soundEnabled: boolean;
  isFetching: boolean;
  onToggleSound: () => void;
  onRefresh: () => void;
}

export function KdsHeader({
  branchName,
  connectionStatus,
  lastRefreshAt,
  soundEnabled,
  isFetching,
  onToggleSound,
  onRefresh,
}: KdsHeaderProps) {
  const { t } = useTranslation();
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeString = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const refreshedLabel = lastRefreshAt
    ? t('KdsUpdatedAt', { time: lastRefreshAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
    : t('Loading');

  return (
    <header className="mb-4 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-xl xl:flex-row xl:items-center xl:justify-between">
      {/* Sol: Şube ve Hat Bilgisi */}
      <div className="flex items-center gap-3.5">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/20">
          <ChefHat className="size-8" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{t('KitchenDisplay')}</h1>
          <p className="text-base font-semibold text-slate-400">{branchName ?? t('KdsBranchUnavailable')}</p>
        </div>
      </div>

      {/* Orta: Büyütülmüş Canlı Saat */}
      <div className="flex items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-950 px-6 py-2.5 shadow-inner">
        <span className="font-mono text-3xl font-black tracking-widest text-amber-400 sm:text-4xl" aria-live="polite">
          {timeString}
        </span>
      </div>

      {/* Sağ: Bağlantı Durumu, Ses ve Yenileme */}
      <div className="flex flex-wrap items-center justify-end gap-3 text-sm font-semibold">
        {/* Bağlantı İndikatörü */}
        <div
          className={cn(
            'flex items-center gap-2 rounded-xl border px-3.5 py-2 font-bold transition-colors',
            connectionStatus === 'online' && 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300',
            connectionStatus === 'degraded' && 'border-amber-500/50 bg-amber-950/40 text-amber-300',
            connectionStatus === 'offline' && 'border-rose-500/50 bg-rose-950/40 text-rose-300 animate-pulse'
          )}
        >
          {connectionStatus === 'offline' ? (
            <WifiOff className="size-5 text-rose-400" />
          ) : (
            <Wifi className={cn('size-5', connectionStatus === 'online' ? 'text-emerald-400' : 'text-amber-400')} />
          )}
          <span className="text-xs uppercase tracking-wider">
            {connectionStatus === 'online' && t('KdsOnline')}
            {connectionStatus === 'degraded' && t('KdsDegraded')}
            {connectionStatus === 'offline' && t('KdsOffline')}
          </span>
        </div>

        <span className="hidden rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-300 sm:inline-block">
          {refreshedLabel}
        </span>

        {/* Ses Aç/Kapat Butonu (min 48px touch) */}
        <Button
          type="button"
          variant="outline"
          className="min-h-12 border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-700 hover:text-white"
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
        >
          {soundEnabled ? <Volume2 className="size-5 text-emerald-400" /> : <VolumeX className="size-5 text-slate-400" />}
          <span className="hidden sm:inline">{soundEnabled ? t('KdsSoundOn') : t('KdsSoundOff')}</span>
        </Button>

        {/* Manuel Yenileme Butonu (min 48px touch) */}
        <Button
          type="button"
          variant="outline"
          className="min-h-12 border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-700 hover:text-white"
          onClick={onRefresh}
          disabled={isFetching}
        >
          <RefreshCw className={cn('size-5', isFetching && 'animate-spin')} aria-hidden="true" />
          <span className="hidden sm:inline">{t('Refresh')}</span>
        </Button>
      </div>
    </header>
  );
}
