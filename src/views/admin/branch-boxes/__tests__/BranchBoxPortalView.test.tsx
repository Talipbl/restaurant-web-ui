import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import BranchBoxPortalView from '../BranchBoxPortalView';
import { branchBoxService, type BranchBoxDto } from '../../../../api/services/devices/branchBoxService';
import { cutoverAuthorizationService } from '../../../../api/services/sync/cutoverAuthorizationService';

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
    getChannelHealth: vi.fn(),
  },
}));

vi.mock('../../../../api/services/sync/cutoverAuthorizationService', () => ({
  cutoverAuthorizationService: {
    getOpenForBox: vi.fn(),
    getListForBox: vi.fn(),
    getReadiness: vi.fn(),
    approve: vi.fn(),
    revoke: vi.fn(),
    abortCutover: vi.fn(),
  },
}));

describe('BranchBoxPortalView', () => {
  const mockBoxes: BranchBoxDto[] = [
    {
      id: 'box-1',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Kadıköy Şubesi',
      name: 'Kasa Kutu 1',
      status: 'Enrolled',
      isOnline: true,
      isCutoverLocked: false,
      isBranchAuthorityHeld: false,
      isRecoveryRequired: false,
      bootstrapRunAppliedSectionCount: 0,
      bootstrapRunAppliedRecordCount: 0,
    },
    {
      id: 'box-2',
      organizationUnitId: 'ou-2',
      organizationUnitName: 'Beşiktaş Şubesi',
      name: 'Kasa Kutu 2',
      status: 'Active',
      isOnline: true,
      isCutoverLocked: false,
      isBranchAuthorityHeld: true,
      isRecoveryRequired: false,
      bootstrapRunAppliedSectionCount: 5,
      bootstrapRunAppliedRecordCount: 12000,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(branchBoxService.getList).mockResolvedValue(mockBoxes);
    vi.mocked(cutoverAuthorizationService.getOpenForBox).mockResolvedValue(null);
    vi.mocked(cutoverAuthorizationService.getListForBox).mockResolvedValue([]);
    vi.mocked(cutoverAuthorizationService.getReadiness).mockResolvedValue({
      openOrderCount: 0,
      openCashSessionCount: 0,
      isBusinessDayOpen: false,
      boxStatus: 'Enrolled',
      saleEnabledProductCount: 10,
      insufficientStockProductCount: 0,
      blockers: [],
      isSatisfied: true,
    });
  });

  it('renders box rows and operational summaries', async () => {
    render(<BranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kasa Kutu 1')).toBeInTheDocument();
      expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
      expect(screen.getByText('Kasa Kutu 2')).toBeInTheDocument();
      expect(screen.getByText('Beşiktaş Şubesi')).toBeInTheDocument();
    });

    // CRITICAL: There must NOT be an activation button anywhere on the tenant portal!
    expect(screen.queryByText(/Aktive Et/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Activate/i)).not.toBeInTheDocument();
  });

  it('filters boxes based on search query', async () => {
    render(<BranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kasa Kutu 1')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Kutu adı veya şube ile ara.../i);
    fireEvent.change(searchInput, { target: { value: 'Beşiktaş' } });

    expect(screen.queryByText('Kasa Kutu 1')).not.toBeInTheDocument();
    expect(screen.getByText('Kasa Kutu 2')).toBeInTheDocument();
  });

  it('opens detail drawer when Detay & Onay is clicked', async () => {
    render(<BranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kasa Kutu 1')).toBeInTheDocument();
    });

    const detailButtons = screen.getAllByRole('button', { name: /Detay & Onay/i });
    fireEvent.click(detailButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Şube Kutusu & Geçiş Detayları')).toBeInTheDocument();
    });
  });

  it('renders worstState channel health badge when channel health is enabled', async () => {
    vi.mocked(branchBoxService.getChannelHealth).mockResolvedValueOnce({
      isEnabled: true,
      totalCount: 1,
      items: [
        {
          branchBoxId: 'box-1',
          tenantId: 't-1',
          organizationUnitId: 'ou-1',
          name: 'Kasa Kutu 1',
          status: 'Enrolled' as any,
          isOnline: true,
          worstState: 5, // Healthy
          channels: [],
        },
      ],
    });

    render(<BranchBoxPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kanal Sağlığı')).toBeInTheDocument();
      expect(screen.getByTestId('box-channel-health-box-1')).toBeInTheDocument();
    });
  });
});
