import apiClient from '../../apiClient';

export interface NutritionInfoDto {
  calories?: number | null;
  protein?: number | null;
  fat?: number | null;
  carbs?: number | null;
}

export interface ProductAllergenInfoDto {
  isUnknown: boolean;
  allergenNames: string[];
  crossContaminationNote?: string | null;
  nutrition?: NutritionInfoDto | null;
}

export interface UpdateManualAllergenInfoDto {
  allergenNames: string[];
  crossContaminationNote?: string | null;
}

const ENDPOINT = '/inventory/allergens/products';

export const productAllergenService = {
  async get(productVariantId: string): Promise<ProductAllergenInfoDto> {
    const { data } = await apiClient.get<ProductAllergenInfoDto>(`${ENDPOINT}/${productVariantId}`);
    return data;
  },
  async updateManualInfo(productVariantId: string, input: UpdateManualAllergenInfoDto): Promise<void> {
    await apiClient.put(`${ENDPOINT}/${productVariantId}/manual-info`, input);
  },
};

export default productAllergenService;
