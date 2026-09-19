import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HostBranchBoxPortalView } from '../HostBranchBoxPortalView';
import { hostBranchBoxService, type BranchBoxDto } from '../../../../api/services/devices/hostBranchBoxService';
import { tenantManagementService } from '../../../../api/services/tenant/tenantManagementService';
import * as AbpContextModule from '../../../../context/AbpContext';

vi.mock('../../../../api/services/devices/hostBranchBoxService');
vi.mock('../../../../api/services/tenant/tenantManagementService');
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
  });

  it('kutu listesini ve telemetri bilgilerini başarıyla render etmelidir', async () => {
    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
      expect(screen.getByText('Kadıköy Kasa 1')).toBeInTheDocument();
      expect(screen.getByText('Gusto Beşiktaş')).toBeInTheDocument();
      expect(screen.getByText('Gusto Kadıköy')).toBeInTheDocument();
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

  it('Pending kutuda Token butonuna basıldığında token modalını açmalıdır', async () => {
    vi.mocked(hostBranchBoxService.issueEnrollmentToken).mockResolvedValueOnce({
      branchBoxId: 'box-1',
      token: 'secret-token-123',
      expiresAt: '2026-09-13T10:00:00Z',
    });

    render(<HostBranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Kasa 1')).toBeInTheDocument();
    });

    const tokenBtn = screen.getByTitle('Kurulum Tokenı Üret');
    fireEvent.click(tokenBtn);

    await waitFor(() => {
      expect(hostBranchBoxService.issueEnrollmentToken).toHaveBeenCalledWith('box-1');
      expect(screen.getByText('BranchBox Kurulum Tokenı')).toBeInTheDocument();
      expect(screen.getByDisplayValue('secret-token-123')).toBeInTheDocument();
    });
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
});
