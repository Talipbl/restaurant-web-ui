import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { CreateRolloutPlanModal } from '../CreateRolloutPlanModal';
import { branchBoxRolloutService } from '../../../../../api/services/devices/branchBoxRolloutService';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../../api/services/devices/branchBoxRolloutService', () => ({
  branchBoxRolloutService: {
    createPlan: vi.fn(),
  },
}));

describe('CreateRolloutPlanModal', () => {
  const mockReleases: any[] = [
    { id: 'rel-1', version: '1.6.0', packageId: 'pkg-1', status: 1, isSecurityRequired: true },
    { id: 'rel-2', version: '1.5.0', packageId: 'pkg-2', status: 2, isSecurityRequired: false }, // Withdrawn
  ];

  const mockTenants: any[] = [
    { id: 'ten-1', name: 'Restoran A' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders modal with available releases only', () => {
    render(
      <CreateRolloutPlanModal
        isOpen={true}
        releases={mockReleases}
        tenants={mockTenants}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Yeni Dağıtım Planı Aç')).toBeDefined();
    expect(screen.getByText(/v1.6.0/)).toBeDefined();
    // Withdrawn release (status: 2) should NOT be in the options
    expect(screen.queryByText(/v1.5.0/)).toBeNull();
  });

  it('submits form with valid inputs', async () => {
    const handleSuccess = vi.fn();
    vi.mocked(branchBoxRolloutService.createPlan).mockResolvedValueOnce({
      id: 'new-plan',
      name: 'Pilot Rollout',
    } as any);

    render(
      <CreateRolloutPlanModal
        isOpen={true}
        releases={mockReleases}
        tenants={mockTenants}
        onClose={vi.fn()}
        onSuccess={handleSuccess}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Pilot Filo Güncellemesi/);
    fireEvent.change(nameInput, { target: { value: 'Pilot Rollout' } });

    const select = screen.getByRole('combobox', { name: /Sürüm Seçin/i });
    fireEvent.change(select, { target: { value: 'rel-1' } });

    const submitBtn = screen.getByRole('button', { name: /Planı Oluştur/i });
    fireEvent.click(submitBtn);

    expect(branchBoxRolloutService.createPlan).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Pilot Rollout',
        releaseId: 'rel-1',
        failureThresholdPercent: 20,
      })
    );
  });
});
