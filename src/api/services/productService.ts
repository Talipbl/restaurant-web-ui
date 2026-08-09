/**
 * Ürün (Product) API Servis Katmanı
 * Exact client-proxy endpoint: /api/products
 */

import apiClient from '../apiClient';

export interface ProductDto {
  id: string;
  name: string;
  code?: string;
  description?: string;
  price: number;
  cost?: number;
  profitMargin?: number;
  profitAmount?: number;
  unit?: string;
  currency: string;
  categoryId: string;
  categoryName?: string;
  isActive: boolean;
  imageUrl?: string;
}

export interface CreateProductDto {
  name: string;
  code?: string;
  description?: string;
  price: number;
  currency: string;
  categoryId: string;
  isActive?: boolean;
  imageUrl?: string;
}

export interface UpdateProductDto {
  name: string;
  description?: string;
  price: number;
  currency: string;
  categoryId: string;
  isActive: boolean;
  imageUrl?: string;
}

export interface PagedResultDto<T> {
  totalCount: number;
  items: T[];
}

export interface GetProductListInput {
  filter?: string;
  categoryIds?: string[];
  isActive?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/products';

export const productService = {
  /** Ürün listesini getir */
  async getList(input?: GetProductListInput): Promise<PagedResultDto<ProductDto>> {
    const { data } = await apiClient.get<PagedResultDto<ProductDto>>(ENDPOINT, {
      params: {
        filter: input?.filter,
        categoryIds: input?.categoryIds,
        isActive: input?.isActive,
        sorting: input?.sorting ?? 'name',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  /** Tek ürün getir */
  async get(id: string): Promise<ProductDto> {
    const { data } = await apiClient.get<ProductDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Yeni ürün oluştur */
  async create(input: CreateProductDto): Promise<ProductDto> {
    const { data } = await apiClient.post<ProductDto>(ENDPOINT, input);
    return data;
  },

  /** Ürün güncelle */
  async update(id: string, input: UpdateProductDto): Promise<ProductDto> {
    const { data } = await apiClient.put<ProductDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  /** Ürün sil */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};
