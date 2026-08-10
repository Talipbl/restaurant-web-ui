import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export enum StockTransferStatus {
  Draft = 1,
  Approved = 2,
  Shipped = 3,
  Received = 4,
  Cancelled = 5,
}

export interface StockTransferItemDto {
  id: string;
  stockTransferId: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  unitCode: string;
  requestedQuantity: number;
  shippedQuantity?: number;
  receivedQuantity?: number;
}

export interface StockTransferDto {
  id: string;
  transferNumber: string;
  sourceOrganizationUnitId: string;
  sourceOrganizationUnitName?: string;
  targetOrganizationUnitId: string;
  targetOrganizationUnitName?: string;
  status: StockTransferStatus;
  notes?: string;
  creationTime: string;
  approvalTime?: string;
  shipmentTime?: string;
  receiptTime?: string;
  items: StockTransferItemDto[];
}

export interface CreateStockTransferItemDto {
  ingredientId: string;
  requestedQuantity: number;
  unitCode: string;
}

export interface CreateStockTransferDto {
  sourceOrganizationUnitId: string;
  targetOrganizationUnitId: string;
  notes?: string;
  items: CreateStockTransferItemDto[];
}

export interface GetStockTransferListInput {
  status?: StockTransferStatus;
  sourceOuId?: string;
  targetOuId?: string;
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/stock-transfers';

export const stockTransferService = {
  async getList(input?: GetStockTransferListInput): Promise<PagedResultDto<StockTransferDto>> {
    const { data } = await apiClient.get<PagedResultDto<StockTransferDto>>(ENDPOINT, {
      params: {
        status: input?.status,
        sourceOuId: input?.sourceOuId,
        targetOuId: input?.targetOuId,
        filter: input?.filter,
        sorting: input?.sorting ?? 'creationTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  async get(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.get<StockTransferDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateStockTransferDto): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(ENDPOINT, input);
    return data;
  },

  async approve(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/approve`);
    return data;
  },

  async ship(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/ship`);
    return data;
  },

  async receive(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/receive`);
    return data;
  },

  async cancel(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/cancel`);
    return data;
  },
};

export default stockTransferService;
