import { describe, expect, it } from "vitest";
import type { PermissionGroupDto } from "../../../../api/services/identity/permissionManagementService";
import {
  filterPermissionGroups,
  getPermissionSnapshot,
  togglePermissionGroup,
} from "../permissionMatrix";

const groups: PermissionGroupDto[] = [
  {
    name: "Shared",
    displayName: "Paylaşılan",
    permissions: [
      {
        name: "Shared.OrganizationUnits.View",
        displayName: "Görüntüle",
        isGranted: true,
      },
      {
        name: "Shared.OrganizationUnits.ManageUsers",
        displayName: "Üyeleri yönet",
        isGranted: false,
      },
    ],
  },
];

describe("permissionMatrix", () => {
  it("creates an order-independent snapshot for dirty-state detection", () => {
    expect(getPermissionSnapshot(groups)).toBe(
      "Shared.OrganizationUnits.ManageUsers:false|Shared.OrganizationUnits.View:true",
    );
  });

  it("grants every permission first, then removes every permission", () => {
    const granted = togglePermissionGroup(groups, "Shared");
    expect(
      granted[0].permissions.every((permission) => permission.isGranted),
    ).toBe(true);

    const revoked = togglePermissionGroup(granted, "Shared");
    expect(
      revoked[0].permissions.every((permission) => !permission.isGranted),
    ).toBe(true);
  });

  it("filters permissions by display name and keeps matching groups", () => {
    expect(filterPermissionGroups(groups, "üyeleri")).toEqual([
      {
        ...groups[0],
        permissions: [groups[0].permissions[1]],
      },
    ]);
  });
});
