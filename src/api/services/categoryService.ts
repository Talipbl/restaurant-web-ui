/**
 * Kategori (ProductCategory) API Servis Katmanı
 * Exact client-proxy endpoint: /api/products/categories
 */

import apiClient from '../apiClient';

export interface CategoryDto {
  id: string;
  name: string;
  description?: string;
}

export interface CreateUpdateCategoryDto {
  name: string;
  description?: string;
}

export interface PagedResultDto<T> {
  totalCount: number;
  items: T[];
}

export interface GetCategoryListInput {
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/products/categories';

export const categoryService = {
  /** Kategori listesini getir */
  async getList(input?: GetCategoryListInput): Promise<PagedResultDto<CategoryDto>> {
    const { data } = await apiClient.get<PagedResultDto<CategoryDto>>(ENDPOINT, {
      params: {
        filter: input?.filter,
        sorting: input?.sorting ?? 'name',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  /** Tek kategori getir */
  async get(id: string): Promise<CategoryDto> {
    const { data } = await apiClient.get<CategoryDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Yeni kategori oluştur */
  async create(input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    const { data } = await apiClient.post<CategoryDto>(ENDPOINT, input);
    return data;
  },

  /** Kategori güncelle */
  async update(id: string, input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    const { data } = await apiClient.put<CategoryDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  /** Kategori sil */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};
