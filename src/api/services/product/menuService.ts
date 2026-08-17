import apiClient from '../../apiClient';
import type { MenuDaysOfWeek, SalesChannel } from '../../models/commerce';

export interface MenuItemDto {
  productVariantId: string;
  productVariantName: string;
  displayOrder: number;
}

export interface MenuDto {
  id: string;
  name: string;
  code: string;
  startTime?: string | null;
  endTime?: string | null;
  applicableDays: MenuDaysOfWeek;
  isActive: boolean;
  displayOrder: number;
  organizationUnitIds: string[];
  salesChannels: SalesChannel[];
  items: MenuItemDto[];
}

export interface CreateOrUpdateMenuDto {
  name: string;
  code: string;
  startTime?: string | null;
  endTime?: string | null;
  applicableDays?: MenuDaysOfWeek;
  displayOrder?: number;
  organizationUnitIds?: string[];
  salesChannels?: SalesChannel[];
  productVariantIds?: string[];
}

const ENDPOINT = '/menus';

export const menuService = {
  async getList(): Promise<MenuDto[]> { const { data } = await apiClient.get<MenuDto[]>(ENDPOINT); return data; },
  async get(id: string): Promise<MenuDto> { const { data } = await apiClient.get<MenuDto>(`${ENDPOINT}/${id}`); return data; },
  async create(input: CreateOrUpdateMenuDto): Promise<MenuDto> { const { data } = await apiClient.post<MenuDto>(ENDPOINT, input); return data; },
  async update(id: string, input: CreateOrUpdateMenuDto): Promise<MenuDto> { const { data } = await apiClient.put<MenuDto>(`${ENDPOINT}/${id}`, input); return data; },
  async delete(id: string): Promise<void> { await apiClient.delete(`${ENDPOINT}/${id}`); },
  async activate(id: string): Promise<MenuDto> { const { data } = await apiClient.post<MenuDto>(`${ENDPOINT}/${id}/activate`); return data; },
  async deactivate(id: string): Promise<MenuDto> { const { data } = await apiClient.post<MenuDto>(`${ENDPOINT}/${id}/deactivate`); return data; },
};

export default menuService;
