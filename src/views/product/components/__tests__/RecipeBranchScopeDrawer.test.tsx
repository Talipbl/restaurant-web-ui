import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RecipeBranchScopeDrawer from '../RecipeBranchScopeDrawer';
import { organizationUnitService } from '../../../../api/services/shared/organizationUnitService';
import { recipeService } from '../../../../api/services/product/recipeService';
import UnsavedChangesProvider from '../../../../context/UnsavedChangesContext';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || _key,
  }),
  useAbp: () => ({
    currentUser: { id: 'test-user', userName: 'admin', roles: ['admin'] },
  }),
}));

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/recipeService', () => ({
  recipeService: {
    setOrganizationUnits: vi.fn(),
  },
}));

describe('RecipeBranchScopeDrawer Component', () => {
  const mockBranches = [
    { id: 'ou-1', displayName: 'Kadıköy Şubesi', code: 'KDK-01' },
    { id: 'ou-2', displayName: 'Beşiktaş Şubesi', code: 'BSK-01' },
    { id: 'ou-3', displayName: 'Vadi İstanbul', code: 'VAD-01' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (organizationUnitService.getContext as any).mockResolvedValue({
      accessibleOrganizationUnits: mockBranches,
      currentOrganizationUnitId: 'ou-1',
    });
  });

  it('renders drawer with accessible branches and allows searching', async () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <RecipeBranchScopeDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        initialBranchScope="specific"
        initialBranchIds={['ou-1']}
        onSave={handleSave}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
      expect(screen.getByText('Beşiktaş Şubesi')).toBeInTheDocument();
      expect(screen.getByText('Vadi İstanbul')).toBeInTheDocument();
    });

    // Search query
    const searchInput = screen.getByPlaceholderText(/Şube adı veya koduyla ara/i);
    fireEvent.change(searchInput, { target: { value: 'Beşiktaş' } });

    expect(screen.getByText('Beşiktaş Şubesi')).toBeInTheDocument();
    expect(screen.queryByText('Kadıköy Şubesi')).not.toBeInTheDocument();
  });

  it('switches between tenant-wide and specific scopes and calculates diff', async () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <RecipeBranchScopeDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        initialBranchScope="tenant-wide"
        initialBranchIds={[]}
        onSave={handleSave}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkezi Reçete Kapsamı')).toBeInTheDocument();
    });

    // Switch to Belirli Şubeler
    const specificBtn = screen.getByRole('button', { name: /Belirli Şubeler/i });
    fireEvent.click(specificBtn);

    // Diff summary should show up
    await waitFor(() => {
      expect(screen.getByText('Değişiklik Özeti')).toBeInTheDocument();
    });
  });

  it('handles Select All and Deselect All bulk actions', async () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <RecipeBranchScopeDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        initialBranchScope="specific"
        initialBranchIds={['ou-1']}
        onSave={handleSave}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    });

    // Click Tümünü Seç
    const selectAllBtn = screen.getByRole('button', { name: 'Tümünü Seç' });
    fireEvent.click(selectAllBtn);

    expect(screen.getByRole('button', { name: /Seçili \(3\)/i })).toBeInTheDocument();

    // Click Tümünü Kaldır
    const deselectAllBtn = screen.getByRole('button', { name: 'Tümünü Kaldır' });
    fireEvent.click(deselectAllBtn);

    expect(screen.getByRole('button', { name: /Seçili \(0\)/i })).toBeInTheDocument();
  });

  it('saves branch changes with setOrganizationUnits endpoint and invokes onSave', async () => {
    (recipeService.setOrganizationUnits as any).mockResolvedValue({ id: 'rec-001', organizationUnitIds: ['ou-1', 'ou-2'] });
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <RecipeBranchScopeDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        initialBranchScope="specific"
        initialBranchIds={['ou-1']}
        onSave={handleSave}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Beşiktaş Şubesi')).toBeInTheDocument();
    });

    // Check Beşiktaş
    const besiktasCard = screen.getByText('Beşiktaş Şubesi').closest('label');
    if (besiktasCard) {
      fireEvent.click(besiktasCard);
    }

    // Save
    const saveBtn = screen.getByRole('button', { name: /Kapsamı Kaydet/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(recipeService.setOrganizationUnits).toHaveBeenCalledWith('rec-001', ['ou-1', 'ou-2']);
      expect(handleSave).toHaveBeenCalledWith('specific', ['ou-1', 'ou-2']);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  it('asks for confirmation when closing with unsaved changes', async () => {
    const handleClose = vi.fn();
    const handleSave = vi.fn();

    render(
      <UnsavedChangesProvider>
        <RecipeBranchScopeDrawer
          isOpen={true}
          onClose={handleClose}
          recipeId="rec-001"
          recipeName="Dana Antrikot Izgara"
          initialBranchScope="specific"
          initialBranchIds={['ou-1']}
          onSave={handleSave}
        />
      </UnsavedChangesProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    });

    // Select Beşiktaş
    const besiktasCard = screen.getByText('Beşiktaş Şubesi').closest('label');
    if (besiktasCard) {
      fireEvent.click(besiktasCard);
    }

    // Click Vazgeç
    const cancelBtn = screen.getByRole('button', { name: 'Vazgeç' });
    fireEvent.click(cancelBtn);

    // Unsaved changes dialog should open
    expect(screen.getByText('Kaydedilmemiş Değişiklikler')).toBeInTheDocument();
    expect(screen.getByText(/Şube seçimlerinizde kaydedilmemiş değişiklikler var/i)).toBeInTheDocument();
  });
});
