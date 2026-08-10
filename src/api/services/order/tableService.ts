/**
 * Masa (Table) API Servis Katmanı
 * Exact client-proxy endpoint: /api/order/tables
 */

import apiClient from '../../apiClient';

export interface TableDto {
  id: string;
  tableNumber: string;
  capacity: number;
  isOccupied: boolean;
  activeOrderId?: string;
  activeOrderTotalAmount?: number;
}

export interface CreateTableDto {
  tableNumber: string;
  capacity: number;
}

export interface UpdateTableDto {
  tableNumber: string;
  capacity: number;
}

const ENDPOINT = '/order/tables';

export const tableService = {
  async getList(): Promise<TableDto[]> {
    const { data } = await apiClient.get<any>(ENDPOINT);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.items)) return data.items;
    return [];
  },

  async getTables(): Promise<TableDto[]> {
    return this.getList();
  },

  async get(id: string): Promise<TableDto> {
    const { data } = await apiClient.get<TableDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateTableDto): Promise<TableDto> {
    const { data } = await apiClient.post<TableDto>(ENDPOINT, input);
    return data;
  },

  async addTable(input: CreateTableDto): Promise<TableDto> {
    return this.create(input);
  },

  async update(id: string, input: UpdateTableDto): Promise<TableDto> {
    const { data } = await apiClient.put<TableDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async updateTable(id: string, input: UpdateTableDto): Promise<TableDto> {
    return this.update(id, input);
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async deleteTable(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default tableService;
