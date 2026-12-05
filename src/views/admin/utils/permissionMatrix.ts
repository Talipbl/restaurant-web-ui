import type { PermissionGroupDto } from "../../../api/services/identity/permissionManagementService";

export function getPermissionSnapshot(groups: PermissionGroupDto[]) {
  return groups
    .flatMap((group) => group.permissions)
    .map((permission) => `${permission.name}:${permission.isGranted}`)
    .sort()
    .join("|");
}

export function togglePermissionGroup(
  groups: PermissionGroupDto[],
  groupName: string,
) {
  return groups.map((group) => {
    if (group.name !== groupName) return group;

    const shouldGrant = group.permissions.some(
      (permission) => !permission.isGranted,
    );
    return {
      ...group,
      permissions: group.permissions.map((permission) => ({
        ...permission,
        isGranted: shouldGrant,
      })),
    };
  });
}

export function filterPermissionGroups(
  groups: PermissionGroupDto[],
  query: string,
) {
  const normalizedQuery = query.trim().toLocaleLowerCase("tr");
  if (!normalizedQuery) return groups;

  return groups
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter(
        (permission) =>
          group.displayName.toLocaleLowerCase("tr").includes(normalizedQuery) ||
          permission.displayName
            .toLocaleLowerCase("tr")
            .includes(normalizedQuery) ||
          permission.name.toLocaleLowerCase("tr").includes(normalizedQuery),
      ),
    }))
    .filter((group) => group.permissions.length > 0);
}
