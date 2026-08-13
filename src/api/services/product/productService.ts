import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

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
  isAvailableInMenu?: boolean;
  displayOrder?: number;
  stockMode?: number;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  organizationUnitIds?: string[];
}

export interface CreateProductDto {
  name: string;
  code?: string;
  description?: string;
  price: number;
  currency: string;
  unit: string;
  categoryId: string;
  isActive?: boolean;
  imageUrl?: string | null;
  isAvailableInMenu?: boolean;
  displayOrder?: number;
  stockMode: number;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  organizationUnitIds?: string[];
}

export interface UpdateProductDto {
  name: string;
  description?: string;
  price: number;
  currency: string;
  unit?: string;
  categoryId: string;
  isActive: boolean;
  imageUrl?: string | null;
  isAvailableInMenu?: boolean;
  displayOrder?: number;
  stockMode?: number;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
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

  async getProducts(input?: GetProductListInput): Promise<PagedResultDto<ProductDto>> {
    return this.getList(input);
  },

  async get(id: string): Promise<ProductDto> {
    const { data } = await apiClient.get<ProductDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateProductDto): Promise<ProductDto> {
    const { data } = await apiClient.post<ProductDto>(ENDPOINT, input);
    return data;
  },

  async addProduct(input: CreateProductDto): Promise<ProductDto> {
    return this.create(input);
  },

  async update(id: string, input: UpdateProductDto): Promise<ProductDto> {
    const { data } = await apiClient.put<ProductDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async updateProduct(id: string, input: UpdateProductDto): Promise<ProductDto> {
    return this.update(id, input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteProduct(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default productService;
