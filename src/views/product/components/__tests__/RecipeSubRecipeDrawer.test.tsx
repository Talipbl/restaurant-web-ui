import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RecipeSubRecipeDrawer from '../RecipeSubRecipeDrawer';
import { recipeService } from '../../../../api/services/product/recipeService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


vi.mock('../../../../api/services/product/recipeService', () => ({
  recipeService: { calculateCost: vi.fn() },
}));

describe('RecipeSubRecipeDrawer Component', () => {
  const mockAvailableRecipes: any = [
    {
      id: 'rec-sub-1',
      name: 'Özel Demi-Glace Sos',
      portionSize: 1,
      portionUnit: 'portion',
      costPerPortion: 35.0,
      subRecipes: [],
    },
    {
      id: 'rec-sub-2',
      name: 'Marine Mantar',
      portionSize: 1,
      portionUnit: 'portion',
      costPerPortion: 20.0,
      subRecipes: [{ subRecipeId: 'rec-main' }],
    },
  ];

  it('renders in create mode and calculates sub-recipe total cost', async () => {
    const handleSave = vi.fn();
    const handleClose = vi.fn();
    vi.mocked(recipeService.calculateCost).mockResolvedValue({ costPerPortion: 42 } as any);

    render(
      <RecipeSubRecipeDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        currentRecipeId="rec-main"
        availableRecipes={mockAvailableRecipes}
        onSave={handleSave}
      />
    );

    expect(screen.getByText('Yeni Alt Reçete Ekle')).toBeInTheDocument();

    // Select sub-recipe
    const select = screen.getByDisplayValue('-- Alt Reçete Seçiniz --');
    fireEvent.change(select, { target: { value: 'rec-sub-1' } });

    // Enter portion quantity
    const qtyInput = screen.getByPlaceholderText('Örn: 1 veya 0.5');
    fireEvent.change(qtyInput, { target: { value: '2' } });

    await waitFor(() => expect(screen.getByText('₺84.00')).toBeInTheDocument());

    // Submit
    const submitBtn = screen.getByRole('button', { name: /Alt Reçeteyi Ekle/i });
    fireEvent.click(submitBtn);

    expect(handleSave).toHaveBeenCalledWith(
      expect.objectContaining({
        subRecipeId: 'rec-sub-1',
        quantity: 2,
        costPerPortion: 42,
      })
    );
  });

  it('detects circular reference and prevents submission', () => {
    vi.mocked(recipeService.calculateCost).mockRejectedValue(new Error('not needed'));
    const handleSave = vi.fn();
    const handleClose = vi.fn();

    render(
      <RecipeSubRecipeDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        currentRecipeId="rec-main"
        availableRecipes={mockAvailableRecipes}
        onSave={handleSave}
      />
    );

    // Select rec-sub-2 which contains rec-main
    const select = screen.getByDisplayValue('-- Alt Reçete Seçiniz --');
    fireEvent.change(select, { target: { value: 'rec-sub-2' } });

    const submitBtn = screen.getByRole('button', { name: /Alt Reçeteyi Ekle/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Döngüsel reçete bağımlılığı/i)).toBeInTheDocument();
    expect(handleSave).not.toHaveBeenCalled();
  });
});
