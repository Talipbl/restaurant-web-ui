import apiClient from '../../apiClient';

export enum StockCountType {
  Full = 1,    // Tam Sayım (Tüm Hammaddeler)
  Partial = 2, // Kısmi Sayım (Seçili Hammaddeler)
}

export enum StockCountStatus {
  Draft = 1,     // Taslak / Açık
  Approved = 2,  // Onaylandı (Stoklar Eşitlendi)
  Cancelled = 3, // İptal Edildi
}

export interface StockCountLineDto {
  id: string;
  stockCountId?: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  baseUnitCode: string;
  unitCode?: string;
  systemQuantity: number;
  countedQuantity?: number | null;
  actualQuantity?: number | null;
  differenceQuantity?: number;
  differenceCost?: number;
  unitCost?: number;
  hasTransactionDuringCount?: boolean;
  isCounted?: boolean;
  notes?: string;
}

export interface StockCountDto {
  id: string;
  countNumber: string;
  organizationUnitId?: string;
  organizationUnitName?: string;
  countType: StockCountType | number | string;
  status: StockCountStatus | number | string;
  countDate?: string;
  startDate?: string;
  completionDate?: string;
  notes?: string;
  lines: StockCountLineDto[];
  items?: StockCountLineDto[]; // Alias for backward compatibility
  totalItemsCount?: number;
  countedItemsCount?: number;
  differenceItemsCount?: number;
  totalDifferenceCost?: number;
  creationTime: string;
  creatorUserName?: string;
}

export interface CreateStockCountDto {
  countType: StockCountType | number;
  notes?: string;
  ingredientIds?: string[];
}

export interface SetStockCountLineActualQuantityDto {
  actualQuantity?: number | null;
  unitCode?: string;
  notes?: string;
}

export interface GetStockCountListDto {
  status?: StockCountStatus | number | string;
  countType?: StockCountType | number | string;
  startDate?: string;
  endDate?: string;
  filter?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/stock-counts';

export const stockCountService = {
  async getList(input?: GetStockCountListDto): Promise<{ totalCount: number; items: StockCountDto[] }> {
    const { data } = await apiClient.get<any>(ENDPOINT, {
      params: {
        status: input?.status !== 'all' ? input?.status : undefined,
        countType: input?.countType !== 'all' ? input?.countType : undefined,
        startDate: input?.startDate,
        endDate: input?.endDate,
        filter: input?.filter,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });

    if (Array.isArray(data)) {
      return { totalCount: data.length, items: data };
    }
    return data || { totalCount: 0, items: [] };
  },

  async get(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.get<StockCountDto>(`${ENDPOINT}/${id}`);
    if (data && !data.lines && data.items) {
      data.lines = data.items;
    }
    return data;
  },

  async create(input: CreateStockCountDto): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(ENDPOINT, input);
    return data;
  },

  async updateLine(id: string, ingredientId: string, input: SetStockCountLineActualQuantityDto): Promise<StockCountLineDto> {
    const { data } = await apiClient.put<StockCountLineDto>(`${ENDPOINT}/${id}/lines/${ingredientId}`, input);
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
