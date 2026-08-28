import apiClient from "../../apiClient";

const FEATURES_ENDPOINT = "/feature-management/features";

export const TENANT_FEATURE_PROVIDER = "T" as const;
export const TENANT_FEATURE_NAMES = {
  order: "Restaurant.Order",
  inventory: "Restaurant.Inventory",
  procurement: "Restaurant.Inventory.Procurement",
  recipe: "Restaurant.Recipe",
  maxUsers: "Restaurant.Quotas.MaxUsers",
  maxOrganizationUnits: "Restaurant.Quotas.MaxOrganizationUnits",
  maxProducts: "Restaurant.Quotas.MaxProducts",
} as const;

export const UNLIMITED_QUOTA_VALUE = "-1" as const;

export interface FeatureValueTypeDto {
  name?: string;
  properties?: Record<string, unknown>;
  validator?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface FeatureDto {
  name: string;
  displayName: string;
  value: string;
  description?: string | null;
  parentName?: string | null;
  depth?: number;
  valueType?: FeatureValueTypeDto | null;
}

export interface FeatureGroupDto {
  name: string;
  displayName: string;
  features: FeatureDto[];
}

export interface FeatureListResultDto {
  groups: FeatureGroupDto[];
}

export interface UpdateFeatureDto {
  name: string;
  value: string;
}

interface UpdateFeaturesDto {
  features: UpdateFeatureDto[];
}

const tenantProviderParams = (tenantId: string) => ({
  providerName: TENANT_FEATURE_PROVIDER,
  providerKey: tenantId,
});

export const featureManagementService = {
  async getTenantFeatures(tenantId: string): Promise<FeatureListResultDto> {
    const { data } = await apiClient.get<FeatureListResultDto>(
      FEATURES_ENDPOINT,
      { params: tenantProviderParams(tenantId) },
    );
    return data;
  },

  async updateTenantFeatures(
    tenantId: string,
    features: UpdateFeatureDto[],
  ): Promise<void> {
    const input: UpdateFeaturesDto = { features };
    await apiClient.put(FEATURES_ENDPOINT, input, {
      params: tenantProviderParams(tenantId),
    });
  },

  /**
   * DİKKAT - host için sağlayıcı adı "H" DEĞİL, "T"dir (providerKey verilmeden).
   *
   * ABP'nin FeatureAppService.CheckProviderPolicy'si host'u TAM OLARAK şöyle tanır:
   *   providerName == "T" && CurrentTenant.Id == null && providerKey == null
   *       -> "FeatureManagement.ManageHostFeatures" politikası
   * "H" diye kayıtlı bir sağlayıcı YOKTUR; gönderilirse sunucu
   * "No policy defined ... for the provider 'H'" diye exception fırlatır (canlıda doğrulandı).
   *
   * Bu, REST-261'de HostBypassFeatureChecker yazılırken bulunan davranışın aynısıdır: ABP host'u
   * ayrı bir sağlayıcı olarak değil, ProviderKey'i null olan bir "kiracı" olarak ele alır.
   */
  async getHostFeatures(): Promise<FeatureListResultDto> {
    const { data } = await apiClient.get<FeatureListResultDto>(
      FEATURES_ENDPOINT,
      { params: { providerName: TENANT_FEATURE_PROVIDER } },
    );
    return data;
  },

  async updateHostFeatures(features: UpdateFeatureDto[]): Promise<void> {
    const input: UpdateFeaturesDto = { features };
    await apiClient.put(FEATURES_ENDPOINT, input, {
      params: { providerName: TENANT_FEATURE_PROVIDER },
    });
  },
};

export default featureManagementService;
