import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export enum SupplierReturnReasonType {
  Damaged = 1,
  ShortWeight = 2,
  WrongItem = 3,
  Expired = 4,
  Other = 5,
}

export interface SupplierReturnLineDto {
  id: number;
  goodsReceiptLineId: number;
  ingredientDefinitionId: string;
  ingredientName: string;
  ingredientCode?: string;
  quantity: number;
  purchaseUnitCode: string;
  unitCostAtReceipt: number;
  reasonType: SupplierReturnReasonType | number;
  reasonNote?: string | null;
  lineAmount: number;
}

export interface SupplierReturnDto {
  id: string;
  goodsReceiptId: string;
  goodsReceiptDocumentNumber: string;
  supplierId: string;
  supplierTitle: string;
  returnDate: string;
  documentNumber: string;
  notes?: string | null;
  totalAmount: number;
  organizationUnitId: string;
  lines: SupplierReturnLineDto[];
  creationTime: string;
}

export interface CreateSupplierReturnLineDto {
  goodsReceiptLineId: number;
  quantity: number;
  reasonType: SupplierReturnReasonType | number;
  reasonNote?: string | null;
}

export interface CreateSupplierReturnDto {
  goodsReceiptId: string;
  returnDate: string;
  documentNumber: string;
  notes?: string | null;
  lines: CreateSupplierReturnLineDto[];
}

export interface GetSupplierReturnListDto {
  goodsReceiptId?: string;
  supplierId?: string;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface SupplierReturnSupplierSummaryDto {
  supplierId: string;
  supplierTitle: string;
  returnCount: number;
  totalAmount: number;
}

const ENDPOINT = '/inventory/supplier-returns';

export const supplierReturnService = {
  async getList(input: GetSupplierReturnListDto = {}): Promise<PagedResultDto<SupplierReturnDto>> {
    const { data } = await apiClient.get<PagedResultDto<SupplierReturnDto>>(ENDPOINT, {
      params: {
        ...input,
        skipCount: input.skipCount ?? 0,
        maxResultCount: input.maxResultCount ?? 200,
      },
    });
    return data || { totalCount: 0, items: [] };
  },

  async get(id: string): Promise<SupplierReturnDto> {
    const { data } = await apiClient.get<SupplierReturnDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateSupplierReturnDto): Promise<SupplierReturnDto> {
    const { data } = await apiClient.post<SupplierReturnDto>(ENDPOINT, input);
    return data;
  },

  async getSummaryBySupplier(input: { fromDate?: string; toDate?: string } = {}): Promise<SupplierReturnSupplierSummaryDto[]> {
    const { data } = await apiClient.get<SupplierReturnSupplierSummaryDto[]>(`${ENDPOINT}/summary-by-supplier`, { params: input });
    return data || [];
  },
};

export default supplierReturnService;
