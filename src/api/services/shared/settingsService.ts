import apiClient from '../../apiClient';

export interface ProductSettingsDto {
  /** Backend sözleşmesindeki asgari kâr marjı yüzdesi. */
  minimumProfitMarginPercentage: number;
  defaultCurrency: string;
  /** Ürün ve kategori override'ları boş olduğunda kullanılan KDV. */
  defaultTaxRatePercentage: number;
}

export interface InventorySettingsDto {
  allowNegativeStock: boolean;
  defaultWasteRate: number;
  rejectSaleWithoutRecipe: boolean;
  priceDeviationWarningThreshold: number;
  consumptionLookbackDays: number;
  safetyStockDays: number;
  defaultLeadTimeDays: number;
  expirationWarningDays: number;
}

export const settingsService = {
  async getProductSettings(): Promise<ProductSettingsDto> {
    const { data } = await apiClient.get<ProductSettingsDto>('/products/settings');
    return data;
  },

  async updateProductSettings(input: ProductSettingsDto): Promise<void> {
    await apiClient.put('/products/settings', input);
  },

  async getInventorySettings(): Promise<InventorySettingsDto> {
    const { data } = await apiClient.get<InventorySettingsDto>('/inventory/settings');
    return data;
  },

  async updateInventorySettings(input: InventorySettingsDto): Promise<void> {
    await apiClient.put('/inventory/settings', input);
  },
};

export default settingsService;
