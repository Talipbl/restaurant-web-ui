import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface GoodsReceiptLineInput {
  purchaseOrderLineId: number;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  batchNumber?: string;
  expirationDate?: string | null;
}

export interface GoodsReceiptLineDto {
  /** REST-196 için iade kaynağıdır; eski API yanıtlarında bulunmayabilir. */
  id?: number;
  purchaseOrderLineId: number;
  ingredientDefinitionId?: string;
  ingredientName: string;
  ingredientCode?: string;
  purchaseUnitCode: string;
  baseUnitCode?: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  batchNumber?: string;
  expirationDate?: string | null;
  lineNetAmount?: number;
  lineTaxAmount?: number;
  lineTotalAmount?: number;
  isOverReceipt?: boolean;
  overReceiptQuantity?: number;
}

export interface GoodsReceiptDto {
  id: string;
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  supplierId?: string;
  supplierTitle: string;
  receiptDate: string;
  documentNumber: string;
  currency: string;
  notes?: string | null;
  totalNetAmount?: number;
  totalTaxAmount?: number;
  totalAmount: number;
  warnings?: string[];
  lines: GoodsReceiptLineDto[];
  creationTime?: string;
}

export interface CreateGoodsReceiptDto {
  purchaseOrderId: string;
  receiptDate: string;
  documentNumber: string;
  notes?: string | null;
  lines: GoodsReceiptLineInput[];
}

const ENDPOINT = '/inventory/goods-receipts';

export const goodsReceiptService = {
  async getList(params: Record<string, unknown> = {}): Promise<PagedResultDto<GoodsReceiptDto>> {
    const { data } = await apiClient.get<PagedResultDto<GoodsReceiptDto>>(ENDPOINT, { params });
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
