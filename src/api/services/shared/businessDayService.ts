import apiClient from '../../apiClient';
import type { PagedResultDto } from './pagedResultDto';

export enum BusinessDayStatus {
  Open = 1,
  Closed = 2,
}

export interface BusinessDayDto {
  id: string;
  organizationUnitId: string;
  businessDate: string;
  status: BusinessDayStatus | number;
  openedAt: string;
  openedByUserId: string;
  openedByUserName?: string | null;
  closedAt?: string | null;
  closedByUserId?: string | null;
  closedByUserName?: string | null;
}

export interface BranchDaySettingsDto {
  organizationUnitId: string;
  dayStartHour: number;
}

export interface UpdateBranchDaySettingsDto {
  dayStartHour: number;
}

export interface GetBusinessDayListInput {
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
}

const ENDPOINT = '/shared/business-days';

export const businessDayService = {
  async getCurrent(): Promise<BusinessDayDto | null> {
    const { data } = await apiClient.get<BusinessDayDto | null>(`${ENDPOINT}/current`);
    return data ?? null;
  },

  async getList(input: GetBusinessDayListInput = {}): Promise<PagedResultDto<BusinessDayDto>> {
    const { data } = await apiClient.get<PagedResultDto<BusinessDayDto>>(ENDPOINT, {
      params: {
        skipCount: input.skipCount ?? 0,
        maxResultCount: input.maxResultCount ?? 20,
        sorting: input.sorting,
      },
    });
    return data ?? { totalCount: 0, items: [] };
  },

  async open(): Promise<BusinessDayDto> {
    const { data } = await apiClient.post<BusinessDayDto>(`${ENDPOINT}/open`);
    return data;
  },

  async close(): Promise<BusinessDayDto> {
    const { data } = await apiClient.post<BusinessDayDto>(`${ENDPOINT}/close`);
    return data;
  },

  async getSettings(): Promise<BranchDaySettingsDto> {
    const { data } = await apiClient.get<BranchDaySettingsDto>(`${ENDPOINT}/settings`);
    return data;
  },

  async updateSettings(input: UpdateBranchDaySettingsDto): Promise<BranchDaySettingsDto> {
    const { data } = await apiClient.put<BranchDaySettingsDto>(`${ENDPOINT}/settings`, input);
    return data;
  },
};

export default businessDayService;
