import apiClient from '../../apiClient';

export interface ProductionOrderDto {
  id: string;
  orderNumber: string;
  productId: string;
  productName?: string;
  quantity: number;
  status: number;
  productionDate: string;
  creationTime: string;
}

export interface CreateProductionOrderDto {
  productId: string;
  quantity: number;
  notes?: string;
}

const ENDPOINT = '/inventory/production-orders';

export const productionOrderService = {
  async getList() {
    const { data } = await apiClient.get<{ totalCount: number; items: ProductionOrderDto[] }>(ENDPOINT);
    return data;
  },

  async create(input: CreateProductionOrderDto): Promise<ProductionOrderDto> {
    const { data } = await apiClient.post<ProductionOrderDto>(ENDPOINT, input);
    return data;
  },

  async complete(id: string): Promise<ProductionOrderDto> {
    const { data } = await apiClient.post<ProductionOrderDto>(`${ENDPOINT}/${id}/complete`);
    return data;
  },
};

export default productionOrderService;
