import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import RecipeVersionDetailModal from '../RecipeVersionDetailModal';
import { recipeService, type RecipeVersionDetailDto, type RecipeVersionSummaryDto } from '../../../../api/services/product/recipeService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, ...args: any[]) => {
      if (args.length > 0) return `${key} ${args.join(' ')}`;
      return key;
    },
  }),
  useAbp: () => ({
    currentUser: { id: 'test-user', userName: 'admin', roles: ['admin'] },
  }),
}));

vi.mock('../../../../api/services/product/recipeService', () => ({
  recipeService: {
    getVersionAtDate: vi.fn(),
  },
}));

describe('RecipeVersionDetailModal Component', () => {
  const mockVersionSummary: RecipeVersionSummaryDto = {
    id: 'ver-1',
    versionNumber: 1,
    validFrom: '2024-01-01T00:00:00Z',
    validTo: '2024-06-01T00:00:00Z',
    itemCount: 1,
    subRecipeCount: 1,
    portionSize: 1,
    portionUnit: 'portion',
  };

  const mockVersionDetail: RecipeVersionDetailDto = {
    recipeId: 'rec-001',
    versionNumber: 1,
    validFrom: '2024-01-01T00:00:00Z',
    validTo: '2024-06-01T00:00:00Z',
    isCurrent: false,
    portionSize: 1,
    portionUnit: 'portion',
    items: [
      {
        id: 'item-1',
        ingredientId: 'ing-1',
        ingredientName: 'Dana Antrikot',
        unitCode: 'kg',
        quantity: 0.3,
        unitCost: 1100,
      },
    ],
    subRecipes: [
      {
        id: 'sub-1',
        subRecipeId: 'sub-rec-1',
        subRecipeName: 'Demi Glace Sos',
        quantity: 1,
        cost: 25,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders read-only version detail with materials and subrecipes', async () => {
    (recipeService.getVersionAtDate as any).mockResolvedValue(mockVersionDetail);
    const handleClose = vi.fn();

    render(
      <RecipeVersionDetailModal
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        versionSummary={mockVersionSummary}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Reçete Sürümü v1 Detayı (Salt Okunur)')).toBeInTheDocument();
      expect(screen.getByText('Dana Antrikot')).toBeInTheDocument();
      expect(screen.getByText('Demi Glace Sos')).toBeInTheDocument();
    });

    expect(recipeService.getVersionAtDate).toHaveBeenCalledWith(
      'rec-001',
      expect.stringContaining('2024-01-01')
    );
  });

  it('renders error message and retry button on failure', async () => {
    (recipeService.getVersionAtDate as any).mockRejectedValueOnce(new Error('Sürüm sunucu hatası'));
    const handleClose = vi.fn();

    render(
      <RecipeVersionDetailModal
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        versionSummary={mockVersionSummary}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Detay Yüklenemedi')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Tekrar Dene/i })).toBeInTheDocument();
    });
  });
});

