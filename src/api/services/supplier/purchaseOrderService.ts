import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export const PURCHASE_ORDER_STATUS = {
  Draft: 1,
  PendingApproval: 2,
  Approved: 3,
  Sent: 4,
  Closed: 5,
  Cancelled: 6,
} as const;

export type PurchaseOrderStatusType =
  (typeof PURCHASE_ORDER_STATUS)[keyof typeof PURCHASE_ORDER_STATUS];

export const PURCHASE_ORDER_STATUS_CONFIG: Record<
  number,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  1: {
    label: 'Taslak',
    color: 'slate',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-800',
    borderClass: 'border-slate-300',
  },
  2: {
    label: 'Onay Bekliyor',
    color: 'amber',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-300',
  },
  3: {
    label: 'Onaylandı',
    color: 'sky',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-300',
  },
  4: {
    label: 'Gönderildi',
    color: 'emerald',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-300',
  },
  5: {
    label: 'Kapatıldı',
    color: 'indigo',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-300',
  },
  6: {
    label: 'İptal Edildi',
    color: 'rose',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-300',
  },
};

export interface PurchaseOrderLineDto {
  id: number;
  ingredientDefinitionId: string;
  ingredientName: string;
  ingredientCode: string;
  baseUnitCode: string;
  quantity: number;
  purchaseUnitCode: string;
  unitPrice: number;
  taxRate: number;
  lineNetAmount: number;
  lineTaxAmount: number;
  lineTotalAmount: number;
  receivedQuantity: number;
  remainingQuantity: number;
}

export interface PurchaseOrderDto {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplierTitle: string;
  orderDate: string;
  expectedDeliveryDate?: string | null;
  status: number;
  currency: string;
  notes?: string | null;
  totalNetAmount: number;
  totalTaxAmount: number;
  totalAmount: number;
  lines: PurchaseOrderLineDto[];
  creationTime?: string;
}

export interface PurchaseOrderInput {
  supplierId: string;
  orderDate: string;
  expectedDeliveryDate?: string | null;
  currency: string;
  notes?: string | null;
}

export interface UpdatePurchaseOrderHeaderInput {
  orderDate: string;
  expectedDeliveryDate?: string | null;
  currency: string;
  notes?: string | null;
}

export interface PurchaseOrderLineInput {
  ingredientDefinitionId: string;
  quantity: number;
  purchaseUnitCode: string;
  unitPrice: number;
  taxRate: number;
}

export type PurchaseOrderTransitionAction =
  | 'submit-for-approval'
  | 'approve'
  | 'revert-to-draft'
  | 'mark-as-sent'
  | 'close'
  | 'cancel';

const ENDPOINT = '/inventory/purchase-orders';

export const purchaseOrderService = {
  async getList(params: Record<string, unknown> = {}): Promise<PagedResultDto<PurchaseOrderDto>> {
    const { data } = await apiClient.get<PagedResultDto<PurchaseOrderDto>>(ENDPOINT, { params });
    return data;
  },

  async get(id: string): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.get<PurchaseOrderDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: PurchaseOrderInput): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(ENDPOINT, input);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async updateHeader(id: string, input: UpdatePurchaseOrderHeaderInput): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.put<PurchaseOrderDto>(`${ENDPOINT}/${id}/header`, input);
    return data;
  },

  async addLine(id: string, input: PurchaseOrderLineInput): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/lines`, input);
    return data;
  },

  async updateLine(
    id: string,
    lineId: number,
    input: Omit<PurchaseOrderLineInput, 'ingredientDefinitionId'>
  ): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.put<PurchaseOrderDto>(
      `${ENDPOINT}/${id}/lines/${lineId}`,
      input
    );
    return data;
  },

  async removeLine(id: string, lineId: number): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.delete<PurchaseOrderDto>(`${ENDPOINT}/${id}/lines/${lineId}`);
    return data;
  },

  async transition(id: string, action: PurchaseOrderTransitionAction): Promise<PurchaseOrderDto> {
    const { data } = await apiClient.post<PurchaseOrderDto>(`${ENDPOINT}/${id}/${action}`);
    return data;
  },
};

export default purchaseOrderService;
