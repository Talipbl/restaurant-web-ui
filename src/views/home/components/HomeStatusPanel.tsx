import React, { useState, useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Settings as SettingsIcon, LayoutDashboard } from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { PERMISSION_WORKSPACE_MANAGEMENT } from '../../../config/navigation';
import type { OperationalMetrics } from '../useOperationalLauncherMetrics';
import OpenBusinessDayAction from './OpenBusinessDayAction';

export interface HomeStatusPanelProps {
  metrics: OperationalMetrics;
  variant?: 'terminal' | 'tablet' | 'phone';
  /** Terminal görünümündeki alt bardan cihaz ayarları çekmecesini açar. */
  onOpenDeviceSettings?: () => void;
}

export const HomeStatusPanel: React.FC<HomeStatusPanelProps> = ({ metrics, variant = 'terminal', onOpenDeviceSettings }) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();

  // Canlı Saat ve Tarih State'i
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    // Dakika başında veya her 10 saniyede saati senkronize et
    const timer = setInterval(() => {
      setNow(new Date());
    }, 10_000);
    return () => clearInterval(timer);
  }, []);

  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateString = now.toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const canAccessManagement = isGranted(PERMISSION_WORKSPACE_MANAGEMENT);

  // Hücre Değerleri (Hata varsa veya veri yoksa MOCK ASLA KULLANILMAZ, "—" gösterilir)
  const renderBusinessDayValue = () => {
    if (metrics.businessDay.hasError) return <span className="text-slate-400 font-bold">—</span>;
    if (metrics.businessDay.isOpen) {
      return (
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
            {l('Open', 'Açık')}
          </span>
          {metrics.businessDay.openedAtTime && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {metrics.businessDay.openedAtTime}'den beri
            </span>
          )}
        </div>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border border-slate-300 dark:border-slate-600 bg-slate-200/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-2xs">
        {l('Closed', 'Kapalı')}
      </span>
    );
  };

  const renderCashSessionValue = () => {
    if (metrics.cashSession.hasError) return <span className="text-slate-400 font-bold">—</span>;
    if (metrics.cashSession.isOpen) {
      return (
        <div className="flex items-center gap-1.5 justify-end">
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
            {l('Open', 'Açık')}
          </span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[100px]">
            {metrics.cashSession.sessionName}
          </span>
        </div>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border border-slate-300 dark:border-slate-600 bg-slate-200/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-2xs">
        {l('Closed', 'Kapalı')}
      </span>
    );
  };

  const renderOpenOrdersValue = () => {
    if (metrics.openOrders.hasError) return <span className="text-slate-400 font-bold">—</span>;
    if (metrics.openOrders.count === null) return <span className="text-slate-400 font-bold">—</span>;
    return <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">{metrics.openOrders.count}</span>;
  };

  const renderKitchenPendingValue = () => {
    if (metrics.kitchenPending.hasError) return <span className="text-slate-400 font-bold">—</span>;
    if (metrics.kitchenPending.count === null) return <span className="text-slate-400 font-bold">—</span>;
    return (
      <span className="text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
        {metrics.kitchenPending.count}
      </span>
    );
  };

  // ── TABLET VARYANTI (Yatay Şerit) ──
  if (variant === 'tablet') {
    return (
      <div className="home-status-panel-tablet flex flex-col gap-4 p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shadow-sm">
        <div className="flex items-baseline justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <span
            className="text-5xl font-light tracking-tight text-slate-900 dark:text-white tabular-nums font-sans"
            data-testid="status-panel-clock"
          >
            {timeString}
          </span>
          <span className="text-base font-medium text-slate-500 dark:text-slate-400 capitalize">
            {dateString}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{l('BusinessDay', 'İş günü')}</span>
            {renderBusinessDayValue()}
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">{l('CashSession', 'Kasa oturumu')}</span>
            {renderCashSessionValue()}
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 flex justify-between items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">{l('OpenOrders', 'Açık adisyon')}</span>
            {renderOpenOrdersValue()}
          </div>
          <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 flex justify-between items-center">
            <span className="text-xs text-amber-800 dark:text-amber-400 font-medium">{l('KitchenPending', 'Mutfakta bekleyen')}</span>
            {renderKitchenPendingValue()}
          </div>
        </div>
        <OpenBusinessDayAction isOpen={metrics.businessDay.isOpen} hasError={metrics.businessDay.hasError} />
      </div>
    );
  }

  // ── TELEFON VARYANTI (Kompakt 2x2 Grid) ──
  if (variant === 'phone') {
    return (
      <div className="home-status-panel-phone flex flex-col gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2.5">
          <span
            className="text-4xl font-light tracking-tight text-slate-900 dark:text-white tabular-nums font-sans"
            data-testid="status-panel-clock"
          >
            {timeString}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
            {dateString}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex flex-col gap-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{l('BusinessDay', 'İş günü')}</span>
            {renderBusinessDayValue()}
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex flex-col gap-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{l('CashSession', 'Kasa oturumu')}</span>
            {renderCashSessionValue()}
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{l('OpenOrders', 'Açık adisyon')}</span>
            {renderOpenOrdersValue()}
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/40 flex items-center justify-between">
            <span className="text-[11px] text-amber-800 dark:text-amber-400">{l('KitchenPending', 'Mutfakta')}</span>
            {renderKitchenPendingValue()}
          </div>
        </div>
        <OpenBusinessDayAction isOpen={metrics.businessDay.isOpen} hasError={metrics.businessDay.hasError} />
      </div>
    );
  }

  // ── TERMINAL VARYANTI (Varsayılan ≥ 1024px Sol 330px Panel) ──
  return (
    <aside className="home-status-panel-terminal w-[330px] shrink-0 flex flex-col justify-between border-r border-slate-200 dark:border-slate-700 p-6 bg-slate-50/50 dark:bg-slate-900/40">
      <div>
        {/* Büyük Canlı Saat & Tarih */}
        <div className="mb-8">
          <div
            className="text-[84px] font-extralight tracking-tight text-slate-900 dark:text-white leading-none tabular-nums font-sans"
            data-testid="status-panel-clock"
          >
            {timeString}
          </div>
          <div className="text-base font-medium text-slate-500 dark:text-slate-400 mt-2 capitalize">
            {dateString}
          </div>
        </div>

        {/* 4 Durum Satırı */}
        <div className="space-y-4">
          <div className="flex items-center justify-between py-2 border-b border-slate-200/60 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {l('BusinessDay', 'İş günü')}
            </span>
            {renderBusinessDayValue()}
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-200/60 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {l('CashSession', 'Kasa oturumu')}
            </span>
            {renderCashSessionValue()}
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-200/60 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {l('OpenOrders', 'Açık adisyon')}
            </span>
            {renderOpenOrdersValue()}
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-200/60 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {l('KitchenPending', 'Mutfakta bekleyen')}
            </span>
            {renderKitchenPendingValue()}
          </div>
        </div>
        <OpenBusinessDayAction
          isOpen={metrics.businessDay.isOpen}
          hasError={metrics.businessDay.hasError}
          className="mt-6"
        />
      </div>

      {/* Alt Bar: Cihaz Ayarları & Yönetim Paneli */}
      <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors p-1.5 px-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[48px]"
            onClick={() => onOpenDeviceSettings?.()}
            data-testid="device-settings-btn"
          >
            <SettingsIcon size={16} />
            <span>{l('DeviceSettings', 'Cihaz ayarları')}</span>
          </button>
        </div>

        {/* Yalnızca Yönetim İzni Olan Personele Görünen Yönetim Paneli Butonu */}
        {canAccessManagement && (
          <button
            type="button"
            onClick={() => navigate({ to: '/dashboard' })}
            className="w-full flex items-center justify-center gap-2 mt-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:text-white font-extrabold text-xs shadow-md transition-all min-h-[48px] active:scale-97 cursor-pointer border border-transparent dark:border-emerald-500"
            data-testid="management-panel-btn"
          >
            <LayoutDashboard size={16} />
            <span>{l('ManagementPanel', 'Yönetim paneli')}</span>
          </button>
        )}
      </div>
    </aside>
  );
};

export default HomeStatusPanel;
