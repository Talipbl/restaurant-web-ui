import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface SupplierIngredientDto {
  id: string;
  supplierId: string;
  supplierName?: string;
  ingredientId: string;
  ingredientName?: string;
  supplierProductCode?: string;
  unitPrice: number;
  currency: string;
  unitCode: string;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred: boolean;
}

export interface CreateSupplierIngredientDto {
  supplierId: string;
  ingredientId: string;
  supplierProductCode?: string;
  unitPrice: number;
  currency?: string;
  unitCode: string;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
}

export interface UpdateSupplierIngredientDto {
  supplierProductCode?: string;
  unitPrice: number;
  currency?: string;
  unitCode: string;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred?: boolean;
}

export interface GetSupplierIngredientListInput {
  supplierId?: string;
  ingredientId?: string;
  isPreferred?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/supplier-ingredients';

export const supplierIngredientService = {
  async getList(input?: GetSupplierIngredientListInput): Promise<PagedResultDto<SupplierIngredientDto>> {
    const { data } = await apiClient.get<PagedResultDto<SupplierIngredientDto>>(ENDPOINT, {
      params: {
        supplierId: input?.supplierId,
        ingredientId: input?.ingredientId,
        isPreferred: input?.isPreferred,
        sorting: input?.sorting ?? 'supplierName',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  async get(id: string): Promise<SupplierIngredientDto> {
    const { data } = await apiClient.get<SupplierIngredientDto>(`${ENDPOINT}/${id}`);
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
