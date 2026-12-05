import apiClient from '../../apiClient';
import type { PurchaseOrderDto } from './purchaseOrderService';

export const ORDER_SUGGESTION_REASONS: Record<number, string> = {
  1: 'Tercih edilen tedarikçi',
  2: 'En düşük normalize maliyet',
  3: 'Tercihli tedarikçide güncel fiyat yok',
  4: 'Geçerli fiyat bulunamadı',
};

export interface OrderSuggestionDto {
  ingredientDefinitionId: string;
  ingredientName: string;
  ingredientCode: string;
  baseUnitCode: string;
  allowedPurchaseUnits: OrderSuggestionPurchaseUnitDto[];
  currentStock: number;
  reorderPoint: number;
  targetStockLevel?: number | null;
  dailyConsumptionRate: number;
  leadTimeDays: number;
  usedDefaultLeadTime: boolean;
  suggestedBaseQuantity: number;
  purchaseUnitCode: string;
  suggestedPurchaseQuantity: number;
  baseUnitEquivalentAfterRounding: number;
  supplierId?: string | null;
  supplierTitle?: string | null;
  unitPrice?: number | null;
  taxRate?: number | null;
  currency?: string | null;
  minimumOrderQuantity?: number | null;
  selectionReason: number;
}

export interface OrderSuggestionPurchaseUnitDto {
  code: string;
  label: string;
  conversionFactor: number;
}

export interface OrderSuggestionLineInputDto {
  ingredientDefinitionId: string;
  supplierId: string;
  quantity: number;
  purchaseUnitCode: string;
  unitPrice: number;
  taxRate: number;
  currency: string;
}

const ENDPOINT = '/inventory/order-suggestions';

export const orderSuggestionService = {
  async getSuggestions(): Promise<OrderSuggestionDto[]> {
    const { data } = await apiClient.get<OrderSuggestionDto[]>(ENDPOINT);
    return data;
  },

  async convert(lines: OrderSuggestionLineInputDto[]): Promise<PurchaseOrderDto[]> {
    const { data } = await apiClient.post<PurchaseOrderDto[]>(
      `${ENDPOINT}/convert-to-purchase-orders`,
      { lines }
    );
    return data;
  },
};

export default orderSuggestionService;
