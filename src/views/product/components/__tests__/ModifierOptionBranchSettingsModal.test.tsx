import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ModifierOptionBranchSettingsModal from '../ModifierOptionBranchSettingsModal';
import { modifierGroupService } from '../../../../api/services/product/modifierGroupService';
import { organizationUnitService } from '../../../../api/services';

const mockBranches = [
  { id: 'ou-1', displayName: 'Merkez Şube', code: 'HQ' },
  { id: 'ou-2', displayName: 'Kadıköy Şube', code: 'KDK' },
];

const mockSettings = [
  {
    id: 'setting-1',
    modifierOptionId: 'opt-1',
    organizationUnitId: 'ou-1',
    organizationUnitDisplayName: 'Merkez Şube',
    isAvailableForSale: true,
    extraCharge: 5.5,
  },
  {
    id: 'setting-2',
    modifierOptionId: 'opt-1',
    organizationUnitId: 'ou-2',
    organizationUnitDisplayName: 'Kadıköy Şube',
    isAvailableForSale: false,
    extraCharge: 0,
  },
];

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../../api/services/product/modifierGroupService', () => ({
  modifierGroupService: {
    getOptionBranchSettings: vi.fn(),
    setOptionBranchSetting: vi.fn(),
    deleteOptionBranchSetting: vi.fn(),
  },
}));

vi.mock('../../../../api/services', () => ({
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

describe('ModifierOptionBranchSettingsModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(organizationUnitService.getContext).mockResolvedValue({
      accessibleOrganizationUnits: mockBranches,
      currentOrganizationUnitId: 'ou-1',
    } as any);
    vi.mocked(modifierGroupService.getOptionBranchSettings).mockResolvedValue(mockSettings as any);
  });

  it('renders accessible branches, current sale status, and extra charge', async () => {
    render(
      <ModifierOptionBranchSettingsModal
        isOpen={true}
        option={{ id: 'opt-1', name: 'Ekstra Cheddar' }}
        groupName="Burger Malzemeleri"
        onClose={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(organizationUnitService.getContext).toHaveBeenCalled();
      expect(modifierGroupService.getOptionBranchSettings).toHaveBeenCalledWith('opt-1');
    });

    expect(screen.getByText('Şube Ayarları: Ekstra Cheddar')).toBeInTheDocument();
    expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şube')).toBeInTheDocument();

    // Check custom badge and values
    expect(screen.getByText('+₺5.50')).toBeInTheDocument();
    expect(screen.getByText('Satışa Açık')).toBeInTheDocument();
    expect(screen.getByText('Satışa Kapalı')).toBeInTheDocument();
  });

  it('allows editing branch availability and extra charge, saving successfully', async () => {
    vi.mocked(modifierGroupService.setOptionBranchSetting).mockResolvedValue(undefined as any);
    const onSuccess = vi.fn();

    render(
      <ModifierOptionBranchSettingsModal
        isOpen={true}
        option={{ id: 'opt-1', name: 'Ekstra Cheddar' }}
        groupName="Burger Malzemeleri"
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

    const editBtns = screen.getAllByTitle('Düzenle');
    fireEvent.click(editBtns[0]);

    // Extra charge input should be visible
    const chargeInput = screen.getByPlaceholderText('0.00');
    fireEvent.change(chargeInput, { target: { value: '8.50' } });

    const saveBtn = screen.getByRole('button', { name: /Kaydet/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(modifierGroupService.setOptionBranchSetting).toHaveBeenCalledWith('opt-1', {
        organizationUnitId: 'ou-1',
        isAvailableForSale: true,
        extraCharge: 8.5,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('allows deleting custom branch override and resetting to default', async () => {
    vi.mocked(modifierGroupService.deleteOptionBranchSetting).mockResolvedValue(undefined as any);
    const onSuccess = vi.fn();

    render(
      <ModifierOptionBranchSettingsModal
        isOpen={true}
        option={{ id: 'opt-1', name: 'Ekstra Cheddar' }}
        groupName="Burger Malzemeleri"
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Merkez Şube')).toBeInTheDocument();
    });

    const resetBtns = screen.getAllByTitle('Varsayılana Sıfırla');
    fireEvent.click(resetBtns[0]);

    await waitFor(() => {
      expect(modifierGroupService.deleteOptionBranchSetting).toHaveBeenCalledWith('setting-1');
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});
