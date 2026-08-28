import apiClient from "../../apiClient";

const TENANT_QUOTA_USAGE_ENDPOINT = "/app/tenant-quota-usage";

export interface QuotaUsageItemDto {
  featureName: string;
  displayName: string;
  currentCount: number;
  limit: number;
  isUnlimited: boolean;
  isAtLimit: boolean;
}

export interface TenantQuotaUsageDto {
  tenantId: string;
  tenantName: string;
  quotas: QuotaUsageItemDto[];
}

export const tenantQuotaUsageService = {
  async getList(): Promise<TenantQuotaUsageDto[]> {
    const { data } = await apiClient.get<TenantQuotaUsageDto[]>(
      TENANT_QUOTA_USAGE_ENDPOINT,
    );
    return data;
  },
};

export default tenantQuotaUsageService;
