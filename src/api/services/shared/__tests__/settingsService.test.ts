import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { settingsService, type ProductSettingsDto } from '../settingsService';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), put: vi.fn() },
}));

describe('settingsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the backend product-settings contract', async () => {
    const settings: ProductSettingsDto = {
      defaultCurrency: 'TRY',
      minimumProfitMarginPercentage: 30,
      defaultTaxRatePercentage: 10,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: settings });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: undefined });

    await expect(settingsService.getProductSettings()).resolves.toEqual(settings);
    await expect(settingsService.updateProductSettings(settings)).resolves.toBeUndefined();

    expect(apiClient.get).toHaveBeenCalledWith('/products/settings');
    expect(apiClient.put).toHaveBeenCalledWith('/products/settings', settings);
  });
});
