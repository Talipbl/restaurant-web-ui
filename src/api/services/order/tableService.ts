/**
 * Masa (Table) API Servis Katmanı
 * Exact client-proxy endpoint: /api/order/tables
 */

import apiClient from '../../apiClient';

export interface TableDto {
  id: string;
  number: string;
  tableNumber?: string; // Geriye uyumluluk için alias
  zone?: string | null;
  isOccupied: boolean;
  organizationUnitId?: string;
  creationTime?: string;
  activeOrderId?: string;
  activeOrderTotalAmount?: number;
  capacity?: number;
}

export interface GetTableListDto {
  filter?: string;
  isOccupied?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface CreateTableDto {
  number: string;
  tableNumber?: string; // Geriye uyumluluk için alias
  zone?: string | null;
  capacity?: number;
}

export interface UpdateTableDto {
  number: string;
  tableNumber?: string; // Geriye uyumluluk için alias
  zone?: string | null;
  capacity?: number;
}

export interface PagedTableResultDto {
  totalCount: number;
  items: TableDto[];
}

const ENDPOINT = '/order/tables';

function normalizeTable(t: any): TableDto {
  if (!t) return t;
  const num = t.number || t.Number || t.tableNumber || t.TableNumber || '';
  const zoneVal = t.zone ?? t.Zone ?? null;
  return {
    ...t,
    id: t.id || t.Id,
    number: num,
    tableNumber: num,
    zone: zoneVal ? String(zoneVal).trim() : null,
    isOccupied: Boolean(t.isOccupied ?? t.IsOccupied ?? false),
    organizationUnitId: t.organizationUnitId || t.OrganizationUnitId,
    creationTime: t.creationTime || t.CreationTime,
    activeOrderId: t.activeOrderId || t.ActiveOrderId,
    activeOrderTotalAmount: t.activeOrderTotalAmount ?? t.ActiveOrderTotalAmount,
    capacity: t.capacity ?? t.Capacity ?? 4,
  };
}

export const tableService = {
  async getList(input?: GetTableListDto): Promise<TableDto[]> {
    const { data } = await apiClient.get<any>(ENDPOINT, {
      params: {
        filter: input?.filter || undefined,
        isOccupied: typeof input?.isOccupied === 'boolean' ? input.isOccupied : undefined,
        sorting: input?.sorting || undefined,
        skipCount: input?.skipCount,
        maxResultCount: input?.maxResultCount ?? 500,
      },
    });

    let rawList: any[] = [];
    if (Array.isArray(data)) {
      rawList = data;
    } else if (data && Array.isArray(data.items)) {
      rawList = data.items;
    }

    return rawList.map(normalizeTable);
  },

  async getPagedList(input?: GetTableListDto): Promise<PagedTableResultDto> {
    const { data } = await apiClient.get<any>(ENDPOINT, {
      params: {
        filter: input?.filter || undefined,
        isOccupied: typeof input?.isOccupied === 'boolean' ? input.isOccupied : undefined,
        sorting: input?.sorting || undefined,
        skipCount: input?.skipCount,
        maxResultCount: input?.maxResultCount ?? 500,
      },
    });

    if (Array.isArray(data)) {
      return {
        totalCount: data.length,
        items: data.map(normalizeTable),
      };
    }

    return {
      totalCount: data?.totalCount ?? 0,
      items: (data?.items || []).map(normalizeTable),
    };
  },

  async getTables(input?: GetTableListDto): Promise<TableDto[]> {
    return this.getList(input);
  },

  async get(id: string): Promise<TableDto> {
    const { data } = await apiClient.get<any>(`${ENDPOINT}/${id}`);
    return normalizeTable(data);
  },

  async create(input: CreateTableDto): Promise<TableDto> {
    const num = input.number || input.tableNumber || '';
    const zone = input.zone != null && input.zone.trim() ? input.zone.trim() : undefined;
    const payload: { number: string; zone?: string } = { number: num };
    if (zone !== undefined) {
      payload.zone = zone;
    }
    const { data } = await apiClient.post<any>(ENDPOINT, payload);
    return normalizeTable(data);
  },

  async addTable(input: CreateTableDto): Promise<TableDto> {
    return this.create(input);
  },

  async update(id: string, input: UpdateTableDto): Promise<TableDto> {
    const num = input.number || input.tableNumber || '';
    const zone = input.zone != null && input.zone.trim() ? input.zone.trim() : undefined;
    const payload: { number: string; zone?: string | null } = {
      number: num,
      zone: zone !== undefined ? zone : null,
    };
    const { data } = await apiClient.put<any>(`${ENDPOINT}/${id}`, payload);
    return normalizeTable(data);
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
