/**
 * Mal Kabul / İrsaliye (Goods Receipt) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/goods-receipts
 */

import apiClient from '../apiClient';

export interface GoodsReceiptLineDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  acceptedQuantity: number;
  unitCode: string;
  unitPrice: number;
  totalPrice: number;
}

export interface GoodsReceiptDto {
  id: string;
  receiptNumber: string;
  purchaseOrderId?: string;
  supplierId: string;
  supplierName?: string;
  invoiceNumber?: string;
  receiptDate: string;
  totalAmount: number;
  notes?: string;
  creationTime: string;
  lines: GoodsReceiptLineDto[];
}

export interface CreateGoodsReceiptLineDto {
  ingredientId: string;
  acceptedQuantity: number;
  unitCode: string;
  unitPrice: number;
}

export interface CreateGoodsReceiptDto {
  purchaseOrderId?: string;
  supplierId: string;
  invoiceNumber?: string;
  receiptDate?: string;
  notes?: string;
  lines: CreateGoodsReceiptLineDto[];
}

export interface GetGoodsReceiptListInput {
  purchaseOrderId?: string;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/goods-receipts';

export const goodsReceiptService = {
  async getList(input?: GetGoodsReceiptListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: GoodsReceiptDto[] }>(ENDPOINT, {
      params: {
        purchaseOrderId: input?.purchaseOrderId,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        sorting: input?.sorting ?? 'receiptDate desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  async get(id: string): Promise<GoodsReceiptDto> {
    const { data } = await apiClient.get<GoodsReceiptDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateGoodsReceiptDto): Promise<GoodsReceiptDto> {
    const { data } = await apiClient.post<GoodsReceiptDto>(ENDPOINT, input);
    return data;
  },
};

export default goodsReceiptService;
