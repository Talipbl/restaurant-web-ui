import apiClient from '../../apiClient';
import type { CampaignDiscountType, MenuDaysOfWeek, SalesChannel } from '../../models/commerce';

export interface CampaignDto {
  id: string;
  name: string;
  code: string;
  discountType: CampaignDiscountType;
  discountValue: number;
  startTime?: string | null;
  endTime?: string | null;
  applicableDays: MenuDaysOfWeek;
  validFrom?: string | null;
  validTo?: string | null;
  isActive: boolean;
  displayOrder: number;
  organizationUnitIds: string[];
  salesChannels: SalesChannel[];
  productVariantIds: string[];
  categoryIds: string[];
  menuIds: string[];
}

export interface CreateOrUpdateCampaignDto {
  name: string;
  code: string;
  discountType?: CampaignDiscountType;
  discountValue: number;
  startTime?: string | null;
  endTime?: string | null;
  applicableDays?: MenuDaysOfWeek;
  validFrom?: string | null;
  validTo?: string | null;
  displayOrder?: number;
  organizationUnitIds?: string[];
  salesChannels?: SalesChannel[];
  productVariantIds?: string[];
  categoryIds?: string[];
  menuIds?: string[];
}

const ENDPOINT = '/campaigns';

export const campaignService = {
  async getList(): Promise<CampaignDto[]> { const { data } = await apiClient.get<CampaignDto[]>(ENDPOINT); return data; },
  async get(id: string): Promise<CampaignDto> { const { data } = await apiClient.get<CampaignDto>(`${ENDPOINT}/${id}`); return data; },
  async create(input: CreateOrUpdateCampaignDto): Promise<CampaignDto> { const { data } = await apiClient.post<CampaignDto>(ENDPOINT, input); return data; },
  async update(id: string, input: CreateOrUpdateCampaignDto): Promise<CampaignDto> { const { data } = await apiClient.put<CampaignDto>(`${ENDPOINT}/${id}`, input); return data; },
  async delete(id: string): Promise<void> { await apiClient.delete(`${ENDPOINT}/${id}`); },
  async activate(id: string): Promise<CampaignDto> { const { data } = await apiClient.post<CampaignDto>(`${ENDPOINT}/${id}/activate`); return data; },
  async deactivate(id: string): Promise<CampaignDto> { const { data } = await apiClient.post<CampaignDto>(`${ENDPOINT}/${id}/deactivate`); return data; },
};

export default campaignService;
