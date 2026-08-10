import apiClient from '../../apiClient';

export interface OrderSuggestionDto {
  ingredientId: string;
  ingredientName: string;
  ingredientCode?: string;
  currentStock: number;
  reorderPoint: number;
  targetStockLevel: number;
  suggestedQuantity: number;
  unitCode: string;
  preferredSupplierId?: string;
  preferredSupplierName?: string;
  estimatedUnitCost: number;
  estimatedTotalCost: number;
}

const ENDPOINT = '/inventory/order-suggestions';

export const orderSuggestionService = {
  async getSuggestions(): Promise<OrderSuggestionDto[]> {
    const { data } = await apiClient.get<OrderSuggestionDto[]>(ENDPOINT);
    return data;
  },

  async createPurchaseOrdersFromSuggestions(suggestionItemIds: string[]): Promise<void> {
    await apiClient.post(`${ENDPOINT}/create-purchase-orders`, { ingredientIds: suggestionItemIds });
  },
};

export default orderSuggestionService;
