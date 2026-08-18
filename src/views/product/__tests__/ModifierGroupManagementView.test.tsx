import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ModifierGroupManagementView from '../ModifierGroupManagementView';
import { modifierGroupService } from '../../../api/services/product/modifierGroupService';
import { ingredientService } from '../../../api/services/inventory/ingredientService';
import { ModifierSelectionType } from '../../../api/models/commerce';

const mockGroups = [
  {
    id: 'mod-1',
    name: 'Burger Sosları',
    code: 'MOD-SAUCE',
    isRequired: true,
    selectionType: ModifierSelectionType.Single,
    displayOrder: 1,
    isActive: true,
    options: [
      { id: 'opt-1', name: 'Ketçap', displayOrder: 1, extraCharge: 0, ingredientDeltas: [] },
      { id: 'opt-2', name: 'Mayonez', displayOrder: 2, extraCharge: 0, ingredientDeltas: [] },
    ],
  },
  {
    id: 'mod-2',
    name: 'Ekstra Malzemeler',
    code: 'MOD-EXTRA',
    isRequired: false,
    selectionType: ModifierSelectionType.Multi,
    displayOrder: 2,
    isActive: false,
    options: [
      { id: 'opt-3', name: 'Ekstra Peynir', displayOrder: 1, extraCharge: 15, ingredientDeltas: [] },
    ],
  },
];

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../api/services/product/modifierGroupService', () => ({
  modifierGroupService: {
    getList: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn().mockResolvedValue([]),
  },
}));

describe('ModifierGroupManagementView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(modifierGroupService.getList).mockResolvedValue(mockGroups as any);
  });

  it('renders modifier groups table and statistics cards', async () => {
    render(<ModifierGroupManagementView />);

    await waitFor(() => {
      expect(modifierGroupService.getList).toHaveBeenCalled();
    });

    expect(screen.getByText('Modifier Grupları & Seçenekleri')).toBeInTheDocument();
    expect(screen.getByText('Burger Sosları')).toBeInTheDocument();
    expect(screen.getByText('MOD-SAUCE')).toBeInTheDocument();
    expect(screen.getByText('Ekstra Malzemeler')).toBeInTheDocument();
    expect(screen.getByText('MOD-EXTRA')).toBeInTheDocument();

    // Check stats
    expect(screen.getByText('Toplam Modifier Grubu')).toBeInTheDocument();
  });

  it('filters modifier groups by search text', async () => {
    render(<ModifierGroupManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Sosları')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Grup adı, kodu veya seçenek ara.../i);
    fireEvent.change(searchInput, { target: { value: 'MOD-EXTRA' } });

    expect(screen.queryByText('Burger Sosları')).not.toBeInTheDocument();
    expect(screen.getByText('Ekstra Malzemeler')).toBeInTheDocument();
  });

  it('toggles active/passive status of modifier group', async () => {
    vi.mocked(modifierGroupService.deactivate).mockResolvedValue({
      ...mockGroups[0],
      isActive: false,
    } as any);

    render(<ModifierGroupManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Sosları')).toBeInTheDocument();
    });

    const powerBtns = screen.getAllByTitle(/Pasifleştir|Aktifleştir/i);
    fireEvent.click(powerBtns[0]);

    await waitFor(() => {
      expect(modifierGroupService.deactivate).toHaveBeenCalledWith('mod-1');
    });
  });

  it('opens delete confirm dialog and deletes modifier group on confirm', async () => {
    vi.mocked(modifierGroupService.delete).mockResolvedValue(undefined as any);

    render(<ModifierGroupManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Sosları')).toBeInTheDocument();
    });

    const deleteBtns = screen.getAllByTitle('Sil');
    fireEvent.click(deleteBtns[0]);

    expect(screen.getByText('Modifier Grubunu Sil')).toBeInTheDocument();
    expect(screen.getByText(/"Burger Sosları" modifier grubunu silmek istediğinize emin misiniz\?/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'Evet, Sil' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(modifierGroupService.delete).toHaveBeenCalledWith('mod-1');
    });
  });
});
