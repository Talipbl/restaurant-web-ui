import { describe, expect, it } from "vitest";
import { ROUTE_REGISTRY } from "../navigation";

describe("administration route metadata", () => {
  it("protects every identity and organization-unit route", () => {
    expect(ROUTE_REGISTRY["/admin/users"].requiredPermission).toBe(
      "AbpIdentity.Users",
    );
    expect(ROUTE_REGISTRY["/admin/roles"].requiredPermission).toBe(
      "AbpIdentity.Roles",
    );
    expect(ROUTE_REGISTRY["/admin/organization-units"].requiredPermission).toBe(
      "Shared.OrganizationUnits.View",
    );
  });

  it("keeps the administration overview as the parent of management pages", () => {
    expect(ROUTE_REGISTRY["/admin/users"].parentPath).toBe("/admin");
    expect(ROUTE_REGISTRY["/admin/roles"].parentPath).toBe("/admin");
    expect(ROUTE_REGISTRY["/admin/organization-units"].parentPath).toBe(
      "/admin",
    );
  });
});
