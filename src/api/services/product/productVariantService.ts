import apiClient from '../../apiClient';
import { ProductStockMode, SalesChannel } from '../../models/commerce';
import type { ProductVariantPriceDto, CreateOrUpdateProductVariantPriceDto } from './productVariantPriceService';

export { SalesChannel };
export type { ProductVariantPriceDto, CreateOrUpdateProductVariantPriceDto };

export interface ProductVariantDto {
  id: string;
  productId: string;
  name?: string | null;
  code: string;
  price: number;
  currency: string;
  unit: string;
  stockMode: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockIngredientDefinitionName?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  departmentId?: string | null;
  departmentName?: string | null;
  isActive: boolean;
  isDefault: boolean;
  displayOrder: number;
}

export interface CreateProductVariantDto {
  name?: string | null;
  code: string;
  price: number;
  unit?: string;
  currency?: string | null;
  displayOrder?: number;
  stockMode?: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  departmentId?: string | null;
}

export interface UpdateProductVariantDto {
  name?: string | null;
  price: number;
  unit: string;
  displayOrder: number;
  stockMode: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  departmentId?: string | null;
}

export interface ProductCostSnapshotDto {
  id?: string;
  cost?: number;
  currency?: string;
  changedAt?: string;
  sourceRecipeVersionNumber?: number;
  recipeVersionId?: string;
  recipeVersionName?: string;
  sourceRecipeVersion?: string;
  organizationUnitId?: string;
  organizationUnitName?: string;
  [key: string]: unknown;
}

export interface ProductComponentDto {
  id: string;
  componentProductVariantId: string;
  componentProductVariantName: string;
  quantity: number;
  componentCost?: number | null;
  costCurrency?: string | null;
}

export interface SetProductComponentDto {
  componentProductVariantId: string;
  quantity: number;
}

const PRODUCTS_ENDPOINT = '/products';

export const productVariantService = {
  async getList(productId: string): Promise<ProductVariantDto[]> {
    const { data } = await apiClient.get<ProductVariantDto[]>(`${PRODUCTS_ENDPOINT}/${productId}/variants`);
    return data;
  },
  async create(productId: string, input: CreateProductVariantDto): Promise<ProductVariantDto> {
    const { data } = await apiClient.post<ProductVariantDto>(`${PRODUCTS_ENDPOINT}/${productId}/variants`, input);
    return data;
  },
  async update(id: string, input: UpdateProductVariantDto): Promise<ProductVariantDto> {
    const { data } = await apiClient.put<ProductVariantDto>(`${PRODUCTS_ENDPOINT}/variants/${id}`, input);
    return data;
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${PRODUCTS_ENDPOINT}/variants/${id}`);
  },
  async activate(id: string): Promise<ProductVariantDto> {
    const { data } = await apiClient.post<ProductVariantDto>(`${PRODUCTS_ENDPOINT}/variants/${id}/activate`);
    return data;
  },
  async deactivate(id: string): Promise<ProductVariantDto> {
    const { data } = await apiClient.post<ProductVariantDto>(`${PRODUCTS_ENDPOINT}/variants/${id}/deactivate`);
    return data;
  },
  async getOrganizationUnitIds(id: string): Promise<string[]> {
    const { data } = await apiClient.get<string[]>(`${PRODUCTS_ENDPOINT}/variants/${id}/branches`);
    return data;
  },
  async setOrganizationUnits(id: string, organizationUnitIds: string[]): Promise<void> {
    await apiClient.put(`${PRODUCTS_ENDPOINT}/variants/${id}/branches`, organizationUnitIds);
  },
  async getCostHistory(id: string, fromDate?: string, toDate?: string): Promise<ProductCostSnapshotDto[]> {
    const { data } = await apiClient.get<ProductCostSnapshotDto[]>(`${PRODUCTS_ENDPOINT}/variants/${id}/cost-history`, {
      params: { fromDate, toDate },
    });
    return data;
  },
  async getComponents(id: string, organizationUnitId?: string): Promise<ProductComponentDto[]> {
    const { data } = await apiClient.get<ProductComponentDto[]>(`${PRODUCTS_ENDPOINT}/variants/${id}/components`, {
      params: { organizationUnitId },
    });
    return data;
  },
  async setComponents(id: string, components: SetProductComponentDto[]): Promise<ProductComponentDto[]> {
    const { data } = await apiClient.put<ProductComponentDto[]>(`${PRODUCTS_ENDPOINT}/variants/${id}/components`, components);
    return data;
  },
  async getPrices(id: string): Promise<ProductVariantPriceDto[]> {
    const { data } = await apiClient.get<ProductVariantPriceDto[]>(`${PRODUCTS_ENDPOINT}/variants/${id}/prices`);
    return data;
  },
  async setPrice(
    id: string,
    input: { organizationUnitId: string; salesChannel?: SalesChannel | null; price: number }
  ): Promise<ProductVariantPriceDto> {
    const { data } = await apiClient.post<ProductVariantPriceDto>(`${PRODUCTS_ENDPOINT}/variants/${id}/prices`, input);
    return data;
  },
  async deletePrice(priceId: string): Promise<void> {
    await apiClient.delete(`${PRODUCTS_ENDPOINT}/variants/prices/${priceId}`);
  },
};

export default productVariantService;
