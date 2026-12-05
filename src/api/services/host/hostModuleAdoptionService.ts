import apiClient from "../../apiClient";

const HOST_MODULE_ADOPTION_ENDPOINT = "/app/host-module-adoption";

export interface ModuleAdoptionItemDto {
  featureName: string;
  displayName: string;
  isEnabled: boolean;
}

export interface TenantModuleAdoptionDto {
  tenantId: string;
  tenantName: string;
  modules: ModuleAdoptionItemDto[];
}

export const hostModuleAdoptionService = {
  async getList(): Promise<TenantModuleAdoptionDto[]> {
    const { data } = await apiClient.get<TenantModuleAdoptionDto[]>(
      HOST_MODULE_ADOPTION_ENDPOINT,
    );
    return data;
  },
};

export default hostModuleAdoptionService;
