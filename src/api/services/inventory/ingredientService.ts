/**
 * Hammadde (Ingredient) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/ingredients
 */

import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export type UnitCode = 'kg' | 'g' | 'lt' | 'ml' | 'pcs' | 'portion' | 'package' | 'can' | 'bottle' | string;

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
  ingredientDefinitionId?: string;
  unitConversions?: IngredientUnitConversionDto[];
}

export interface IngredientLookupDto {
  id: string;
  ingredientDefinitionId: string;
  name: string;
  code?: string;
  baseUnitCode: UnitCode;
  unitCost: number;
}

export interface IngredientDefinitionLookupDto {
  id: string;
  name: string;
  code: string;
  baseUnitCode: string;
  purchaseUnitCodes?: string[];
  recipeUnitCodes?: string[];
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

export interface IngredientUnitConversionDto {
  id?: string;
  unitCode: string;
  unitName?: string;
  unitType?: number;
  conversionFactor: number;
  fromUnitCode?: string;
  toUnitCode?: string;
  isForPurchase?: boolean;
  isForRecipe?: boolean;
  isActive?: boolean;
}

export interface CreateIngredientUnitConversionDto {
  fromUnitCode: UnitCode;
  toUnitCode: UnitCode;
  conversionFactor: number;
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

  async getIngredients(input?: GetIngredientListInput): Promise<PagedResultDto<IngredientDto>> {
    return this.getList(input);
  },

  async get(id: string): Promise<IngredientDto> {
    const { data } = await apiClient.get<IngredientDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateIngredientDto): Promise<IngredientDto> {
    const { data } = await apiClient.post<IngredientDto>(ENDPOINT, input);
    return data;
  },

  async addIngredient(input: CreateIngredientDto): Promise<IngredientDto> {
    return this.create(input);
  },

  async update(id: string, input: UpdateIngredientDto): Promise<IngredientDto> {
    const { data } = await apiClient.put<IngredientDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async updateIngredient(id: string, input: UpdateIngredientDto): Promise<IngredientDto> {
    return this.update(id, input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteIngredient(id: string): Promise<void> {
    return this.delete(id);
  },

  async getUnitConversions(ingredientId: string): Promise<IngredientUnitConversionDto[]> {
    const { data } = await apiClient.get<IngredientUnitConversionDto[]>(`${ENDPOINT}/${ingredientId}/unit-conversions`);
    return data;
  },

  async addUnitConversion(ingredientId: string, input: CreateIngredientUnitConversionDto): Promise<IngredientUnitConversionDto> {
    const { data } = await apiClient.post<IngredientUnitConversionDto>(`${ENDPOINT}/${ingredientId}/unit-conversions`, input);
    return data;
  },

  async deleteUnitConversion(ingredientId: string, conversionId: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${ingredientId}/unit-conversions/${conversionId}`);
  },

  async activateUnitConversion(ingredientId: string, conversionId: string): Promise<IngredientUnitConversionDto> {
    const { data } = await apiClient.post<IngredientUnitConversionDto>(`${ENDPOINT}/${ingredientId}/unit-conversions/${conversionId}/activate`);
    return data;
  },

  async deactivateUnitConversion(ingredientId: string, conversionId: string): Promise<IngredientUnitConversionDto> {
    const { data } = await apiClient.post<IngredientUnitConversionDto>(`${ENDPOINT}/${ingredientId}/unit-conversions/${conversionId}/deactivate`);
    return data;
  },

  async getIngredientDefinitions() : Promise<IngredientDto[]> {
    const { data } = await apiClient.get<IngredientDto[]>(`${ENDPOINT}/lookup`);
    return data;
  },

  async getIngredientDefinitionsLookup(): Promise<IngredientDefinitionLookupDto[]> {
    const { data } = await apiClient.get<IngredientDefinitionLookupDto[]>('/inventory/ingredients/definitions/lookup');
    if (Array.isArray(data)) return data;
    return [];
  },
};

export default ingredientService;
