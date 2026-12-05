import apiClient from "../../apiClient";

export interface PermissionGrantDto {
  name: string;
  displayName: string;
  parentName?: string;
  isGranted: boolean;
  allowedProviders?: string[];
}

export interface PermissionGroupDto {
  name: string;
  displayName: string;
  permissions: PermissionGrantDto[];
}

export interface PermissionsDto {
  entityDisplayName: string;
  groups: PermissionGroupDto[];
}

export const permissionManagementService = {
  async getPermissions(
    providerName: string,
    providerKey: string,
  ): Promise<PermissionsDto> {
    const { data } = await apiClient.get<PermissionsDto>(
      "/permission-management/permissions",
      {
        params: { providerName, providerKey },
      },
    );
    return data;
  },

  async updatePermissions(
    providerName: string,
    providerKey: string,
    permissions: PermissionGrantDto[],
  ): Promise<void> {
    await apiClient.put(
      "/permission-management/permissions",
      {
        permissions: permissions.map((permission) => ({
          name: permission.name,
          isGranted: permission.isGranted,
        })),
      },
      { params: { providerName, providerKey } },
    );
  },
};

export default permissionManagementService;
