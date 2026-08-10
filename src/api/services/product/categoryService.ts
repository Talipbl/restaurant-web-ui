import apiClient from '../../apiClient';

export interface CategoryDto {
  id: string;
  name: string;
  code?: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateUpdateCategoryDto {
  name: string;
  code?: string;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
}

const ENDPOINT = '/products/categories';

export const categoryService = {
  async getList(): Promise<CategoryDto[]> {
    const { data } = await apiClient.get<any>(ENDPOINT);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.items)) return data.items;
    return [];
  },

  async getCategories(): Promise<CategoryDto[]> {
    return this.getList();
  },

  async get(id: string): Promise<CategoryDto> {
    const { data } = await apiClient.get<CategoryDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    const { data } = await apiClient.post<CategoryDto>(ENDPOINT, input);
    return data;
  },

  async addCategory(input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    return this.create(input);
  },

  async update(id: string, input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    const { data } = await apiClient.put<CategoryDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async updateCategory(id: string, input: CreateUpdateCategoryDto): Promise<CategoryDto> {
    return this.update(id, input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteCategory(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default categoryService;
