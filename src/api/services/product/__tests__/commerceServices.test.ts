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

  it('ürün modifier atamalarını full-replace ile kaydeder', async () => {
    const groupIds = [
      '69cb9a03-76f7-4ae2-a76e-c76df59b20aa',
      'b52988dd-14b2-41af-b973-c74932e0b39e',
    ];
    const assignments = groupIds.map((modifierGroupId, displayOrder) => ({
      modifierGroupId,
      displayOrder,
    }));
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: undefined });

    await modifierGroupService.setProductAssignments('product-1', assignments);

    expect(apiClient.put).toHaveBeenCalledWith('/products/product-1/modifier-groups', groupIds);
  });

  it('backend modifier grup kimliklerini ürün formu modeline dönüştürür', async () => {
    const groupIds = [
      '69cb9a03-76f7-4ae2-a76e-c76df59b20aa',
      'b52988dd-14b2-41af-b973-c74932e0b39e',
    ];
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: groupIds });

    await expect(modifierGroupService.getProductAssignments('product-1')).resolves.toEqual([
      { modifierGroupId: groupIds[0], displayOrder: 1 },
      { modifierGroupId: groupIds[1], displayOrder: 2 },
    ]);
  });

  it('varyant CRUD, durum ve maliyet geçmişi için variant kimliğini kullanır', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'variant-1' } });
    vi.mocked(apiClient.put).mockResolvedValue({ data: { id: 'variant-1' } });
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] });
    vi.mocked(apiClient.delete).mockResolvedValue({ data: undefined });

    await productVariantService.create('product-1', { code: 'PRD-01', price: 10 });
    await productVariantService.update('variant-1', { name: 'Küçük', price: 10, unit: 'adet', displayOrder: 0, stockMode: 0 });
    await productVariantService.activate('variant-1');
    await productVariantService.deactivate('variant-1');
    await productVariantService.getCostHistory('variant-1');
    await productVariantService.delete('variant-1');

    expect(apiClient.post).toHaveBeenCalledWith('/products/product-1/variants', { code: 'PRD-01', price: 10 });
    expect(apiClient.put).toHaveBeenCalledWith('/products/variants/variant-1', expect.any(Object));
    expect(apiClient.post).toHaveBeenCalledWith('/products/variants/variant-1/activate');
    expect(apiClient.post).toHaveBeenCalledWith('/products/variants/variant-1/deactivate');
    expect(apiClient.get).toHaveBeenCalledWith('/products/variants/variant-1/cost-history', { params: { fromDate: undefined, toDate: undefined } });
    expect(apiClient.delete).toHaveBeenCalledWith('/products/variants/variant-1');
  });

  it('şube/kanal fiyatını varyant kimliğiyle upsert eder ve fiyat kimliğiyle siler', async () => {
    const input = { organizationUnitId: 'ou-1', salesChannel: null, price: 99.5 };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'price-1', ...input } });
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: undefined });

    await productVariantPriceService.set('variant-1', input);
    await productVariantPriceService.delete('price-1');

    expect(apiClient.post).toHaveBeenCalledWith('/products/variants/variant-1/prices', input);
    expect(apiClient.delete).toHaveBeenCalledWith('/products/variants/prices/price-1');
  });

  it('varyant şube listesini replace-all sözleşmesiyle yükler ve kaydeder', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: ['ou-1'] });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: undefined });

    await expect(productVariantService.getOrganizationUnitIds('variant-1')).resolves.toEqual(['ou-1']);
    await productVariantService.setOrganizationUnits('variant-1', ['ou-1', 'ou-2']);

    expect(apiClient.get).toHaveBeenCalledWith('/products/variants/variant-1/branches');
    expect(apiClient.put).toHaveBeenCalledWith('/products/variants/variant-1/branches', ['ou-1', 'ou-2']);
  });
});
