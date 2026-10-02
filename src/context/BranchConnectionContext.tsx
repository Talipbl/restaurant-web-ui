import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import apiClient from '../api/apiClient';
import type { BranchBoxStatus, BranchConnectionContextValue, BranchConnectionState } from '../types/branchConnection';
import { isBoxEnvironment } from '../config/env';

const POLLING_INTERVAL_MS = 8000;

const BranchConnectionContext = createContext<BranchConnectionContextValue | undefined>(undefined);

export const BranchConnectionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<BranchConnectionState>('online');
  const [boxStatus, setBoxStatus] = useState<BranchBoxStatus | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkConnection = useCallback(async () => {
    // BranchBox sağlık kontrolü YALNIZCA Box ortamında çalıştırılır.
    // Cloud ortamında /api/branchbox/status uç noktası mevcut değildir.
    if (!isBoxEnvironment()) {
      return;
    }

    setIsChecking(true);
    try {
      // Şube kutusu durum uç noktasını çağır (bkz. FED-180 & REST-312)
      const response = await apiClient.get<BranchBoxStatus>('/branchbox/status', {
        timeout: 5000,
        // Bu istek başarısız olsa dahi global axios response interceptor'ın 401 yönlendirmesini tetiklemesini engelle
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });

      const data = response.data;
      setBoxStatus(data);
      setLastCheckedAt(new Date());

      if (!data.isCloudConnected) {
        setState('offline');
      } else if (data.pendingCommandCount > 0) {
        setState('syncing');
      } else {
        setState('online');
      }
    } catch (error: any) {
      setLastCheckedAt(new Date());

      // Ağ hatası veya bağlantı reddi: Şube sunucusuna (SPA'nın kendi origin'ine) ulaşılamıyor!
      const isNetworkError = !error?.response || error?.code === 'ERR_NETWORK' || error?.code === 'ECONNABORTED';
      if (isNetworkError) {
        setBoxStatus(null);
        setState('branch_unreachable');
      } else {
        // Sunucu 500 vb. bir hata döndüyse ama cevap verdiyse:
        setState('offline');
      }
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    // Yalnızca Box ortamında kontrol ve polling başlat
    if (!isBoxEnvironment()) {
      return;
    }

    // İlk kontrol
    void checkConnection();

    // Periyodik kontrol
    const timer = setInterval(() => {
      void checkConnection();
    }, POLLING_INTERVAL_MS);

    // Tarayıcı çevrimiçi/çevrimdışı olayları
    const handleOnline = () => void checkConnection();
    const handleOffline = () => {
      void checkConnection();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkConnection]);

  const value: BranchConnectionContextValue = {
    state,
    boxStatus,
    isOnline: state === 'online',
    isSyncing: state === 'syncing',
    isOffline: state === 'offline',
    isBranchUnreachable: state === 'branch_unreachable',
    isCatalogStale: boxStatus?.isCatalogStale ?? false,
    pendingCount: boxStatus?.pendingCommandCount ?? 0,
    oldestPendingAgeSeconds: boxStatus?.oldestPendingCommandAgeSeconds ?? null,
    catalogVersion: boxStatus?.catalogVersion ?? null,
    catalogAgeSeconds: boxStatus?.catalogAgeSeconds ?? null,
    lastSyncSuccessAt: boxStatus?.lastCommandSyncSuccessAt ?? null,
    lastCheckedAt,
    isChecking,
    refresh: checkConnection,
  };

  return (
    <BranchConnectionContext.Provider value={value}>
      {children}
    </BranchConnectionContext.Provider>
  );
};

const defaultConnectionValue: BranchConnectionContextValue = {
  state: 'online',
  boxStatus: null,
  isOnline: true,
  isSyncing: false,
  isOffline: false,
  isBranchUnreachable: false,
  isCatalogStale: false,
  pendingCount: 0,
  oldestPendingAgeSeconds: null,
  catalogVersion: null,
  catalogAgeSeconds: null,
  lastSyncSuccessAt: null,
  lastCheckedAt: null,
  isChecking: false,
  refresh: async () => {},
};

export function useBranchConnection(): BranchConnectionContextValue {
  const context = useContext(BranchConnectionContext);
  return context ?? defaultConnectionValue;
}
