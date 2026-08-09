/**
 * Stok Sayımı (Stock Count) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/stock-counts
 */

import apiClient from '../apiClient';

export enum StockCountStatus {
  Draft = 1,
  Approved = 2,
  Cancelled = 3,
}

export interface StockCountLineDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  unitCode: string;
  systemQuantity: number;
  actualQuantity?: number;
  differenceQuantity?: number;
  unitCost: number;
}

export interface StockCountDto {
  id: string;
  countNumber: string;
  countDate: string;
  status: StockCountStatus;
  notes?: string;
  creationTime: string;
  lines: StockCountLineDto[];
}

export interface CreateStockCountDto {
  notes?: string;
}

export interface SetLineActualQuantityDto {
  actualQuantity: number;
}

export interface GetStockCountListInput {
  status?: StockCountStatus;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/stock-counts';

export const stockCountService = {
  async getList(input?: GetStockCountListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: StockCountDto[] }>(ENDPOINT, {
      params: {
        status: input?.status,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        sorting: input?.sorting ?? 'countDate desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  async get(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.get<StockCountDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateStockCountDto): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(ENDPOINT, input);
    return data;
  },

  async setLineActualQuantity(id: string, ingredientId: string, input: SetLineActualQuantityDto): Promise<StockCountDto> {
    const { data } = await apiClient.put<StockCountDto>(`${ENDPOINT}/${id}/lines/${ingredientId}`, input);
    return data;
  },

  async approve(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/approve`);
    return data;
  },

  async cancel(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/cancel`);
    return data;
  },
};

export default stockCountService;
