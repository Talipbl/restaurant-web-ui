import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface SupplierIngredientDto {
  id: string;
  supplierId: string;
  supplierTitle?: string;
  ingredientDefinitionId: string;
  ingredientName?: string;
  ingredientCode?: string;
  baseUnitCode?: string;
  unitPrice: number;
  taxRate: number;
  currency: string;
  purchaseUnitCode: string;
  validFrom: string;
  validTo?: string | null;
  minimumOrderQuantity?: number | null;
  leadTimeDays?: number | null;
  isActive: boolean;
  isPreferred?: boolean;
  supplierProductCode?: string | null;
}

export interface SupplierPriceComparisonDto {
  supplierIngredientId: string;
  supplierId: string;
  supplierTitle: string;
  unitPrice: number;
  taxRate: number;
  currency: string;
  purchaseUnitCode: string;
  baseUnitCode: string;
  normalizedPricePerBaseUnit: number;
  minimumOrderQuantity?: number | null;
  leadTimeDays?: number | null;
  validFrom: string;
  validTo?: string | null;
  isPreferred?: boolean;
  recommendationReason?: string | null;
}

export type IngredientSupplierPriceComparisonDto = SupplierPriceComparisonDto;

export interface SupplierIngredientInput {
  unitPrice: number;
  taxRate: number;
  currency: string;
  purchaseUnitCode: string;
  validFrom: string;
  validTo?: string | null;
  minimumOrderQuantity?: number | null;
  leadTimeDays?: number | null;
  supplierProductCode?: string | null;
}

export interface CreateSupplierIngredientDto extends SupplierIngredientInput {
  supplierId: string;
  ingredientDefinitionId: string;
  isActive?: boolean;
}

export interface UpdateSupplierIngredientDto extends SupplierIngredientInput {
  isActive: boolean;
}

export interface GetSupplierIngredientListInput {
  supplierId?: string;
  ingredientDefinitionId?: string;
  isActive?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/supplier-ingredients';

export const supplierIngredientService = {
  async getList(input: GetSupplierIngredientListInput = {}): Promise<PagedResultDto<SupplierIngredientDto>> {
    const { data } = await apiClient.get<PagedResultDto<SupplierIngredientDto>>(ENDPOINT, {
      params: {
        ...input,
        maxResultCount: input.maxResultCount ?? 50,
      },
    });
    return data;
  },

  async get(id: string): Promise<SupplierIngredientDto> {
    const { data } = await apiClient.get<SupplierIngredientDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async comparison(ingredientDefinitionId: string, asOfDate?: string): Promise<SupplierPriceComparisonDto[]> {
    const { data } = await apiClient.get<SupplierPriceComparisonDto[]>(`${ENDPOINT}/comparison`, {
      params: { ingredientDefinitionId, asOfDate },
    });
    return data;
  },

  async current(
    supplierId: string,
    ingredientDefinitionId: string,
    asOfDate?: string
  ): Promise<SupplierIngredientDto | null> {
    try {
      const { data } = await apiClient.get<SupplierIngredientDto>(`${ENDPOINT}/current`, {
        params: { supplierId, ingredientDefinitionId, asOfDate },
      });
      return data;
    } catch (err: any) {
      if (err?.response?.status === 404) return null;
      throw err;
    }
  },

  async currentForIngredient(ingredientId: string): Promise<SupplierIngredientDto[]> {
    const { data } = await apiClient.get<SupplierIngredientDto[]>(
      `${ENDPOINT}/current-for-ingredient/${ingredientId}`
    );
    return data;
  },

  async create(input: CreateSupplierIngredientDto): Promise<SupplierIngredientDto> {
    const { data } = await apiClient.post<SupplierIngredientDto>(ENDPOINT, input);
    return data;
  },

  async update(id: string, input: UpdateSupplierIngredientDto): Promise<SupplierIngredientDto> {
    const { data } = await apiClient.put<SupplierIngredientDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};

export default supplierIngredientService;
