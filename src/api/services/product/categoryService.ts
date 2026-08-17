import apiClient from '../../apiClient';

export interface CategoryLookupDto {
  id: string;
  name: string;
  code: string;
}

export interface CreateProductCategoryDto {
  name: string;
  code: string;
  description?: string | null;
  parentCategoryId?: string | null;
  iconUrl?: string | null;
  colorCode?: string | null;
  displayOrder: number;
  taxRate?: number | null;
}

export interface ProductCategoryDto {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  parentCategoryId?: string | null;
  parentCategoryName?: string | null;
  iconUrl?: string | null;
  colorCode?: string | null;
  isActive: boolean;
  displayOrder: number;
  taxRate?: number | null;
  creationTime?: string;
}

export interface UpdateProductCategoryDto {
  name: string;
  description?: string | null;
  parentCategoryId?: string | null;
  iconUrl?: string | null;
  colorCode?: string | null;
  displayOrder: number;
  isActive?: boolean;
  taxRate?: number | null;
}

export interface GetProductCategoryListInput {
  filter?: string;
  isActive?: boolean;
  parentCategoryId?: string | null;
  skipCount?: number;
  maxResultCount?: number;
}

// Backwards compatibility alias
export type CategoryDto = ProductCategoryDto;
export type CreateUpdateCategoryDto = Partial<CreateProductCategoryDto> & { isActive?: boolean };

const ENDPOINT = '/products/categories';

export const categoryService = {
  async getList(input?: GetProductCategoryListInput): Promise<ProductCategoryDto[]> {
    const { data } = await apiClient.get<any>(ENDPOINT, input ? { params: input } : undefined);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.items)) return data.items;
    return [];
  },

  async getCategories(): Promise<ProductCategoryDto[]> {
    return this.getList();
  },

  async getLookup(): Promise<CategoryLookupDto[]> {
    const { data } = await apiClient.get<CategoryLookupDto[]>(`${ENDPOINT}/lookup`);
    if (Array.isArray(data)) return data;
    return [];
  },

  async get(id: string): Promise<ProductCategoryDto> {
    const { data } = await apiClient.get<ProductCategoryDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async createCategory(input: CreateProductCategoryDto): Promise<ProductCategoryDto> {
    const { data } = await apiClient.post<ProductCategoryDto>(ENDPOINT, input);
    return data;
  },

  async create(input: CreateUpdateCategoryDto): Promise<ProductCategoryDto> {
    const payload: CreateProductCategoryDto = {
      name: input.name || '',
      code: input.code || '',
      description: input.description ?? null,
      parentCategoryId: input.parentCategoryId ?? null,
      iconUrl: input.iconUrl ?? null,
      colorCode: input.colorCode ?? null,
      displayOrder: input.displayOrder ?? 0,
      taxRate: input.taxRate ?? null,
    };
    return this.createCategory(payload);
  },

  async addCategory(input: CreateUpdateCategoryDto): Promise<ProductCategoryDto> {
    return this.create(input);
  },

  async update(id: string, input: CreateUpdateCategoryDto): Promise<ProductCategoryDto> {
    const { data } = await apiClient.put<ProductCategoryDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async updateCategory(id: string, input: CreateUpdateCategoryDto): Promise<ProductCategoryDto> {
    return this.update(id, input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteCategory(id: string): Promise<void> {
    return this.delete(id);
  },

  async activate(id: string): Promise<ProductCategoryDto> {
    const { data } = await apiClient.post<ProductCategoryDto>(`${ENDPOINT}/${id}/activate`);
    return data;
  },

  async deactivate(id: string): Promise<ProductCategoryDto> {
    const { data } = await apiClient.post<ProductCategoryDto>(`${ENDPOINT}/${id}/deactivate`);
    return data;
  },
};

export default categoryService;
