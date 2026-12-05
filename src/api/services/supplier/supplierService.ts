import apiClient from '../../apiClient';

export interface SupplierDto {
  id: string;
  code?: string;
  title: string;
  /** Eski stok ekranlarının geriye dönük alanı. */
  name?: string;
  taxOffice?: string;
  /** API'deki tek VKN/TCKN alanı. */
  identityNumber: string;
  contactPerson?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
  description?: string;
  isActive: boolean;
  creationTime?: string;
  /** Fiyat listesindeki malzeme sayısı (list endpoint'ten dönebilir) */
  pricedIngredientCount?: number;
}

export interface SupplierDetailDto extends SupplierDto {
  pricedIngredients?: SupplierPriceSummaryDto[];
}

export interface SupplierPriceSummaryDto {
  id: string;
  ingredientId: string;
  ingredientName: string;
  supplierProductCode?: string;
  unitPrice: number;
  currency: string;
  unitCode: string;
  minimumOrderQuantity?: number;
  leadTimeDays?: number;
  isPreferred: boolean;
}

export interface CreateSupplierDto {
  code: string;
  title: string;
  /** 10 haneli VKN veya 11 haneli TCKN. */
  identityNumber: string;
  taxOffice?: string;
  contactPerson?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
  description?: string;
}

export interface UpdateSupplierDto {
  code: string;
  title: string;
  /** 10 haneli VKN veya 11 haneli TCKN. */
  identityNumber: string;
  taxOffice?: string;
  contactPerson?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
  description?: string;
}

export interface GetSupplierListInput {
  filter?: string;
  code?: string;
  title?: string;
  identityNumber?: string;
  isActive?: boolean;
  hasPricedIngredients?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface SupplierLookupDto {
  id: string;
  title: string;
  code?: string;
}

const ENDPOINT = '/inventory/suppliers';

export const supplierService = {
  async getList(input?: GetSupplierListInput): Promise<{ totalCount: number; items: SupplierDto[] }> {
    const { data } = await apiClient.get<{ totalCount: number; items: SupplierDto[] }>(ENDPOINT, {
      params: {
        filter: input?.filter,
        code: input?.code,
        title: input?.title,
        identityNumber: input?.identityNumber,
        isActive: input?.isActive,
        hasPricedIngredients: input?.hasPricedIngredients,
        sorting: input?.sorting ?? 'title asc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 20,
      },
    });
    return data;
  },

  async get(id: string): Promise<SupplierDto> {
    const { data } = await apiClient.get<SupplierDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /**
   * /api/inventory/suppliers/{id}/detail — kapsamlı detay endpoint'i.
   * API endpoint mevcut değilse standart get() sonucuna fallback yapar.
   */
  async getDetail(id: string): Promise<SupplierDetailDto> {
    try {
      const { data } = await apiClient.get<SupplierDetailDto>(`${ENDPOINT}/${id}/detail`);
      return data;
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.response?.status === 405) {
        // Fallback: detail endpoint yoksa standart get() kullan
        const base = await supplierService.get(id);
        return base as SupplierDetailDto;
      }
      throw err;
    }
  },

  async getLookup(params?: { isActive?: boolean }): Promise<SupplierLookupDto[]> {
    const { data } = await apiClient.get<SupplierLookupDto[]>(`${ENDPOINT}/lookup`, {
      params: { isActive: params?.isActive },
    });
    return data;
  },

  async create(input: CreateSupplierDto): Promise<SupplierDto> {
    const { data } = await apiClient.post<SupplierDto>(ENDPOINT, input);
    return data;
  },

  async update(id: string, input: UpdateSupplierDto): Promise<SupplierDto> {
    const { data } = await apiClient.put<SupplierDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async activate(id: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/${id}/activate`);
  },

  async deactivate(id: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/${id}/deactivate`);
  },
};

export default supplierService;
