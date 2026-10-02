import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BranchConnectionBadge } from '../BranchConnectionBadge';
import * as BranchConnectionContextModule from '../../../context/BranchConnectionContext';

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>();
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, defaultValOrOptions?: any) => {
        if (typeof defaultValOrOptions === 'string') return defaultValOrOptions;
        if (defaultValOrOptions?.defaultValue) return defaultValOrOptions.defaultValue;
        return key;
      },
    }),
  };
});

describe('BranchConnectionBadge', () => {
  it('online durumunda yeşil çevrimiçi rozeti göstermelidir', () => {
    vi.spyOn(BranchConnectionContextModule, 'useBranchConnection').mockReturnValue({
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
      lastCheckedAt: new Date(),
      isChecking: false,
      refresh: vi.fn(),
    });

    render(<BranchConnectionBadge />);

    expect(screen.getByText('Çevrimiçi')).toBeInTheDocument();
  });

  it('offline durumunda sarı çevrimdışı rozeti göstermelidir', () => {
    vi.spyOn(BranchConnectionContextModule, 'useBranchConnection').mockReturnValue({
      state: 'offline',
      boxStatus: null,
      isOnline: false,
      isSyncing: false,
      isOffline: true,
      isBranchUnreachable: false,
      isCatalogStale: false,
      pendingCount: 5,
      oldestPendingAgeSeconds: 120,
      catalogVersion: null,
      catalogAgeSeconds: null,
      lastSyncSuccessAt: null,
      lastCheckedAt: new Date(),
      isChecking: false,
      refresh: vi.fn(),
    });

    render(<BranchConnectionBadge />);

    expect(screen.getByText('Çevrimdışı')).toBeInTheDocument();
  });

  it('syncing durumunda bekleyen işlem sayısını rozette göstermelidir', () => {
    vi.spyOn(BranchConnectionContextModule, 'useBranchConnection').mockReturnValue({
      state: 'syncing',
      boxStatus: null,
      isOnline: false,
      isSyncing: true,
      isOffline: false,
      isBranchUnreachable: false,
      isCatalogStale: false,
      pendingCount: 3,
      oldestPendingAgeSeconds: 30,
      catalogVersion: null,
      catalogAgeSeconds: null,
      lastSyncSuccessAt: null,
      lastCheckedAt: new Date(),
      isChecking: false,
      refresh: vi.fn(),
    });

    render(<BranchConnectionBadge />);

    expect(screen.getByText(/Senkronlanıyor \(3\)/)).toBeInTheDocument();
  });

  it('tıklandığında detay popover açılmalıdır', () => {
    vi.spyOn(BranchConnectionContextModule, 'useBranchConnection').mockReturnValue({
      state: 'offline',
      boxStatus: {
        isCloudConnected: false,
        pendingCommandCount: 7,
        oldestPendingCommandAgeSeconds: 180,
        deadLetteredCommandCount: 0,
        lastCommandSyncSuccessAt: '2026-09-09T10:00:00Z',
        catalogVersion: '2026-09-09T10:00:00Z',
        catalogAgeSeconds: 7200,
        isCatalogStale: true,
        catalogLastSuccessAt: '2026-09-09T10:00:00Z',
        boxTime: '2026-09-09T12:00:00Z',
        lastError: null,
      },
      isOnline: false,
      isSyncing: false,
      isOffline: true,
      isBranchUnreachable: false,
      isCatalogStale: true,
      pendingCount: 7,
      oldestPendingAgeSeconds: 180,
      catalogVersion: '2026-09-09T10:00:00Z',
      catalogAgeSeconds: 7200,
      lastSyncSuccessAt: '2026-09-09T10:00:00Z',
      lastCheckedAt: new Date(),
      isChecking: false,
      refresh: vi.fn(),
    });

    render(<BranchConnectionBadge />);

    const badgeButton = screen.getByRole('button');
    fireEvent.click(badgeButton);

    expect(screen.getByText('Yerel Satış Modu (İnternetsiz)')).toBeInTheDocument();
    expect(screen.getByText(/7 adet/)).toBeInTheDocument();
  });
});
