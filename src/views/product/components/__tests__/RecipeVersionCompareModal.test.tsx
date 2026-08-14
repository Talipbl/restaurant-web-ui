import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import RecipeVersionCompareModal from '../RecipeVersionCompareModal';
import { recipeService, type RecipeVersionCompareDto } from '../../../../api/services/product/recipeService';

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
    compareVersions: vi.fn(),
  },
}));

describe('RecipeVersionCompareModal Component', () => {
  const mockCompareResult: RecipeVersionCompareDto = {
    recipeId: 'rec-001',
    fromVersionNumber: 1,
    fromValidFrom: '2024-01-01T00:00:00Z',
    fromValidTo: '2024-06-01T00:00:00Z',
    isFromCurrent: false,
    fromCostPerPortion: 350.0,
    toVersionNumber: 2,
    toValidFrom: '2024-06-01T00:00:00Z',
    toValidTo: null,
    isToCurrent: true,
    toCostPerPortion: 395.0,
    currency: 'TL',
    costPerPortionDifference: 45.0,
    addedItems: [
      {
        ingredientDefinitionId: 'ingdef-added',
        ingredientName: 'Taze Biberiye',
        quantity: 0.02,
        unitCode: 'kg',
        quantityInBaseUnit: 0.02,
        baseUnitCode: 'kg',
        unitCost: 150,
        totalCost: 3.0,
        wastePercentage: 0,
      },
    ],
    removedItems: [
      {
        ingredientDefinitionId: 'ingdef-removed',
        ingredientName: 'Kuru Kekik',
        quantity: 0.01,
        unitCode: 'kg',
        quantityInBaseUnit: 0.01,
        baseUnitCode: 'kg',
        unitCost: 80,
        totalCost: 0.8,
        wastePercentage: 0,
      },
    ],
    changedItems: [
      {
        ingredientDefinitionId: 'ingdef-changed',
        ingredientName: 'Dana Antrikot',
        oldQuantity: 0.3,
        oldUnitCode: 'kg',
        newQuantity: 0.35,
        newUnitCode: 'kg',
        oldCost: 330.0,
        newCost: 385.0,
      },
    ],
    addedSubRecipes: [],
    removedSubRecipes: [],
    changedSubRecipes: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders side-by-side comparison summary with cost diff and read-only status', async () => {
    (recipeService.compareVersions as any).mockResolvedValue(mockCompareResult);
    const handleClose = vi.fn();

    render(
      <RecipeVersionCompareModal
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        fromVersionNumber={1}
        toVersionNumber={2}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Sürüm Karşılaştırması (Salt Okunur)')).toBeInTheDocument();
      expect(screen.getByText('Salt Okunur')).toBeInTheDocument();
    });

    // Cost diff check: +₺45.00
    expect(screen.getByText('+₺45.00')).toBeInTheDocument();

    // From and To versions
    expect(screen.getByText('Kaynak Sürüm (A)')).toBeInTheDocument();
    expect(screen.getByText('Hedef Sürüm (B)')).toBeInTheDocument();
  });

  it('differentiates added, removed, and changed items with textual badges and values', async () => {
    (recipeService.compareVersions as any).mockResolvedValue(mockCompareResult);
    const handleClose = vi.fn();

    render(
      <RecipeVersionCompareModal
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara"
        fromVersionNumber={1}
        toVersionNumber={2}
      />
    );

    await waitFor(() => {
      // Added
      expect(screen.getByText('+ Eklendi')).toBeInTheDocument();
      expect(screen.getByText('Taze Biberiye')).toBeInTheDocument();

      // Removed
      expect(screen.getByText('- Kaldırıldı')).toBeInTheDocument();
      expect(screen.getByText('Kuru Kekik')).toBeInTheDocument();

      // Changed
      expect(screen.getByText('~ Değişti')).toBeInTheDocument();
      expect(screen.getByText('Dana Antrikot')).toBeInTheDocument();
      expect(screen.getByText(/0.3 kg/)).toBeInTheDocument();
      expect(screen.getByText(/0.35 kg/)).toBeInTheDocument();
    });
  });
});
