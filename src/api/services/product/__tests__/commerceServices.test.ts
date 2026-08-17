import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { productVariantService } from '../productVariantService';
import { productVariantPriceService } from '../productVariantPriceService';
import { modifierGroupService } from '../modifierGroupService';
import { menuService } from '../menuService';
import { campaignService } from '../campaignService';
import { productAllergenService } from '../../inventory/productAllergenService';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

describe('backend dönüşümü commerce services', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['variants', () => productVariantService.getList('product-1'), '/products/product-1/variants'],
    ['prices', () => productVariantPriceService.getList('variant-1'), '/products/variants/variant-1/prices'],
    ['modifiers', () => modifierGroupService.getList(), '/modifier-groups'],
    ['menus', () => menuService.getList(), '/menus'],
    ['campaigns', () => campaignService.getList(), '/campaigns'],
    ['allergens', () => productAllergenService.get('variant-1'), '/inventory/allergens/products/variant-1'],
  ])('%s servisi doğrulanmış backend yolunu kullanır', async (_name, execute, endpoint) => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] });
    await execute();
    expect(apiClient.get).toHaveBeenCalledWith(endpoint);
  });

  it('modifier seçenek şube ayarını PUT ile gönderir', async () => {
    const input = { organizationUnitId: 'ou-1', isAvailableForSale: true, extraCharge: 15 };
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { id: 'setting-1', ...input } });

    await modifierGroupService.setOptionBranchSetting('option-1', input);

    expect(apiClient.put).toHaveBeenCalledWith('/modifier-groups/options/option-1/branch-settings', input);
  });
});
