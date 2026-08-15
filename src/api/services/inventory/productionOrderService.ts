import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface ProducibleRecipeDto {
  id: string;
  recipeId?: string;
  name: string;
  code?: string;
  portionSize: number;
  outputIngredientDefinitionId: string;
  outputIngredientName: string;
  outputIngredientCode?: string;
  outputUnitCode: string;
  costPerPortion?: number;
}

export interface ProductionRequirementDto {
  ingredientDefinitionId: string;
  ingredientName: string;
  ingredientCode?: string;
  unitCode: string;
  netQuantity: number;
  wastePercentage: number;
  grossQuantity: number;
  currentStock: number;
  isSufficient: boolean;
  missingQuantity?: number;
  unitCost: number;
  totalCost: number;
}

export interface PreviewProductionOrderDto {
  recipeId: string;
  recipeName: string;
  targetQuantity: number;
  outputIngredientDefinitionId: string;
  outputIngredientName: string;
  outputUnitCode: string;
  requirements: ProductionRequirementDto[];
  isAllSufficient: boolean;
  totalEstimatedCost: number;
  unitEstimatedCost: number;
}

export interface PreviewProductionOrderInput {
  recipeId: string;
  targetQuantity: number;
}

export interface CreateProductionOrderDto {
  recipeId: string;
  targetQuantity: number;
  actualQuantity: number;
  notes?: string;
}

export interface ConsumedIngredientDto {
  ingredientDefinitionId: string;
  ingredientName: string;
  ingredientCode?: string;
  unitCode: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface ProductionOrderDto {
  id: string;
  orderNumber: string;
  recipeId: string;
  recipeName: string;
  outputIngredientDefinitionId: string;
  outputIngredientName: string;
  outputIngredientCode?: string;
  outputUnitCode: string;
  targetQuantity: number;
  actualQuantity: number;
  yieldVariance: number; // targetQuantity - actualQuantity
  totalCost: number;
  unitCost: number;
  productionDate: string;
  creationTime: string;
  notes?: string;
  consumedIngredients?: ConsumedIngredientDto[];
}

export interface GetProductionOrderListInput {
  recipeId?: string;
  fromDate?: string;
  toDate?: string;
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/production-orders';

export const productionOrderService = {
  async getList(input?: GetProductionOrderListInput): Promise<PagedResultDto<ProductionOrderDto>> {
    const { data } = await apiClient.get<PagedResultDto<ProductionOrderDto>>(ENDPOINT, {
      params: {
        recipeId: input?.recipeId,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        filter: input?.filter,
        sorting: input?.sorting ?? 'creationTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  async get(id: string): Promise<ProductionOrderDto> {
    const { data } = await apiClient.get<ProductionOrderDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async getProducibleRecipes(): Promise<ProducibleRecipeDto[]> {
    const { data } = await apiClient.get<ProducibleRecipeDto[] | PagedResultDto<ProducibleRecipeDto>>(
      `${ENDPOINT}/producible-recipes`
    );
    if (Array.isArray(data)) {
      return data;
    }
    return (data as PagedResultDto<ProducibleRecipeDto>)?.items || [];
  },

  async preview(input: PreviewProductionOrderInput): Promise<PreviewProductionOrderDto> {
    const { data } = await apiClient.post<PreviewProductionOrderDto>(`${ENDPOINT}/preview`, input);
    return data;
  },

  async create(input: CreateProductionOrderDto): Promise<ProductionOrderDto> {
    const { data } = await apiClient.post<ProductionOrderDto>(ENDPOINT, input);
    return data;
  },
};

export default productionOrderService;
