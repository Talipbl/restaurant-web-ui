import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export const STOCK_TRANSFER_STATUS = {
  Draft: 1,
  Sent: 2,
  Received: 3,
  Cancelled: 4,
} as const;

export type StockTransferStatusType =
  (typeof STOCK_TRANSFER_STATUS)[keyof typeof STOCK_TRANSFER_STATUS];

export const STOCK_TRANSFER_STATUS_CONFIG: Record<
  number,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  1: {
    label: 'Taslak',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-800',
    borderClass: 'border-slate-300',
  },
  2: {
    label: 'Yolda (Gönderildi)',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-300',
  },
  3: {
    label: 'Teslim Alındı',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-300',
  },
  4: {
    label: 'İptal Edildi',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-300',
  },
};

export interface StockTransferLineDto {
  id?: string | number;
  stockTransferId?: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  unitCode: string;
  quantity?: number;
  sentQuantity: number;
  receivedQuantity?: number;
  lostQuantity?: number;
  unitCost?: number;
  totalLossAmount?: number;
  currentSourceStock?: number;
}

export interface StockTransferDto {
  id: string;
  transferNumber: string;
  sourceOrganizationUnitId: string;
  sourceOrganizationUnitName?: string;
  destinationOrganizationUnitId: string;
  destinationOrganizationUnitName?: string;
  // Aliases for target branch
  targetOrganizationUnitId?: string;
  targetOrganizationUnitName?: string;
  status: number;
  notes?: string;
  creationTime: string;
  sentTime?: string;
  receivedTime?: string;
  cancellationTime?: string;
  totalLossAmount?: number;
  lines: StockTransferLineDto[];
}

export interface CreateStockTransferLineDto {
  ingredientDefinitionId?: string;
  ingredientId?: string;
  sentQuantity?: number;
  quantity?: number;
  unitCode: string;
}

export interface CreateStockTransferDto {
  sourceOrganizationUnitId: string;
  destinationOrganizationUnitId?: string;
  targetOrganizationUnitId?: string;
  notes?: string;
  lines: CreateStockTransferLineDto[];
}

export interface ReceiveStockTransferLineDto {
  lineId?: string | number;
  ingredientId: string;
  receivedQuantity: number;
}

export interface ReceiveStockTransferDto {
  notes?: string;
  lines: ReceiveStockTransferLineDto[];
}

export interface GetStockTransferListInput {
  status?: number;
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
    const payload = {
      ...input,
      destinationOrganizationUnitId: input.destinationOrganizationUnitId || input.targetOrganizationUnitId,
    };
    const { data } = await apiClient.post<StockTransferDto>(ENDPOINT, payload);
    return data;
  },

  async send(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/send`);
    return data;
  },

  // Backward compatibility alias for ship
  async ship(id: string): Promise<StockTransferDto> {
    return this.send(id);
  },

  async receive(id: string, input?: ReceiveStockTransferDto): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/receive`, input || {});
    return data;
  },

  async cancel(id: string): Promise<StockTransferDto> {
    const { data } = await apiClient.post<StockTransferDto>(`${ENDPOINT}/${id}/cancel`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};

export default stockTransferService;
