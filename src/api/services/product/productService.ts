import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';
import { ProductStockMode, type SalesChannel } from '../../models/commerce';
import type { ProductVariantDto } from './productVariantService';

export { ProductStockMode } from '../../models/commerce';

/**
 * Satılabilir birim lookup'ı. `id`, Product değil ProductVariant kimliğidir.
 */
export interface ProductLookupDto {
  id: string;
  productId: string;
  name: string;
  code: string;
  price: number;
  stockMode: ProductStockMode;
  categoryId?: string;
  isActive?: boolean;
  isAvailableInMenu?: boolean;
}

export interface ProductDto {
  id: string;
  /** Ürün listesiyle birlikte dönen varyantlar. */
  variants?: ProductVariantDto[];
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
  stockMode?: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  /** Ürün override değeri; boşsa kategori/ayar zinciri kullanılır. */
  taxRate?: number | null;
  effectiveTaxRate?: number;
  /** Katalog liste projeksiyonu; backend sağladığında varyant-first satır bilgisinde kullanılır. */
  variantCount?: number;
  defaultVariantId?: string;
  defaultVariantName?: string;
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
  stockMode: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  taxRate?: number | null;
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
  stockMode?: ProductStockMode;
  stockIngredientDefinitionId?: string | null;
  stockQuantity?: number | null;
  stockUnitCode?: string | null;
  taxRate?: number | null;
}

export interface GetProductListInput {
  filter?: string;
  categoryId?: string;
  categoryIds?: string[];
  isActive?: boolean;
  isAvailableInMenu?: boolean;
  salesChannel?: SalesChannel;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/products';

export const productService = {
  async getLookup(): Promise<ProductLookupDto[]> {
    const { data } = await apiClient.get<ProductLookupDto[]>(`${ENDPOINT}/lookup`);
    return data;
  },

  async getList(input?: GetProductListInput): Promise<PagedResultDto<ProductDto>> {
    const params: Record<string, any> = {
      filter: input?.filter,
      categoryId: input?.categoryId,
      categoryIds: input?.categoryIds,
      isActive: input?.isActive,
      isAvailableInMenu: input?.isAvailableInMenu,
      salesChannel: input?.salesChannel,
      sorting: input?.sorting ?? 'name',
      skipCount: input?.skipCount ?? 0,
      maxResultCount: input?.maxResultCount ?? 200,
    };

    if (input?.categoryId && !input?.categoryIds) {
      params.categoryIds = [input.categoryId];
    } else if (input?.categoryIds && input.categoryIds.length === 1 && !input?.categoryId) {
      params.categoryId = input.categoryIds[0];
    }

    const { data } = await apiClient.get<PagedResultDto<ProductDto>>(ENDPOINT, { params });
    return data;
  },

  async getProducts(input?: GetProductListInput): Promise<PagedResultDto<ProductDto>> {
    return this.getList(input);
  },

  async getAvailableProducts(organizationUnitId: string, input?: GetProductListInput): Promise<PagedResultDto<ProductLookupDto>> {
    const params: Record<string, any> = {
      filter: input?.filter,
      categoryId: input?.categoryId,
      categoryIds: input?.categoryIds,
      isActive: input?.isActive,
      isAvailableInMenu: input?.isAvailableInMenu,
      salesChannel: input?.salesChannel,
      sorting: input?.sorting ?? 'name',
      skipCount: input?.skipCount ?? 0,
      maxResultCount: input?.maxResultCount ?? 200,
    };

    if (input?.categoryId && !input?.categoryIds) {
      params.categoryIds = [input.categoryId];
    } else if (input?.categoryIds && input.categoryIds.length === 1 && !input?.categoryId) {
      params.categoryId = input.categoryIds[0];
    }

    const { data } = await apiClient.get<PagedResultDto<ProductLookupDto>>(`${ENDPOINT}/available/${organizationUnitId}`, { params });
    return data;
  },

  async get(id: string): Promise<ProductDto> {
    const { data } = await apiClient.get<ProductDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateProductDto): Promise<ProductDto> {
    const { data } = await apiClient.post<ProductDto>(ENDPOINT, input);
    return data;
  },

  async createProduct(input: CreateProductDto): Promise<ProductDto> {
    return this.create(input);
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

  async activate(id: string): Promise<ProductDto> {
    const { data } = await apiClient.post<ProductDto>(`${ENDPOINT}/${id}/activate`);
    return data;
  },

  async deactivate(id: string): Promise<ProductDto> {
    const { data } = await apiClient.post<ProductDto>(`${ENDPOINT}/${id}/deactivate`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteProduct(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default productService;
