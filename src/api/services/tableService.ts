/**
 * Masa Yönetimi (Table) API Servis Katmanı
 * ABP Endpoint: /api/app/tables
 */

import apiClient from '../apiClient';

export interface TableDto {
  id: string;
  organizationUnitId: string;
  number: string;
  isOccupied: boolean;
}

export interface CreateTableDto {
  number: string;
}

export interface UpdateTableDto {
  number: string;
}

export interface GetTableListInput {
  isOccupied?: boolean;
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/order/tables';

export const tableService = {
  /** Masa listesini getir */
  async getList(input?: GetTableListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: TableDto[] }>(ENDPOINT, {
      params: {
        isOccupied: input?.isOccupied,
        filter: input?.filter,
        sorting: input?.sorting ?? 'number',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  /** Tek masa getir */
  async get(id: string): Promise<TableDto> {
    const { data } = await apiClient.get<TableDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Yeni masa ekle */
  async create(input: CreateTableDto): Promise<TableDto> {
    const { data } = await apiClient.post<TableDto>(ENDPOINT, input);
    return data;
  },

  /** Masa numarası güncelle */
  async update(id: string, input: UpdateTableDto): Promise<TableDto> {
    const { data } = await apiClient.put<TableDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  /** Masa sil */
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
};

export default tableService;
