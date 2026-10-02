/**
 * Şube kutusu ve bulut bağlantı durumu tipleri (bkz. FED-180 & ADR.md).
 *
 * İki farklı arıza net ayrılır:
 * - 'branch_unreachable' : Şube sunucusuna (kutunun LAN adresine) ulaşılamıyor (satış durur).
 * - 'offline'            : Kutu ayakta, satış yerelde devam eder, buluta ulaşılamıyor.
 * - 'syncing'            : Kutu ayakta, bekleyen yerel işlemler buluta aktarılıyor.
 * - 'online'             : Kutu ayakta, internet bağlantısı tam ve outbox kuyruğu boş.
 */
export type BranchConnectionState = 'online' | 'syncing' | 'offline' | 'branch_unreachable';

export interface BranchBoxStatus {
  isCloudConnected: boolean;
  pendingCommandCount: number;
  oldestPendingCommandAgeSeconds: number | null;
  deadLetteredCommandCount: number;
  lastCommandSyncSuccessAt: string | null;
  catalogVersion: string | null;
  catalogAgeSeconds: number | null;
  isCatalogStale: boolean;
  catalogLastSuccessAt: string | null;
  boxTime: string;
  lastError: string | null;
}

export interface BranchConnectionContextValue {
  state: BranchConnectionState;
  boxStatus: BranchBoxStatus | null;
  isOnline: boolean;
  isSyncing: boolean;
  isOffline: boolean;
  isBranchUnreachable: boolean;
  isCatalogStale: boolean;
  pendingCount: number;
  oldestPendingAgeSeconds: number | null;
  catalogVersion: string | null;
  catalogAgeSeconds: number | null;
  lastSyncSuccessAt: string | null;
  lastCheckedAt: Date | null;
  isChecking: boolean;
  refresh: () => Promise<void>;
}
