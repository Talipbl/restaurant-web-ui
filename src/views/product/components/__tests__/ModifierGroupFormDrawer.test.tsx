import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ModifierGroupFormDrawer from '../ModifierGroupFormDrawer';
import { modifierGroupService } from '../../../../api/services/product/modifierGroupService';
import { ingredientService } from '../../../../api/services/inventory/ingredientService';
import { ModifierSelectionType } from '../../../../api/models/commerce';

const mockIngredients = [
  {
    id: 'ing-1',
    code: 'ING-MAY',
    name: 'Mayonez',
    baseUnitCode: 'gr',
    recipeUnitCodes: ['gr', 'kg', 'porsiyon'],
  },
  {
    id: 'ing-2',
    code: 'ING-CHE',
    name: 'Cheddar Peyniri',
    baseUnitCode: 'dilim',
    recipeUnitCodes: ['dilim', 'gr'],
  },
];

const mockGroup = {
  id: 'mod-1',
  name: 'Burger Sosları',
  code: 'MOD-SAUCE',
  isRequired: true,
  selectionType: ModifierSelectionType.Single,
  displayOrder: 1,
  isActive: true,
  options: [
    {
      id: 'opt-1',
      name: 'Mayonez',
      displayOrder: 1,
      extraCharge: 0,
      ingredientDeltas: [
        {
          ingredientDefinitionId: 'ing-1',
          ingredientDefinitionName: 'Mayonez',
          deltaQuantity: 30,
          unitCode: 'gr',
        },
      ],
    },
    {
      id: 'opt-2',
      name: 'Sossuz',
      displayOrder: 2,
      extraCharge: 0,
      ingredientDeltas: [
        {
          ingredientDefinitionId: 'ing-1',
          ingredientDefinitionName: 'Mayonez',
          deltaQuantity: -30,
          unitCode: 'gr',
        },
      ],
    },
  ],
};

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
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn(),
  },
}));

describe('ModifierGroupFormDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.getIngredientDefinitionsLookup).mockResolvedValue(mockIngredients as any);
  });

  it('renders create mode with empty fields and default option row', async () => {
    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    expect(screen.getByText('Yeni Modifier Grubu Oluştur')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Burger Sosları/i)).toHaveValue('');
    expect(screen.getByPlaceholderText(/MOD-SAUCE/i)).toHaveValue('');
    expect(screen.getByText('Zorunlu Seçim Grubu')).toBeInTheDocument();
  });

  it('renders edit mode with existing group, options, and ingredient deltas', async () => {
    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={mockGroup as any}
        mode="edit"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(ingredientService.getIngredientDefinitionsLookup).toHaveBeenCalled();
    });

    expect(screen.getByDisplayValue('Burger Sosları')).toBeInTheDocument();
    expect(screen.getByDisplayValue('MOD-SAUCE')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Mayonez')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Sossuz')).toBeInTheDocument();

    // Check positive & negative badges
    expect(screen.getByText('Ekle')).toBeInTheDocument();
    expect(screen.getByText('Azalt')).toBeInTheDocument();
  });

  it('allows adding new options, removing options, and reordering', async () => {
    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    // Initial option exists
    const addOptionBtn = screen.getByRole('button', { name: /Seçenek Ekle/i });
    fireEvent.click(addOptionBtn);

    const optionInputs = screen.getAllByPlaceholderText(/Seçenek Adı/i);
    expect(optionInputs.length).toBe(2);

    fireEvent.change(optionInputs[0], { target: { value: 'İlk Opsiyon' } });
    fireEvent.change(optionInputs[1], { target: { value: 'İkinci Opsiyon' } });

    // Test reorder down
    const downBtns = screen.getAllByTitle('Aşağı Taşı');
    fireEvent.click(downBtns[0]);

    const updatedInputs = screen.getAllByPlaceholderText(/Seçenek Adı/i);
    expect(updatedInputs[0]).toHaveValue('İkinci Opsiyon');
    expect(updatedInputs[1]).toHaveValue('İlk Opsiyon');
  });

  it('validates required fields before submission', async () => {
    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const saveBtn = screen.getByRole('button', { name: /Grubu Oluştur/i });
    fireEvent.click(saveBtn);

    expect(await screen.findByText('Modifier grup adı zorunludur.')).toBeInTheDocument();
    expect(modifierGroupService.create).not.toHaveBeenCalled();
  });

  it('submits create payload successfully', async () => {
    vi.mocked(modifierGroupService.create).mockResolvedValue({
      id: 'mod-created',
      name: 'Soslar',
      code: 'MOD-SOS',
      isRequired: false,
      selectionType: ModifierSelectionType.Single,
      displayOrder: 1,
      isActive: true,
      options: [],
    } as any);

    const onSuccess = vi.fn();

    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Burger Sosları/i);
    const codeInput = screen.getByPlaceholderText(/MOD-SAUCE/i);
    const optionInput = screen.getByPlaceholderText(/Seçenek Adı/i);

    fireEvent.change(nameInput, { target: { value: 'Soslar' } });
    fireEvent.change(codeInput, { target: { value: 'MOD-SOS' } });
    fireEvent.change(optionInput, { target: { value: 'Ketçap' } });

    const saveBtn = screen.getByRole('button', { name: /Grubu Oluştur/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(modifierGroupService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Soslar',
          code: 'MOD-SOS',
          options: [expect.objectContaining({ name: 'Ketçap', displayOrder: 1 })],
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('preserves form values when API throws an error', async () => {
    vi.mocked(modifierGroupService.create).mockRejectedValue({
      response: {
        data: {
          error: {
            message: 'Bu modifier kodu zaten kullanılmaktadır.',
          },
        },
      },
    });

    const onError = vi.fn();

    render(
      <ModifierGroupFormDrawer
        isOpen={true}
        group={null}
        mode="create"
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={onError}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Burger Sosları/i);
    const codeInput = screen.getByPlaceholderText(/MOD-SAUCE/i);
    const optionInput = screen.getByPlaceholderText(/Seçenek Adı/i);

    fireEvent.change(nameInput, { target: { value: 'Özel Grup' } });
    fireEvent.change(codeInput, { target: { value: 'MOD-DUP' } });
    fireEvent.change(optionInput, { target: { value: 'Opsiyon 1' } });

    const saveBtn = screen.getByRole('button', { name: /Grubu Oluştur/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Bu modifier kodu zaten kullanılmaktadır.');
      expect(screen.getByText('Bu modifier kodu zaten kullanılmaktadır.')).toBeInTheDocument();
    });

    // Inputs MUST still preserve what user typed!
    expect(nameInput).toHaveValue('Özel Grup');
    expect(codeInput).toHaveValue('MOD-DUP');
    expect(optionInput).toHaveValue('Opsiyon 1');
  });
});
