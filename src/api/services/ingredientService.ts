/**
 * Hammadde (Ingredient) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/ingredients
 */

import apiClient from '../apiClient';

// ABP'deki birim kodları (Shared modülden)
export type UnitCode = 'kg' | 'g' | 'litre' | 'ml' | 'adet' | string;

export interface IngredientDto {
  id: string;
  name: string;
  code?: string;
  description?: string;
  baseUnitCode: UnitCode;
  unitCost: number;
  currency: string;
  currentStock: number;
  reorderPoint: number;
  targetStockLevel: number;
  isBelowReorderPoint?: boolean;
  totalValue?: number;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  leadTimeDays?: number;
  wastePercentage: number;
  isActive: boolean;
}

export interface CreateIngredientDto {
  name: string;
  code?: string;
  description?: string;
  baseUnitCode: UnitCode;
  unitCost: number;
  currency?: string;
  reorderPoint?: number;
  targetStockLevel?: number;
  preferredSupplierId?: string;
  leadTimeDays?: number;
  wastePercentage?: number;
}

export interface UpdateIngredientDto {
  name: string;
  description?: string;
  unitCost: number;
  currency?: string;
  reorderPoint?: number;
  targetStockLevel?: number;
  preferredSupplierId?: string;
  leadTimeDays?: number;
  wastePercentage?: number;
}

export interface PagedResultDto<T> {
  totalCount: number;
  items: T[];
}

export interface GetIngredientListInput {
  filter?: string;
  isActive?: boolean;
  isBelowReorderPoint?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/ingredients';

export const ingredientService = {
  /** Hammadde listesini getir */
  async getList(input?: GetIngredientListInput): Promise<PagedResultDto<IngredientDto>> {
    const { data } = await apiClient.get<PagedResultDto<IngredientDto>>(ENDPOINT, {
      params: {
        filter: input?.filter,
        isActive: input?.isActive,
        isBelowReorderPoint: input?.isBelowReorderPoint,
        sorting: input?.sorting ?? 'name',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  /** Tek hammadde getir */
  async get(id: string): Promise<IngredientDto> {
    const { data } = await apiClient.get<IngredientDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Yeni hammadde oluştur */
  async create(input: CreateIngredientDto): Promise<IngredientDto> {
    const { data } = await apiClient.post<IngredientDto>(ENDPOINT, input);
    return data;
  },

  /** Hammadde güncelle */
  async update(id: string, input: UpdateIngredientDto): Promise<IngredientDto> {
    const { data } = await apiClient.put<IngredientDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  /** Hammadde sil */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};
