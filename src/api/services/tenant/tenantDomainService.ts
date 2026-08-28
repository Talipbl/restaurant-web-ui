import apiClient from "../../apiClient";

const TENANT_DOMAINS_ENDPOINT = "/shared/tenant-domains";

export enum TenantDomainStatus {
  Pending = 1,
  Verified = 2,
  Failed = 3,
  Disabled = 4,
}

export interface TenantDomainDto {
  id: string;
  tenantId: string;
  hostname: string;
  isPrimary: boolean;
  status: TenantDomainStatus;
  verifiedAt?: string | null;
  lastCheckedAt?: string | null;
  creationTime: string;
  txtRecordName: string;
  txtRecordValue: string;
}

export interface CreateTenantDomainInput {
  tenantId: string;
  hostname: string;
}

export interface VerifyTenantDomainResultDto {
  domain: TenantDomainDto;
  success: boolean;
  failureReason?: string | null;
}

export const tenantDomainService = {
  async getDomains(tenantId: string): Promise<TenantDomainDto[]> {
    const { data } = await apiClient.get<TenantDomainDto[]>(
      TENANT_DOMAINS_ENDPOINT,
      { params: { tenantId } },
    );
    return data;
  },

  async createDomain(
    input: CreateTenantDomainInput,
  ): Promise<TenantDomainDto> {
    const { data } = await apiClient.post<TenantDomainDto>(
      TENANT_DOMAINS_ENDPOINT,
      input,
    );
    return data;
  },

  async verifyDomain(id: string): Promise<VerifyTenantDomainResultDto> {
    const { data } = await apiClient.post<VerifyTenantDomainResultDto>(
      `${TENANT_DOMAINS_ENDPOINT}/${id}/verify`,
    );
    return data;
  },

  async setPrimaryDomain(id: string): Promise<TenantDomainDto> {
    const { data } = await apiClient.post<TenantDomainDto>(
      `${TENANT_DOMAINS_ENDPOINT}/${id}/set-primary`,
    );
    return data;
  },

  async deleteDomain(id: string): Promise<void> {
    await apiClient.delete(`${TENANT_DOMAINS_ENDPOINT}/${id}`);
  },
};

export default tenantDomainService;
