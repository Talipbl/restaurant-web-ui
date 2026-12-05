import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HostBranchBoxPortalView } from '../HostBranchBoxPortalView';
import { hostBranchBoxService, type BranchBoxDto } from '../../../../api/services/devices/hostBranchBoxService';
import { tenantManagementService } from '../../../../api/services/tenant/tenantManagementService';
import * as AbpContextModule from '../../../../context/AbpContext';

vi.mock('../../../../api/services/devices/hostBranchBoxService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../api/services/devices/hostBranchBoxService')>();
  return {
    ...actual,
    hostBranchBoxService: {
      ...actual.hostBranchBoxService,
      getList: vi.fn(),
      getChannelHealth: vi.fn(),
      downloadInstallFile: vi.fn(),
      abortCutover: vi.fn(),
      get: vi.fn(),
    },
  };
});

vi.mock('../../../../api/services/tenant/tenantManagementService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../api/services/tenant/tenantManagementService')>();
  return {
    ...actual,
    tenantManagementService: {
      ...actual.tenantManagementService,
      getTenants: vi.fn(),
    },
  };
});

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

describe('HostBranchBoxPortalView (FED-183)', () => {
  const mockBoxes: BranchBoxDto[] = [
    {
      id: 'box-1',
      tenantId: 't-1',
      tenantName: 'Gusto Beşiktaş',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Beşiktaş Şubesi',
      name: 'Beşiktaş Kasa 1',
      status: 'Pending',
      isOnline: false,
      isCutoverLocked: false,
      isBranchAuthorityHeld: false,
      isRecoveryRequired: false,
      bootstrapRunAppliedSectionCount: 0,
      bootstrapRunAppliedRecordCount: 0,
      pendingCommandCount: 0,
    },
    {
      id: 'box-2',
      tenantId: 't-2',
      tenantName: 'Gusto Kadıköy',
      organizationUnitId: 'ou-2',
      organizationUnitName: 'Kadıköy Şubesi',
      name: 'Kadıköy Kasa 1',
      status: 'Active',
      isOnline: true,
      isCutoverLocked: false,
      isBranchAuthorityHeld: true,
      isRecoveryRequired: false,
      bootstrapRunAppliedSectionCount: 15,
      bootstrapRunAppliedRecordCount: 12500,
      pendingCommandCount: 3,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AbpContextModule, 'useLocalization').mockReturnValue({
      l: (key: string, defaultVal?: string) => defaultVal || key,
    } as any);
    vi.spyOn(AbpContextModule, 'usePermission').mockReturnValue({
      isGranted: vi.fn().mockReturnValue(true),
    } as any);

    vi.mocked(tenantManagementService.getTenants).mockResolvedValue({
      items: [
        { id: 't-1', name: 'Gusto Beşiktaş', extraProperties: {} },
        { id: 't-2', name: 'Gusto Kadıköy', extraProperties: {} },
      ],
      totalCount: 2,
    });
    vi.mocked(hostBranchBoxService.getList).mockResolvedValue(mockBoxes);
    vi.mocked(hostBranchBoxService.getChannelHealth).mockResolvedValue({ isEnabled: true, items: [] } as any);
  });

  it('kutu listesini ve telemetri bilgilerini başarıyla render etmelidir', async () => {
    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
      expect(screen.getAllByText('Gusto Beşiktaş').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Gusto Kadıköy').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('arama kutusuna yazıldığında listeyi filtrelemelidir', async () => {
    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Kutu, şube veya kiracı ara/i);
    fireEvent.change(searchInput, { target: { value: 'Kadıköy' } });

    await waitFor(() => {
      expect(screen.queryByText('Beşiktaş Kasa 1')).not.toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
    });
  });

  it('Kurulum Dosyası düğmesi kurulum dosyasını indirir ve token geçerliliğini söyler', async () => {
    vi.mocked(hostBranchBoxService.downloadInstallFile).mockResolvedValueOnce({
      formatVersion: 1,
      organizationUnitId: 'ou-1',
      boxId: 'box-1',
      boxName: 'Beşiktaş Kasa 1',
      cloudBaseUrl: 'https://besiktas.example.com/',
      enrollmentToken: 'secret-token-123',
      enrollmentTokenExpiresAt: '2026-09-13T10:00:00Z',
      issuedAt: '2026-09-12T10:00:00Z',
    });

    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByTitle('Kurulum Dosyasını İndir')[0]);

    await waitFor(() => {
      expect(hostBranchBoxService.downloadInstallFile).toHaveBeenCalledWith('box-1');
      expect(screen.getByTestId('install-file-info')).toHaveTextContent('24 saat');
    });
    expect(screen.queryByText('secret-token-123')).not.toBeInTheDocument();
  });

  it('kutu listesinde kanal sağlığı worstState rozetini render etmelidir', async () => {
    vi.mocked(hostBranchBoxService.getChannelHealth).mockResolvedValueOnce({
      isEnabled: true,
      totalCount: 2,
      items: [
        {
          branchBoxId: 'box-1',
          tenantId: 't-1',
          organizationUnitId: 'ou-1',
          name: 'Beşiktaş Kasa 1',
          status: 'Pending' as any,
          isOnline: false,
          worstState: 0, // Unknown
          channels: [],
        },
        {
          branchBoxId: 'box-2',
          tenantId: 't-2',
          organizationUnitId: 'ou-2',
          name: 'Kadıköy Kasa 1',
          status: 'Active' as any,
          isOnline: true,
          worstState: 5, // Healthy
          channels: [],
        },
      ],
    });

    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kanal Sağlığı')).toBeInTheDocument();
      expect(screen.getByText('Sağlıklı')).toBeInTheDocument();
    });
  });

  it('(FED-186) backend tenantName göndermediğinde tenantMap üzerinden kiracı adını çözmeli ve ID rozetlerini göstermelidir', async () => {
    const boxesWithoutTenantName: BranchBoxDto[] = [
      {
        id: 'box-guid-999',
        tenantId: 't-1',
        // tenantName is intentionally undefined/null as in backend BranchBoxDtoFactory
        organizationUnitId: 'ou-guid-888',
        organizationUnitName: 'Levent Şubesi',
        name: 'Levent Kasa 1',
        status: 'Active',
        isOnline: true,
        isCutoverLocked: false,
        isBranchAuthorityHeld: false,
        isRecoveryRequired: false,
        bootstrapRunAppliedSectionCount: 0,
        bootstrapRunAppliedRecordCount: 0,
        pendingCommandCount: 0,
      },
    ];

    vi.mocked(hostBranchBoxService.getList).mockResolvedValue(boxesWithoutTenantName);

    const { container } = render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Levent Kasa 1')).toBeInTheDocument();
      // t-1 'Gusto Beşiktaş' olarak çözümlenmeli (hem filtre option hem tabloda mevcut)
      expect(screen.getAllByText('Gusto Beşiktaş').length).toBeGreaterThanOrEqual(1);
      // Kutu ID rozeti görünmeli
      expect(screen.getByText('box-guid...')).toBeInTheDocument();
      // Kiracı ID rozeti görünmeli
      expect(screen.getByText('T-ID:')).toBeInTheDocument();
      // Şube ID rozeti görünmeli
      expect(screen.getByText('OU-ID:')).toBeInTheDocument();
    });
  });

  it('(FED-186) boxId, tenantId veya organizationUnitId ile arama yapılabilmelidir', async () => {
    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Kutu, şube veya kiracı ara/i);

    // Kutu id ile ara
    fireEvent.change(searchInput, { target: { value: 'box-2' } });

    await waitFor(() => {
      expect(screen.queryByText('Beşiktaş Kasa 1')).not.toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
    });

    // Kiracı id ile ara
    fireEvent.change(searchInput, { target: { value: 't-1' } });

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
      expect(screen.queryByText('Kadıköy Kasa 1')).not.toBeInTheDocument();
    });

    // Şube id ile ara
    fireEvent.change(searchInput, { target: { value: 'ou-2' } });

    await waitFor(() => {
      expect(screen.queryByText('Beşiktaş Kasa 1')).not.toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
    });
  });
});
