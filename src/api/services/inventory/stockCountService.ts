import apiClient from '../../apiClient';

export enum StockCountType {
  Full = 1,    // Tam Sayım (Tüm Hammaddeler)
  Partial = 2, // Kısmi Sayım (Seçili Hammaddeler)
}

export enum StockCountStatus {
  Draft = 1,
  Counting = 2,
  Approved = 3,
  Cancelled = 4,
}

export interface StockCountLineDto {
  id: string | number;
  stockCountId?: string;
  ingredientId: string;
  ingredientDefinitionId?: string;
  ingredientName?: string;
  ingredientCode?: string;
  baseUnitCode: string;
  unitCode?: string;
  /** Null when the user is performing a blind count without ViewSystemStock. */
  theoreticalQuantity?: number | null;
  /** @deprecated Use theoreticalQuantity. Kept while older API responses exist. */
  systemQuantity?: number | null;
  countedQuantity?: number | null;
  actualQuantity?: number | null;
  differenceQuantity?: number | null;
  differenceAmount?: number | null;
  differenceCost?: number | null;
  unitCostAtSnapshot?: number;
  unitCost?: number;
  countedAt?: string | null;
  hasActivitySinceSnapshot?: boolean;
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
  totalDifferenceAmount?: number | null;
  hasAnyActivitySinceSnapshot?: boolean;
  /** These warnings are populated only by the start endpoint. */
  inTransitTransferCount?: number;
  pendingGoodsReceiptCount?: number;
  creationTime: string;
  creatorUserName?: string;
}

export interface CreateStockCountDto {
  isFullCount: boolean;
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
        fromDate: input?.startDate,
        toDate: input?.endDate,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });

    if (Array.isArray(data)) {
      return { totalCount: data.length, items: data.map(normalizeStockCount) };
    }
    return data
      ? { ...data, items: (data.items || []).map(normalizeStockCount) }
      : { totalCount: 0, items: [] };
  },

  async get(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.get<StockCountDto>(`${ENDPOINT}/${id}`);
    return normalizeStockCount(data);
  },

  async create(input: CreateStockCountDto): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(ENDPOINT, input);
    return normalizeStockCount(data);
  },

  async start(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/start`);
    return normalizeStockCount(data);
  },

  async updateLine(id: string, ingredientId: string, input: SetStockCountLineActualQuantityDto): Promise<StockCountDto> {
    const { data } = await apiClient.put<StockCountDto>(`${ENDPOINT}/${id}/lines/${ingredientId}`, {
      quantity: input.actualQuantity,
      unitCode: input.unitCode,
    });
    return normalizeStockCount(data);
  },

  async approve(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/approve`);
    return normalizeStockCount(data);
  },

  async cancel(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/cancel`);
    return normalizeStockCount(data);
  },
};

function normalizeStockCount(data: any): StockCountDto {
  const lines = (data?.lines || data?.items || []).map((line: any) => ({
    ...line,
    theoreticalQuantity: line.theoreticalQuantity ?? line.systemQuantity ?? null,
    systemQuantity: line.systemQuantity ?? line.theoreticalQuantity ?? null,
    countedQuantity: line.countedQuantity ?? line.actualQuantity,
    differenceAmount: line.differenceAmount ?? line.differenceCost ?? null,
    differenceCost: line.differenceCost ?? line.differenceAmount ?? null,
    unitCostAtSnapshot: line.unitCostAtSnapshot ?? line.unitCost,
    unitCost: line.unitCost ?? line.unitCostAtSnapshot,
    hasActivitySinceSnapshot: line.hasActivitySinceSnapshot ?? line.hasTransactionDuringCount ?? false,
    hasTransactionDuringCount: line.hasTransactionDuringCount ?? line.hasActivitySinceSnapshot ?? false,
  }));

  return {
    ...data,
    countType: data?.countType ?? (data?.isFullCount ? StockCountType.Full : StockCountType.Partial),
    startDate: data?.startDate ?? data?.snapshotTime,
    completionDate: data?.completionDate ?? data?.approvedAt,
    lines,
    items: lines,
  };
}

export default stockCountService;
