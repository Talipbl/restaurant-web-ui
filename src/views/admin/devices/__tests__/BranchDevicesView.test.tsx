import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import BranchDevicesView from '../BranchDevicesView';
import { branchBoxService, type BranchBoxDto } from '../../../../api/services/devices/branchBoxService';
import { deviceService } from '../../../../api/services/devices/deviceService';
import type { DeviceDto, HardwareTerminalDto, DeviceCommandDto } from '../../../../api/services/devices/deviceTypes';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, fallback: string) => fallback,
  }),
  usePermission: () => ({
    isGranted: (_perm: string) => true,
  }),
}));

vi.mock('../../../../api/services/devices/branchBoxService', () => ({
  normalizeBranchBoxStatus: (status: any) => status,
  branchBoxService: {
    getList: vi.fn(),
  },
}));

vi.mock('../../../../api/services/devices/deviceService', () => ({
  deviceService: {
    getDevices: vi.fn(),
    getTerminals: vi.fn(),
    createDevice: vi.fn(),
    updateDevice: vi.fn(),
    setDeviceEnabled: vi.fn(),
    deleteDevice: vi.fn(),
    createTerminal: vi.fn(),
    updateTerminal: vi.fn(),
    deleteTerminal: vi.fn(),
    sendTestCommand: vi.fn(),
    getCommand: vi.fn(),
  },
}));

describe('BranchDevicesView (FED-179)', () => {
  const mockBox: BranchBoxDto = {
    id: 'box-123',
    organizationUnitId: 'ou-456',
    organizationUnitName: 'Kadıköy Şubesi',
    name: 'Kadıköy Ana Kutu',
    status: 'Active',
    isOnline: true,
    lastSeenAt: new Date().toISOString(),
    reportedVersion: 'v2.4.1',
    operatingSystem: 'Linux Ubuntu 24.04',
    pendingCommandCount: 2,
    lastTerminalCount: 3,
    isCutoverLocked: false,
    isBranchAuthorityHeld: true,
    isRecoveryRequired: false,
    bootstrapRunAppliedSectionCount: 0,
    bootstrapRunAppliedRecordCount: 0,
  };

  const mockDevices: DeviceDto[] = [
    {
      id: 'dev-1',
      organizationUnitId: 'ou-456',
      branchBoxId: 'box-123',
      kind: 'Printer',
      name: 'Mutfak Fiş Yazıcısı',
      driverKey: 'escpos-network',
      connectionInfo: '192.168.1.150:9100',
      isEnabled: true,
      lastHealthAt: new Date().toISOString(),
      lastReachable: true,
      lastReady: true,
      lastHealthDetail: null,
    },
    {
      id: 'dev-2',
      organizationUnitId: 'ou-456',
      branchBoxId: 'box-123',
      kind: 'CashDrawer',
      name: 'Kasa 1 Para Çekmecesi',
      driverKey: 'generic-drawer',
      connectionInfo: 'DK-Port',
      isEnabled: false, // Pasif cihaz
      lastHealthAt: new Date(Date.now() - 3600 * 1000).toISOString(), // 1 saat önce (Bayat)
      lastReachable: false,
      lastReady: false,
      lastHealthDetail: 'Bağlantı koptu',
    },
  ];

  const mockTerminals: HardwareTerminalDto[] = [
    {
      id: 'term-1',
      organizationUnitId: 'ou-456',
      branchBoxId: 'box-123',
      name: 'Kasa 1 (Dokunmatik POS)',
      lastSeenAt: new Date().toISOString(),
      isClockSkewed: false,
      isEnabled: true,
    },
    {
      id: 'term-2',
      organizationUnitId: 'ou-456',
      branchBoxId: 'box-123',
      name: 'Tablet 2 (Garson)',
      lastSeenAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      isClockSkewed: true, // Saat sapması yüksek!
      lastClockSkewMilliseconds: 4500,
      isEnabled: true,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(branchBoxService.getList).mockResolvedValue([mockBox]);
    vi.mocked(deviceService.getDevices).mockResolvedValue(mockDevices);
    vi.mocked(deviceService.getTerminals).mockResolvedValue(mockTerminals);
  });

  it('renders branch box overview and devices list correctly', async () => {
    render(<BranchDevicesView />);

    await waitFor(() => {
      expect(screen.getByText('Kadıköy Ana Kutu')).toBeInTheDocument();
      expect(screen.getByText('Çevrimiçi (Bulut Bağlantısı Açık)')).toBeInTheDocument();
      expect(screen.getByText('Mutfak Fiş Yazıcısı')).toBeInTheDocument();
      expect(screen.getByText('Kasa 1 Para Çekmecesi')).toBeInTheDocument();
    });
  });

  it('UX Rule: displays offline box as informational badge and NOT as an error', async () => {
    const offlineBox: BranchBoxDto = {
      ...mockBox,
      isOnline: false,
    };
    vi.mocked(branchBoxService.getList).mockResolvedValue([offlineBox]);

    render(<BranchDevicesView />);

    await waitFor(() => {
      expect(screen.getByText('Çevrimdışı (Yerel Satış Aktif)')).toBeInTheDocument();
    });
  });

  it('UX Rule: marks stale data with age indicator for old timestamps', async () => {
    render(<BranchDevicesView />);

    await waitFor(() => {
      // dev-2 1 saat önceydi, bu nedenle bayat rozeti görüntülenmeli
      const staleBadges = screen.getAllByText('Bayat');
      expect(staleBadges.length).toBeGreaterThan(0);
    });
  });

  it('UX Rule: disables test action for inactive devices (passive device cannot take new jobs)', async () => {
    render(<BranchDevicesView />);

    await waitFor(() => {
      expect(screen.getByText('Mutfak Fiş Yazıcısı')).toBeInTheDocument();
    });

    const testButtons = screen.getAllByRole('button', { name: /test/i });
    // dev-1 (aktif) buton aktif olmalı
    expect(testButtons[0]).not.toBeDisabled();
    // dev-2 (pasif) buton devre dışı olmalı
    expect(testButtons[1]).toBeDisabled();
  });

  it('switches between devices and terminals tabs and shows clock skew warning', async () => {
    render(<BranchDevicesView />);

    await waitFor(() => {
      expect(screen.getByText('Mutfak Fiş Yazıcısı')).toBeInTheDocument();
    });

    // Terminaller sekmesine tıkla
    const terminalsTab = screen.getByRole('button', { name: /terminaller/i });
    fireEvent.click(terminalsTab);

    await waitFor(() => {
      expect(screen.getByText('Kasa 1 (Dokunmatik POS)')).toBeInTheDocument();
      expect(screen.getByText('Tablet 2 (Garson)')).toBeInTheDocument();
      // Saat sapması uyarısı
      expect(screen.getByText(/Saat Sapması Yüksek!/)).toBeInTheDocument();
    });
  });

  it('opens test command modal and executes command', async () => {
    const mockCommandResult: DeviceCommandDto = {
      id: 'cmd-999',
      organizationUnitId: 'ou-456',
      deviceId: 'dev-1',
      commandType: 'Print',
      idempotencyKey: 'idem-1234567890123456',
      payload: '{"test":true}',
      status: 'Succeeded',
      attemptCount: 1,
    };
    vi.mocked(deviceService.sendTestCommand).mockResolvedValue(mockCommandResult);

    render(<BranchDevicesView />);

    await waitFor(() => {
      expect(screen.getByText('Mutfak Fiş Yazıcısı')).toBeInTheDocument();
    });

    const testButtons = screen.getAllByRole('button', { name: /test/i });
    fireEvent.click(testButtons[0]);

    // Modal açıldı
    expect(screen.getByText(/Cihaz Testi/)).toBeInTheDocument();

    // Testi Başlat butonuna tıkla
    const startTestBtn = screen.getByRole('button', { name: /Testi Başlat/i });
    fireEvent.click(startTestBtn);

    await waitFor(() => {
      expect(deviceService.sendTestCommand).toHaveBeenCalledWith('dev-1', expect.objectContaining({
        commandType: 'Print',
      }));
      expect(screen.getByText('Başarılı')).toBeInTheDocument();
    });
  });
});
