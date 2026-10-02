import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import CutoverApprovalModal from '../components/CutoverApprovalModal';
import { cutoverAuthorizationService } from '../../../../api/services/sync/cutoverAuthorizationService';
import type { BranchBoxDto } from '../../../../api/services/devices/branchBoxService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, fallback: string) => fallback,
  }),
}));

vi.mock('../../../../api/services/sync/cutoverAuthorizationService', () => ({
  cutoverAuthorizationService: {
    approve: vi.fn(),
  },
}));

describe('CutoverApprovalModal', () => {
  const mockBox: BranchBoxDto = {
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
  };

  it('renders critical write lock warning and submits approval', async () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    vi.mocked(cutoverAuthorizationService.approve).mockResolvedValueOnce({
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      approvedByUserId: 'user-1',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      isOpen: true,
    });

    render(
      <CutoverApprovalModal
        isOpen={true}
        box={mockBox}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    );

    // Warning text must be clearly shown
    expect(
      screen.getByText(/DİKKAT: Geçiş başladığında şubenin buluttaki yazma işlemleri kilitlenecektir/i)
    ).toBeInTheDocument();

    const approveButton = screen.getByRole('button', { name: /Geçişi Onayla/i });
    fireEvent.click(approveButton);

    await waitFor(() => {
      expect(cutoverAuthorizationService.approve).toHaveBeenCalledWith({ boxId: 'box-1' });
      expect(handleSuccess).toHaveBeenCalled();
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
