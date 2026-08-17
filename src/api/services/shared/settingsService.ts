import apiClient from '../../apiClient';

export interface ProductSettingsDto {
  /** Backend sözleşmesindeki asgari kâr marjı yüzdesi. */
  minimumProfitMarginPercentage: number;
  defaultCurrency: string;
  /** Ürün ve kategori override'ları boş olduğunda kullanılan KDV. */
  defaultTaxRatePercentage: number;
}

export interface InventorySettingsDto {
  autoCreatePurchaseOrdersOnLowStock: boolean;
  defaultLeadTimeDays: number;
  lowStockAlertEmailEnabled: boolean;
  allowNegativeStock: boolean;
}

export const settingsService = {
  async getProductSettings(): Promise<ProductSettingsDto> {
    const { data } = await apiClient.get<ProductSettingsDto>('/products/settings');
    return data;
  },

  async updateProductSettings(input: ProductSettingsDto): Promise<ProductSettingsDto> {
    const { data } = await apiClient.put<ProductSettingsDto>('/products/settings', input);
    return data;
  },

  async getInventorySettings(): Promise<InventorySettingsDto> {
    const { data } = await apiClient.get<InventorySettingsDto>('/inventory/settings');
    return data;
  },

  async updateInventorySettings(input: InventorySettingsDto): Promise<InventorySettingsDto> {
    const { data } = await apiClient.put<InventorySettingsDto>('/inventory/settings', input);
    return data;
  },
};

export default settingsService;
