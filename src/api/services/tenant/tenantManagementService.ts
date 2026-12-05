import apiClient from "../../apiClient";
import type { PagedResultDto } from "../shared/pagedResultDto";

const TENANTS_ENDPOINT = "/multi-tenancy/tenants";

export const TENANT_DISPLAY_NAME_PROPERTY = "DisplayName" as const;

export type TenantExtraProperties = Record<string, unknown> & {
  DisplayName?: string;
};

export interface TenantDto {
  id: string;
  name: string;
  extraProperties: TenantExtraProperties;
  creationTime?: string;
  concurrencyStamp?: string;
}

export interface TenantListInput {
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface CreateTenantInput {
  name: string;
  displayName: string;
  adminEmailAddress: string;
  adminPassword: string;
}

export interface UpdateTenantInput {
  name: string;
  displayName: string;
  concurrencyStamp?: string;
}

interface TenantCreateDto {
  name: string;
  adminEmailAddress: string;
  adminPassword: string;
  extraProperties: TenantExtraProperties;
}

interface TenantUpdateDto {
  name: string;
  concurrencyStamp?: string;
  extraProperties: TenantExtraProperties;
}

export function getTenantDisplayName(tenant?: Pick<TenantDto, "name" | "extraProperties"> | null): string {
  if (!tenant) return "";
  const displayName = tenant.extraProperties?.[TENANT_DISPLAY_NAME_PROPERTY];
  return typeof displayName === "string" && displayName.trim()
    ? displayName
    : (tenant.name || "");
}

function toCreateDto(input: CreateTenantInput): TenantCreateDto {
  return {
    name: input.name,
    adminEmailAddress: input.adminEmailAddress,
    adminPassword: input.adminPassword,
    extraProperties: {
      [TENANT_DISPLAY_NAME_PROPERTY]: input.displayName,
    },
  };
}

function toUpdateDto(input: UpdateTenantInput): TenantUpdateDto {
  return {
    name: input.name,
    concurrencyStamp: input.concurrencyStamp,
    extraProperties: {
      [TENANT_DISPLAY_NAME_PROPERTY]: input.displayName,
    },
  };
}

export const tenantManagementService = {
  async getTenants(
    input: TenantListInput = {},
  ): Promise<PagedResultDto<TenantDto>> {
    const { data } = await apiClient.get<PagedResultDto<TenantDto>>(
      TENANTS_ENDPOINT,
      { params: input },
    );
    return data;
  },

  async getTenant(id: string): Promise<TenantDto> {
    const { data } = await apiClient.get<TenantDto>(
      `${TENANTS_ENDPOINT}/${id}`,
    );
    return data;
  },

  async createTenant(input: CreateTenantInput): Promise<TenantDto> {
    const { data } = await apiClient.post<TenantDto>(
      TENANTS_ENDPOINT,
      toCreateDto(input),
    );
    return data;
  },

  async updateTenant(
    id: string,
    input: UpdateTenantInput,
  ): Promise<TenantDto> {
    const { data } = await apiClient.put<TenantDto>(
      `${TENANTS_ENDPOINT}/${id}`,
      toUpdateDto(input),
    );
    return data;
  },

  async deleteTenant(id: string): Promise<void> {
    await apiClient.delete(`${TENANTS_ENDPOINT}/${id}`);
  },
};

export default tenantManagementService;
