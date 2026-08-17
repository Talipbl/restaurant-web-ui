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
      minimumMarginPercentage: 30,
      defaultTaxRatePercentage: 10,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: settings });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: settings });

    await expect(settingsService.getProductSettings()).resolves.toEqual(settings);
    await expect(settingsService.updateProductSettings(settings)).resolves.toEqual(settings);

    expect(apiClient.get).toHaveBeenCalledWith('/products/settings');
    expect(apiClient.put).toHaveBeenCalledWith('/products/settings', settings);
  });
});
