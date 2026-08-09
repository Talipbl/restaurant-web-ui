/**
 * Ön Hazırlık / Üretim Emirleri (Production Order) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/production-orders
 */

import apiClient from '../apiClient';

export interface ProductionOrderDto {
  id: string;
  orderNumber: string;
  recipeId: string;
  recipeName?: string;
  targetQuantity: number;
  yieldQuantity: number;
  unitCode: string;
  creationTime: string;
}

export interface CreateProductionOrderDto {
  recipeId: string;
  targetQuantity: number;
}

export interface GetProductionOrderListInput {
  recipeId?: string;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/production-orders';

export const productionOrderService = {
  async getList(input?: GetProductionOrderListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: ProductionOrderDto[] }>(ENDPOINT, {
      params: {
        recipeId: input?.recipeId,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        sorting: input?.sorting ?? 'creationTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  async get(id: string): Promise<ProductionOrderDto> {
    const { data } = await apiClient.get<ProductionOrderDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async getProducibleRecipes(): Promise<Array<{ recipeId: string; recipeName: string; maxProducibleQuantity: number; unitCode: string }>> {
    const { data } = await apiClient.get(`${ENDPOINT}/producible-recipes`);
    return data;
  },

  async create(input: CreateProductionOrderDto): Promise<ProductionOrderDto> {
    const { data } = await apiClient.post<ProductionOrderDto>(ENDPOINT, input);
    return data;
  },
};

export default productionOrderService;
