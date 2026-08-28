export const tenantManagementQueryKeys = {
  all: ["tenant-management"] as const,
  lists: () => [...tenantManagementQueryKeys.all, "list"] as const,
  list: (filters: object = {}) =>
    [...tenantManagementQueryKeys.lists(), filters] as const,
  details: () => [...tenantManagementQueryKeys.all, "detail"] as const,
  detail: (tenantId: string) =>
    [...tenantManagementQueryKeys.details(), tenantId] as const,
  features: (tenantId: string) =>
    [...tenantManagementQueryKeys.detail(tenantId), "features"] as const,
  domains: (tenantId: string) =>
    [...tenantManagementQueryKeys.detail(tenantId), "domains"] as const,
};
