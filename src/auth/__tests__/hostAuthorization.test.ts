import { describe, expect, it, vi } from "vitest";
import {
  HOST_PERMISSIONS,
  canAccessHostTenantManagement,
  isHostUser,
} from "../hostAuthorization";

describe("host authorization", () => {
  it("recognizes only authenticated users without a tenant as host users", () => {
    expect(isHostUser({ isAuthenticated: true, id: "host-user" })).toBe(true);
    expect(
      isHostUser({
        isAuthenticated: true,
        id: "tenant-user",
        tenantId: "tenant-1",
      }),
    ).toBe(false);
    expect(isHostUser({ isAuthenticated: false })).toBe(false);
    expect(isHostUser({ isAuthenticated: true, tenantId: "" })).toBe(false);
  });

  it("requires the tenant-management permission for a host user", () => {
    const granted = vi.fn(
      (permission: string) => permission === HOST_PERMISSIONS.tenants.default,
    );

    expect(
      canAccessHostTenantManagement(
        { isAuthenticated: true, id: "host-user" },
        granted,
      ),
    ).toBe(true);
    expect(granted).toHaveBeenCalledWith(HOST_PERMISSIONS.tenants.default);
  });

  it("rejects tenant users even when the tenant-management policy is granted", () => {
    expect(
      canAccessHostTenantManagement(
        {
          isAuthenticated: true,
          id: "tenant-user",
          tenantId: "tenant-1",
        },
        () => true,
      ),
    ).toBe(false);
  });

  it("rejects host users without the tenant-management policy", () => {
    expect(
      canAccessHostTenantManagement(
        { isAuthenticated: true, id: "host-user" },
        () => false,
      ),
    ).toBe(false);
  });
});
