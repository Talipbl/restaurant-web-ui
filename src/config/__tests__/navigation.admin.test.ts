import { describe, expect, it } from "vitest";
import { HOST_PERMISSIONS } from "../../auth/hostAuthorization";
import {
  NAVIGATION_MODULES,
  ROUTE_REGISTRY,
  getRouteMeta,
} from "../navigation";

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

  it("registers host tenant management as a host-only permission-scoped module", () => {
    const hostModule = NAVIGATION_MODULES.find(
      (module) => module.id === "host-management",
    );

    expect(hostModule).toMatchObject({
      path: "/admin/tenants",
      hostOnly: true,
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
    expect(hostModule?.subItems?.[0]).toMatchObject({
      path: "/admin/tenants",
      hostOnly: true,
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
  });

  it("protects list and dynamic tenant detail metadata", () => {
    expect(ROUTE_REGISTRY["/admin/tenants"]).toMatchObject({
      hostOnly: true,
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
    expect(getRouteMeta("/admin/tenants/tenant-1")).toMatchObject({
      path: "/admin/tenants/$tenantId",
      hostOnly: true,
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
  });
});
