import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SyncExceptionManagementView from '../SyncExceptionManagementView';
import { MOCK_SYNC_EXCEPTIONS } from './mockSyncExceptions';

const mocks = vi.hoisted(() => ({
  getList: vi.fn(),
  resolve: vi.fn(),
  getAllBranches: vi.fn(),
  isGranted: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: mocks.l }),
  usePermission: () => ({ isGranted: mocks.isGranted }),
}));

vi.mock('../../../../api/services/sync/syncExceptionService', async () => {
  const actual = await vi.importActual('../../../../api/services/sync/syncExceptionService');
  return {
    ...actual,
    syncExceptionService: {
      getList: mocks.getList,
      resolve: mocks.resolve,
    },
  };
});

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getAll: mocks.getAllBranches,
  },
}));

describe('SyncExceptionManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getAllBranches.mockResolvedValue([
      { id: 'ou-kadikoy', displayName: 'Kadıköy Şubesi' },
      { id: 'ou-besiktas', displayName: 'Beşiktaş Şubesi' },
    ]);
    mocks.getList.mockResolvedValue({
      totalCount: MOCK_SYNC_EXCEPTIONS.length,
      items: MOCK_SYNC_EXCEPTIONS,
    });
  });

  it('yetkisiz kullanıcıya ForbiddenView ekranını göstermelidir', () => {
    mocks.isGranted.mockImplementation((perm: string) => perm !== 'Sync.Exceptions.Manage');

    render(<SyncExceptionManagementView />);

    expect(screen.getByText(/403 - Yetkisiz Erişim/i)).toBeInTheDocument();
    expect(mocks.getList).not.toHaveBeenCalled();
  });

  it('yetkili kullanıcı için başlığı, istatistik kartlarını ve istisnaları listelemelidir', async () => {
    render(<SyncExceptionManagementView />);

    expect(await screen.findByText('Senkron İstisna Kuyruğu ve Çözümleme')).toBeInTheDocument();
    expect(screen.getByText('Bekleyen İstisnalar')).toBeInTheDocument();
    expect(screen.getByText('Kritik Yaşlanmış (>12s)')).toBeInTheDocument();
    expect(screen.getByText('Bloklanan Komutlar')).toBeInTheDocument();

    // Kadıköy Şubesi ve Beşiktaş Şubesi kayıtları gelmeli
    expect(screen.getAllByText('Kadıköy Şubesi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Beşiktaş Şubesi').length).toBeGreaterThan(0);
  });

  it('12 saatten eski çözülmemiş kayıtlarda KRİTİK rozeti göstermelidir', async () => {
    render(<SyncExceptionManagementView />);

    await screen.findByText('Senkron İstisna Kuyruğu ve Çözümleme');

    // exc-101 14 saat önce oluştuğu için kritik rozet olmalı
    const badges = screen.getAllByText('KRİTİK');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('kuyruk boş olduğunda anlaşılır bir boş durum göstermelidir', async () => {
    mocks.getList.mockResolvedValue({
      totalCount: 0,
      items: [],
    });

    render(<SyncExceptionManagementView />);

    expect(await screen.findByText('Bekleyen Senkron İstisnası Yok')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Tüm şubelerdeki sipariş ve işlemler bulut ile eksiksiz senkronize durumda/i
      )
    ).toBeInTheDocument();
  });

  it('İncele & Çöz butonuna tıklandığında detay çekmecesini açmalıdır', async () => {
    render(<SyncExceptionManagementView />);

    await screen.findByText('Senkron İstisna Kuyruğu ve Çözümleme');

    const inspectBtn = screen.getByTestId('inspect-btn-exc-101');
    fireEvent.click(inspectBtn);

    expect(await screen.findByText('Senkron İstisna Detayı')).toBeInTheDocument();
    expect(screen.getByText('Bloklu Komut Zinciri')).toBeInTheDocument();
    expect(screen.getAllByText(/3 komut bekliyor/i).length).toBeGreaterThan(0);
  });
});
