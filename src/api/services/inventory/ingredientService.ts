/**
 * Hammadde (Ingredient) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/ingredients
 */

import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';
import type { UnitCode } from '../../../constants/units';

export type { UnitCode };

export interface IngredientDto {
  id: string;
  name: string;
  code?: string;
  description?: string;
  baseUnitCode: UnitCode | string;
  unitCost: number;
  currency: string;
  currentStock: number;
  reorderPoint: number;
  targetStockLevel?: number;
  isBelowReorderPoint?: boolean;
  totalValue?: number;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  leadTimeDays?: number;
  wastePercentage?: number;
  isActive: boolean;
  ingredientDefinitionId?: string;
  unitConversions?: IngredientUnitConversionDto[];
  allergenNames?: string[];
  caloriesPerBaseUnit?: number;
  proteinPerBaseUnit?: number;
  carbsPerBaseUnit?: number;
  fatPerBaseUnit?: number;
  allergens?: string[];
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  organizationUnitIds?: string[];
  organizationUnitNames?: string[];
}

export interface LowStockIngredientDto {
  id: string;
  ingredientId?: string;
  name: string;
  code?: string;
  baseUnitCode: string;
  currentStock: number;
  reorderPoint: number;
  targetStockLevel?: number;
  suggestedOrderQuantity: number;
  unitCost?: number;
  currency?: string;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  leadTimeDays?: number;
  riskLevel?: 'critical' | 'high' | 'medium' | 'low' | string;
  stockDeficit?: number;
  deficitCost?: number;
}

export interface ExpiringBatchDto {
  id: string;
  batchNumber: string;
  ingredientId: string;
  ingredientName: string;
  ingredientCode?: string;
  baseUnitCode: string;
  expirationDate: string;
  daysRemaining: number;
  quantity: number;
  unitCost?: number;
  totalCost?: number;
  status?: 'expired' | 'critical' | 'warning' | 'normal' | string;
  suggestedAction?: string;
  supplierName?: string;
  receivedDate?: string;
}

export interface IngredientLookupDto {
  id: string;
  ingredientDefinitionId: string;
  name: string;
  code?: string;
  baseUnitCode: UnitCode | string;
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
  baseUnitCode: UnitCode | string;
  unitCost: number;
  currency?: string;
  reorderPoint?: number;
  targetStockLevel?: number;
  preferredSupplierId?: string;
  leadTimeDays?: number;
  wastePercentage?: number;
  allergenNames?: string[];
  caloriesPerBaseUnit?: number;
  proteinPerBaseUnit?: number;
  carbsPerBaseUnit?: number;
  fatPerBaseUnit?: number;
  allergens?: string[];
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  organizationUnitIds?: string[];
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
  allergenNames?: string[];
  caloriesPerBaseUnit?: number;
  proteinPerBaseUnit?: number;
  carbsPerBaseUnit?: number;
  fatPerBaseUnit?: number;
  allergens?: string[];
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  organizationUnitIds?: string[];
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
  unitCode?: string;
  fromUnitCode?: string;
  toUnitCode?: string;
  conversionFactor?: number | null;
  isForPurchase?: boolean;
  isForRecipe?: boolean;
}


export interface GetIngredientListInput {
  filter?: string;
  isActive?: boolean;
  isBelowReorderPoint?: boolean;
  supplierId?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface GetLowStockInput {
  filter?: string;
  supplierId?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface GetExpiringBatchesInput {
  withinDays?: number;
  filter?: string;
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
        preferredSupplierId: input?.supplierId,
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

  async getLowStock(input?: GetLowStockInput): Promise<PagedResultDto<LowStockIngredientDto>> {
    const { data } = await apiClient.get<any>(`${ENDPOINT}/low-stock`, {
      params: {
        filter: input?.filter,
        preferredSupplierId: input?.supplierId,
        sorting: input?.sorting,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    if (Array.isArray(data)) {
      return { totalCount: data.length, items: data };
    }
    return data || { totalCount: 0, items: [] };
  },

  async getExpiringBatches(input?: GetExpiringBatchesInput): Promise<PagedResultDto<ExpiringBatchDto>> {
    const { data } = await apiClient.get<any>(`${ENDPOINT}/expiring-batches`, {
      params: {
        withinDays: input?.withinDays ?? 30,
        filter: input?.filter,
        sorting: input?.sorting,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    if (Array.isArray(data)) {
      return { totalCount: data.length, items: data };
    }
    return data || { totalCount: 0, items: [] };
  },

  async get(id: string): Promise<IngredientDto> {
    const { data } = await apiClient.get<IngredientDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateIngredientDto): Promise<IngredientDto> {
    const payload: CreateIngredientDto = {
      ...input,
      allergenNames: input.allergenNames ?? input.allergens,
      caloriesPerBaseUnit: input.caloriesPerBaseUnit ?? input.calories,
      proteinPerBaseUnit: input.proteinPerBaseUnit ?? input.protein,
      fatPerBaseUnit: input.fatPerBaseUnit ?? input.fat,
      carbsPerBaseUnit: input.carbsPerBaseUnit ?? input.carbohydrates,
    };
    const { data } = await apiClient.post<IngredientDto>(ENDPOINT, payload);
    return data;
  },

  async addIngredient(input: CreateIngredientDto): Promise<IngredientDto> {
    return this.create(input);
  },

  async update(id: string, input: UpdateIngredientDto): Promise<IngredientDto> {
    const payload: UpdateIngredientDto = {
      ...input,
      allergenNames: input.allergenNames ?? input.allergens,
      caloriesPerBaseUnit: input.caloriesPerBaseUnit ?? input.calories,
      proteinPerBaseUnit: input.proteinPerBaseUnit ?? input.protein,
      fatPerBaseUnit: input.fatPerBaseUnit ?? input.fat,
      carbsPerBaseUnit: input.carbsPerBaseUnit ?? input.carbohydrates,
    };
    const { data } = await apiClient.put<IngredientDto>(`${ENDPOINT}/${id}`, payload);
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

  async activate(id: string): Promise<IngredientDto> {
    const { data } = await apiClient.post<IngredientDto>(`${ENDPOINT}/${id}/activate`);
    return data;
  },

  async deactivate(id: string): Promise<IngredientDto> {
    const { data } = await apiClient.post<IngredientDto>(`${ENDPOINT}/${id}/deactivate`);
    return data;
  },

  async getUnitConversions(ingredientId: string): Promise<IngredientUnitConversionDto[]> {
    const { data } = await apiClient.get<IngredientUnitConversionDto[]>(`${ENDPOINT}/${ingredientId}/unit-conversions`);
    return data;
  },

  async addUnitConversion(ingredientId: string, input: CreateIngredientUnitConversionDto): Promise<IngredientDto> {
    const payload = {
      unitCode: input.unitCode || input.fromUnitCode,
      conversionFactor: input.conversionFactor,
      isForPurchase: input.isForPurchase ?? true,
      isForRecipe: input.isForRecipe ?? true,
    };
    const { data } = await apiClient.post<IngredientDto>(`${ENDPOINT}/${ingredientId}/unit-conversions`, payload);
    return data;
  },

  async deleteUnitConversion(ingredientId: string, unitCode: string): Promise<IngredientDto> {
    const { data } = await apiClient.delete<IngredientDto>(`${ENDPOINT}/${ingredientId}/unit-conversions/${unitCode}`);
    return data;
  },


  async activateUnitConversion(ingredientId: string, conversionId: string): Promise<IngredientUnitConversionDto> {
    const { data } = await apiClient.post<IngredientUnitConversionDto>(`${ENDPOINT}/${ingredientId}/unit-conversions/${conversionId}/activate`);
    return data;
  },

  async deactivateUnitConversion(ingredientId: string, conversionId: string): Promise<IngredientUnitConversionDto> {
    const { data } = await apiClient.post<IngredientUnitConversionDto>(`${ENDPOINT}/${ingredientId}/unit-conversions/${conversionId}/deactivate`);
    return data;
  },

  async getLookup(): Promise<IngredientLookupDto[]> {
    const { data } = await apiClient.get<IngredientLookupDto[]>(`${ENDPOINT}/lookup`);
    return data;
  },

  async getIngredientDefinitions(): Promise<IngredientDto[]> {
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
