import apiClient from '../../apiClient';

export interface RecipeItemDto {
  id?: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  unitCode?: string;
  quantity: number;
  wastePercentage?: number;
}

export interface RecipeDto {
  id: string;
  productId: string;
  productName?: string;
  notes?: string;
  totalCost?: number;
  items: RecipeItemDto[];
}

export interface CreateUpdateRecipeDto {
  productId: string;
  notes?: string;
  items: RecipeItemDto[];
}

const ENDPOINT = '/recipes/recipes';

export const recipeService = {
  async getList(): Promise<RecipeDto[]> {
    const { data } = await apiClient.get<any>(ENDPOINT);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.items)) return data.items;
    return [];
  },

  async getRecipes(): Promise<RecipeDto[]> {
    return this.getList();
  },

  async getByProduct(productId: string): Promise<RecipeDto> {
    const { data } = await apiClient.get<RecipeDto>(`${ENDPOINT}/by-product/${productId}`);
    return data;
  },

  async create(input: CreateUpdateRecipeDto): Promise<RecipeDto> {
    const { data } = await apiClient.post<RecipeDto>(ENDPOINT, input);
    return data;
  },

  async update(id: string, input: CreateUpdateRecipeDto): Promise<RecipeDto> {
    const { data } = await apiClient.put<RecipeDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async saveRecipe(input: CreateUpdateRecipeDto, existingId?: string): Promise<RecipeDto> {
    if (existingId) {
      return this.update(existingId, input);
    }
    return this.create(input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteRecipe(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default recipeService;
