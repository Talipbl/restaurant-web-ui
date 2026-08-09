/**
 * Tedarikçi (Supplier) API Servis Katmanı
 * Exact client-proxy endpoint: /api/inventory/suppliers
 */

import apiClient from '../apiClient';

export interface SupplierDto {
  id: string;
  code?: string;
  title: string;
  taxOffice?: string;
  taxNumber?: string;
  identityNumber?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  isActive: boolean;
  creationTime?: string;
}

export interface CreateSupplierDto {
  code?: string;
  title: string;
  taxOffice?: string;
  taxNumber?: string;
  identityNumber?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface UpdateSupplierDto {
  title: string;
  taxOffice?: string;
  taxNumber?: string;
  identityNumber?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface GetSupplierListInput {
  filter?: string;
  code?: string;
  title?: string;
  identityNumber?: string;
  isActive?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/suppliers';

export const supplierService = {
  async getList(input?: GetSupplierListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: SupplierDto[] }>(ENDPOINT, {
      params: {
        filter: input?.filter,
        code: input?.code,
        title: input?.title,
        identityNumber: input?.identityNumber,
        isActive: input?.isActive,
        sorting: input?.sorting ?? 'title asc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 100,
      },
    });
    return data;
  },

  async get(id: string): Promise<SupplierDto> {
    const { data } = await apiClient.get<SupplierDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  async getLookup(): Promise<Array<{ id: string; title: string }>> {
    const { data } = await apiClient.get<Array<{ id: string; title: string }>>(`${ENDPOINT}/lookup`);
    return data;
  },

  async create(input: CreateSupplierDto): Promise<SupplierDto> {
    const { data } = await apiClient.post<SupplierDto>(ENDPOINT, input);
    return data;
  },

  async update(id: string, input: UpdateSupplierDto): Promise<SupplierDto> {
    const { data } = await apiClient.put<SupplierDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },

  async activate(id: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/${id}/activate`);
  },

  async deactivate(id: string): Promise<void> {
    await apiClient.post(`${ENDPOINT}/${id}/deactivate`);
  },
};

export default supplierService;
