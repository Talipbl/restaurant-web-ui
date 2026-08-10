import apiClient from '../../apiClient';

export interface StockCountItemDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  unitCode: string;
  systemQuantity: number;
  countedQuantity: number;
  differenceQuantity: number;
}

export interface StockCountDto {
  id: string;
  countNumber: string;
  countDate: string;
  notes?: string;
  status: number;
  items: StockCountItemDto[];
  creationTime: string;
}

export interface CreateStockCountItemDto {
  ingredientId: string;
  countedQuantity: number;
}

export interface CreateStockCountDto {
  notes?: string;
  items: CreateStockCountItemDto[];
}

const ENDPOINT = '/inventory/stock-counts';

export const stockCountService = {
  async getList() {
    const { data } = await apiClient.get<{ totalCount: number; items: StockCountDto[] }>(ENDPOINT);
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

  async approve(id: string): Promise<StockCountDto> {
    const { data } = await apiClient.post<StockCountDto>(`${ENDPOINT}/${id}/approve`);
    return data;
  },
};

export default stockCountService;
