import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { BranchConnectionProvider, useBranchConnection } from '../BranchConnectionContext';
import apiClient from '../../api/apiClient';
import * as envModule from '../../config/env';

vi.mock('../../api/apiClient');
vi.mock('../../config/env', () => ({
  isBoxEnvironment: vi.fn(),
  isCloudEnvironment: vi.fn(),
  getAppEnvironment: vi.fn(),
  APP_ENV: 'Box',
}));

describe('BranchConnectionContext & useBranchConnection', () => {
  const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <BranchConnectionProvider>{children}</BranchConnectionProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(envModule.isBoxEnvironment).mockReturnValue(true);
    vi.mocked(envModule.isCloudEnvironment).mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('şube kutusu sağlıklı ve kuyruk boşken state "online" olmalıdır', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        isCloudConnected: true,
        pendingCommandCount: 0,
        oldestPendingCommandAgeSeconds: null,
        deadLetteredCommandCount: 0,
        lastCommandSyncSuccessAt: '2026-09-09T12:00:00Z',
        catalogVersion: '2026-09-09T12:00:00Z',
        catalogAgeSeconds: 120,
        isCatalogStale: false,
        catalogLastSuccessAt: '2026-09-09T12:00:00Z',
        boxTime: '2026-09-09T12:02:00Z',
        lastError: null,
      },
    } as any);

    const { result } = renderHook(() => useBranchConnection(), { wrapper });

    await waitFor(() => {
      expect(result.current.state).toBe('online');
      expect(result.current.isOnline).toBe(true);
      expect(result.current.pendingCount).toBe(0);
      expect(result.current.isCatalogStale).toBe(false);
    });
  });

  it('bekleyen komut varken ve bulut bağlıyken state "syncing" olmalıdır', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        isCloudConnected: true,
        pendingCommandCount: 4,
        oldestPendingCommandAgeSeconds: 45,
        deadLetteredCommandCount: 0,
        lastCommandSyncSuccessAt: '2026-09-09T12:00:00Z',
        catalogVersion: '2026-09-09T12:00:00Z',
        catalogAgeSeconds: 120,
        isCatalogStale: false,
        catalogLastSuccessAt: '2026-09-09T12:00:00Z',
        boxTime: '2026-09-09T12:02:00Z',
        lastError: null,
      },
    } as any);

    const { result } = renderHook(() => useBranchConnection(), { wrapper });

    await waitFor(() => {
      expect(result.current.state).toBe('syncing');
      expect(result.current.isSyncing).toBe(true);
      expect(result.current.pendingCount).toBe(4);
      expect(result.current.oldestPendingAgeSeconds).toBe(45);
    });
  });

  it('bulut bağlantısı yokken state "offline" olmalıdır', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        isCloudConnected: false,
        pendingCommandCount: 12,
        oldestPendingCommandAgeSeconds: 600,
        deadLetteredCommandCount: 0,
        lastCommandSyncSuccessAt: '2026-09-09T11:00:00Z',
        catalogVersion: '2026-09-09T11:00:00Z',
        catalogAgeSeconds: 3600,
        isCatalogStale: true,
        catalogLastSuccessAt: '2026-09-09T11:00:00Z',
        boxTime: '2026-09-09T12:00:00Z',
        lastError: 'Connection refused to cloud',
      },
    } as any);

    const { result } = renderHook(() => useBranchConnection(), { wrapper });

    await waitFor(() => {
      expect(result.current.state).toBe('offline');
      expect(result.current.isOffline).toBe(true);
      expect(result.current.isCatalogStale).toBe(true);
      expect(result.current.pendingCount).toBe(12);
    });
  });

  it('şube sunucusu ağ hatası verirse state "branch_unreachable" olmalıdır', async () => {
    const networkError = new Error('Network Error');
    (networkError as any).code = 'ERR_NETWORK';
    vi.mocked(apiClient.get).mockRejectedValueOnce(networkError);

    const { result } = renderHook(() => useBranchConnection(), { wrapper });

    await waitFor(() => {
      expect(result.current.state).toBe('branch_unreachable');
      expect(result.current.isBranchUnreachable).toBe(true);
    });
  });

  it('Cloud ortamında (isBoxEnvironment=false) API isteği tetiklenmemeli ve varsayılan online kalmalıdır', async () => {
    vi.mocked(envModule.isBoxEnvironment).mockReturnValue(false);
    vi.mocked(envModule.isCloudEnvironment).mockReturnValue(true);

    const { result } = renderHook(() => useBranchConnection(), { wrapper });

    expect(result.current.state).toBe('online');
    expect(result.current.isOnline).toBe(true);
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
