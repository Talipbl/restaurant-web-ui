import type { CurrentUser } from "../types/abp";

export const HOST_PERMISSIONS = {
  tenants: {
    default: "AbpTenantManagement.Tenants",
    create: "AbpTenantManagement.Tenants.Create",
    update: "AbpTenantManagement.Tenants.Update",
    delete: "AbpTenantManagement.Tenants.Delete",
    manageFeatures: "AbpTenantManagement.Tenants.ManageFeatures",
    manageConnectionStrings:
      "AbpTenantManagement.Tenants.ManageConnectionStrings",
  },
  features: {
    manageHostFeatures: "FeatureManagement.ManageHostFeatures",
  },
  tenantDomains: {
    default: "Shared.TenantDomains",
    create: "Shared.TenantDomains.Create",
    delete: "Shared.TenantDomains.Delete",
  },
  tenantQuotas: {
    default: "Web.TenantQuotas",
  },
  branchBoxes: {
    default: "Devices.Host.BranchBoxes",
    create: "Devices.Host.BranchBoxes.Create",
    update: "Devices.Host.BranchBoxes.Update",
    manageCredentials: "Devices.Host.BranchBoxes.ManageCredentials",
    prepare: "Devices.Host.BranchBoxes.Prepare",
    activate: "Devices.Host.BranchBoxes.Activate",
    revoke: "Devices.Host.BranchBoxes.Revoke",
    emergencyRevoke: "Devices.Host.BranchBoxes.EmergencyRevoke",
    completeRecovery: "Devices.Host.BranchBoxes.CompleteRecovery",
    abortCutover: "Devices.Host.BranchBoxes.AbortCutover",
  },
  branchBoxRollouts: {
    default: "Devices.Host.BranchBoxRollouts",
    manageReleases: "Devices.Host.BranchBoxRollouts.ManageReleases",
    managePlans: "Devices.Host.BranchBoxRollouts.ManagePlans",
    assignBoxes: "Devices.Host.BranchBoxRollouts.AssignBoxes",
  },
  settings: {
    emailing: "SettingManagement.Emailing",
    timeZone: "SettingManagement.TimeZone",
  },
} as const;

export type PermissionChecker = (permission: string) => boolean;

export function isHostUser(user: CurrentUser | null | undefined): boolean {
  return Boolean(user?.isAuthenticated) && user?.tenantId == null;
}

export function canAccessHostTenantManagement(
  user: CurrentUser | null | undefined,
  isGranted: PermissionChecker,
): boolean {
  return isHostUser(user) && isGranted(HOST_PERMISSIONS.tenants.default);
}
