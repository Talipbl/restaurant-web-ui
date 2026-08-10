import apiClient from '../../apiClient';

export interface PurchaseOrderItemDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unitCode: string;
}

export interface PurchaseOrderDto {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplierName?: string;
  status: number;
  totalAmount: number;
  orderDate: string;
  expectedDeliveryDate?: string;
  items: PurchaseOrderItemDto[];
}

export interface CreatePurchaseOrderItemDto {
  ingredientId: string;
  quantity: number;
  unitPrice: number;
  unitCode: string;
}

export interface CreatePurchaseOrderDto {
  supplierId: string;
  expectedDeliveryDate?: string;
  notes?: string;
  items: CreatePurchaseOrderItemDto[];
}

const ENDPOINT = '/inventory/purchase-orders';

export const purchaseOrderService = {
  async getList() {
    const { data } = await apiClient.get<{ totalCount: number; items: PurchaseOrderDto[] }>(ENDPOINT);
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

  async approve(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/approve`);
    return data;
  },

  async cancel(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/cancel`);
    return data;
  },
};

export default purchaseOrderService;
