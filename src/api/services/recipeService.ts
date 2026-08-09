/**
 * Reçete (Recipe) API Servis Katmanı
 * ABP endpoint: /api/app/recipes
 */

import apiClient from '../apiClient';

export interface RecipeIngredientDto {
  ingredientId: string;
  ingredientName?: string;
  quantity: number;
  unitCode: string;
}

export interface RecipeDto {
  id: string;
  productId: string;
  productName?: string;
  name?: string;
  description?: string;
  portionSize?: number;
  portionUnit?: string;
  items: RecipeIngredientDto[];
  totalCost?: number;
}

export interface CreateUpdateRecipeIngredientDto {
  ingredientId: string;
  quantity: number;
  unitCode: string;
}

export interface CreateUpdateRecipeDto {
  productId: string;
  name?: string;
  description?: string;
  portionSize?: number;
  portionUnit?: string;
  ingredients?: CreateUpdateRecipeIngredientDto[];
  items?: CreateUpdateRecipeIngredientDto[];
}

export interface PagedResultDto<T> {
  totalCount: number;
  items: T[];
}

const ENDPOINT = '/recipes';

export const recipeService = {
  /** Reçete listesini getir */
  async getList(skipCount = 0, maxResultCount = 200): Promise<PagedResultDto<RecipeDto>> {
    const { data } = await apiClient.get<PagedResultDto<RecipeDto>>(ENDPOINT, {
      params: { skipCount, maxResultCount },
    });
    return data;
  },

  /** Belirli bir ürüne ait reçeteyi getir */
  async getByProductId(productId: string): Promise<RecipeDto | null> {
    try {
      const { data } = await apiClient.get<RecipeDto>(`${ENDPOINT}/by-product/${productId}`);
      return data;
    } catch {
      return null;
    }
  },

  /** Tek reçete getir (id ile) */
  async get(id: string): Promise<RecipeDto> {
    const { data } = await apiClient.get<RecipeDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Yeni reçete oluştur */
  async create(input: CreateUpdateRecipeDto): Promise<RecipeDto> {
    const { data } = await apiClient.post<RecipeDto>(ENDPOINT, input);
    return data;
  },

  /** Reçete güncelle */
  async update(id: string, input: CreateUpdateRecipeDto): Promise<RecipeDto> {
    const { data } = await apiClient.put<RecipeDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  /** Reçete sil */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};
