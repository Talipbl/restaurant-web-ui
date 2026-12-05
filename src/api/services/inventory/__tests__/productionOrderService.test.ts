import { describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { productionOrderService } from '../productionOrderService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('productionOrderService', () => {
  it('normalizes the API preview line list into the drawer preview model', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: [
        {
          ingredientDefinitionId: 'ingredient-1',
          ingredientName: 'Un',
          unitCode: 'kg',
          netQuantity: 2,
          wasteRate: 5,
          grossQuantity: 2.1,
          currentStock: 1,
          isStockSufficient: false,
          estimatedUnitCost: 20,
          estimatedTotalCost: 42,
        },
      ],
    } as any);

    const preview = await productionOrderService.preview({ recipeId: 'recipe-1', targetQuantity: 4 });

    expect(apiClient.post).toHaveBeenCalledWith('/inventory/production-orders/preview', {
      recipeId: 'recipe-1',
      targetQuantity: 4,
    });
    expect(preview.recipeId).toBe('recipe-1');
    expect(preview.isAllSufficient).toBe(false);
    expect(preview.totalEstimatedCost).toBe(42);
    expect(preview.unitEstimatedCost).toBe(10.5);
    expect(preview.requirements[0]).toMatchObject({
      ingredientName: 'Un',
      wastePercentage: 5,
      isSufficient: false,
      missingQuantity: 1.1,
      unitCost: 20,
      totalCost: 42,
    });
  });
});
