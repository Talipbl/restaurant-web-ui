/**
 * Satın Alma Siparişleri (Purchase Order) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/purchase-orders
 */

import apiClient from '../apiClient';

export enum PurchaseOrderStatus {
  Draft = 1,
  PendingApproval = 2,
  Approved = 3,
  Sent = 4,
  PartiallyReceived = 5,
  Completed = 6,
  Cancelled = 7,
}

export interface PurchaseOrderLineDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  quantity: number;
  unitCode: string;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseOrderDto {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplierName?: string;
  status: PurchaseOrderStatus;
  totalAmount: number;
  notes?: string;
  expectedDeliveryDate?: string;
  creationTime: string;
  lines: PurchaseOrderLineDto[];
}

export interface CreatePurchaseOrderLineDto {
  ingredientId: string;
  quantity: number;
  unitCode: string;
  unitPrice: number;
}

export interface CreatePurchaseOrderDto {
  supplierId: string;
  notes?: string;
  expectedDeliveryDate?: string;
  lines: CreatePurchaseOrderLineDto[];
}

export interface GetPurchaseOrderListInput {
  supplierId?: string;
  status?: PurchaseOrderStatus;
  filter?: string;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/purchase-orders';

export const purchaseOrderService = {
  async getList(input?: GetPurchaseOrderListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: PurchaseOrderDto[] }>(ENDPOINT, {
      params: {
        supplierId: input?.supplierId,
        status: input?.status,
        filter: input?.filter,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        sorting: input?.sorting ?? 'creationTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  async get(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.get<PurchaseOrderDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreatePurchaseOrderDto): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(ENDPOINT, input);
    return data;
  },

  async submitForApproval(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/submit-for-approval`);
    return data;
  },

  async approve(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/approve`);
    return data;
  },

  async markAsSent(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/mark-as-sent`);
    return data;
  },

  async close(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/close`);
    return data;
  },

  async cancel(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/cancel`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};

export default purchaseOrderService;
