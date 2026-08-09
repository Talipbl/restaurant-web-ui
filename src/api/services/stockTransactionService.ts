/**
 * Stok Hareket Günlüğü (Stock Transaction) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/stock-transactions
 */

import apiClient from '../apiClient';

export enum StockTransactionType {
  GoodsReceipt = 1,
  OrderDeduction = 2,
  Waste = 3,
  StockCountAdjustment = 4,
  TransferOut = 5,
  TransferIn = 6,
  ProductionConsume = 7,
  ProductionYield = 8,
}

export interface StockTransactionDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  type: StockTransactionType;
  quantity: number;
  unitCost: number;
  referenceNumber?: string;
  notes?: string;
  creationTime: string;  // Backend: DateTime CreationTime
}

export interface GetStockTransactionListInput {
  ingredientId?: string;
  type?: StockTransactionType;
  startDate?: string;
  endDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/stock-transactions';

export const stockTransactionService = {
  async getList(input?: GetStockTransactionListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: StockTransactionDto[] }>(ENDPOINT, {
      params: {
        ingredientId: input?.ingredientId,
        type: input?.type,
        startDate: input?.startDate,
        endDate: input?.endDate,
        sorting: input?.sorting ?? 'transactionTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },
};

export default stockTransactionService;
