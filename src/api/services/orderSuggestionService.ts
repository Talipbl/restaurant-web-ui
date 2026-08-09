/**
 * Otomatik Sipariş Önerileri (Order Suggestion) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/order-suggestions
 */

import apiClient from '../apiClient';

export interface OrderSuggestionItemDto {
  ingredientId: string;
  ingredientName: string;
  unitCode: string;
  currentStock: number;
  reorderPoint: number;
  targetStockLevel: number;
  suggestedQuantity: number;
  suggestedSupplierId?: string;
  suggestedSupplierName?: string;
  unitCost: number;
}

export interface ConvertToPurchaseOrdersInput {
  suggestions: Array<{
    ingredientId: string;
    supplierId: string;
    quantity: number;
    unitPrice: number;
  }>;
}

const ENDPOINT = '/inventory/order-suggestions';

export const orderSuggestionService = {
  async getList(): Promise<OrderSuggestionItemDto[]> {
    const { data } = await apiClient.get<OrderSuggestionItemDto[]>(ENDPOINT);
    return data;
  },

  async convertToPurchaseOrders(input: ConvertToPurchaseOrdersInput): Promise<void> {
    await apiClient.post(`${ENDPOINT}/convert-to-purchase-orders`, input);
  },
};

export default orderSuggestionService;
