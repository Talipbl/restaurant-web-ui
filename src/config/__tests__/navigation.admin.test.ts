import { describe, expect, it } from "vitest";
import { HOST_PERMISSIONS } from "../../auth/hostAuthorization";
import {
  NAVIGATION_MODULES,
  ROUTE_REGISTRY,
  getRouteMeta,
  isVisibleToAudience,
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
      audience: "host",
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
    expect(hostModule?.subItems?.[0]).toMatchObject({
      path: "/admin/tenants",
      audience: "host",
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
  });

  it("protects list and dynamic tenant detail metadata", () => {
    expect(ROUTE_REGISTRY["/admin/tenants"]).toMatchObject({
      audience: "host",
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
    expect(getRouteMeta("/admin/tenants/tenant-1")).toMatchObject({
      path: "/admin/tenants/$tenantId",
      audience: "host",
      requiredPermission: HOST_PERMISSIONS.tenants.default,
    });
  });
});

describe("host/tenant audience separation", () => {
  it("defaults every unmarked module to the tenant audience", () => {
    // Belirtilmemiş modüller varsayılan olarak yalnızca kiracıya görünür.
    const operationalModules = NAVIGATION_MODULES.filter(
      (module) => module.audience === undefined,
    );

    expect(operationalModules.length).toBeGreaterThan(0);
    for (const module of operationalModules) {
      expect(isVisibleToAudience(module.audience, true)).toBe(false);
      expect(isVisibleToAudience(module.audience, false)).toBe(true);
    }
  });

  it("hides restaurant operations from the host and host pages from tenants", () => {
    const visibleToHost = NAVIGATION_MODULES.filter((module) =>
      isVisibleToAudience(module.audience, true),
    ).map((module) => module.id);

    // Host yalnızca host alanını + ortak yönetimi görür.
    expect(visibleToHost).toEqual([
      "host-dashboard",
      "host-management",
      "host-reports",
      "host-branch-boxes",
      "host-branch-box-rollouts",
      "host-features",
      "host-settings",
      "admin",
    ]);

    const visibleToTenant = NAVIGATION_MODULES.filter((module) =>
      isVisibleToAudience(module.audience, false),
    ).map((module) => module.id);

    expect(visibleToTenant).toContain("pos-tables-module");
    expect(visibleToTenant).not.toContain("host-dashboard");
    expect(visibleToTenant).not.toContain("host-reports");
  });

  it("keeps user and role management available to both audiences", () => {
    const admin = NAVIGATION_MODULES.find((module) => module.id === "admin");
    const overview = admin?.subItems?.find((sub) => sub.id === "admin-overview");
    const users = admin?.subItems?.find((sub) => sub.id === "admin-users");
    const roles = admin?.subItems?.find((sub) => sub.id === "admin-roles");
    const organizationUnits = admin?.subItems?.find(
      (sub) => sub.id === "admin-organization-units",
    );

    expect(isVisibleToAudience(overview?.audience, true)).toBe(true);
    expect(isVisibleToAudience(users?.audience, true)).toBe(true);
    expect(isVisibleToAudience(roles?.audience, true)).toBe(true);
    // Organizasyon Birimi bir restoran/şube kavramıdır - host'ta görünmemeli.
    expect(isVisibleToAudience(organizationUnits?.audience, true)).toBe(false);
  });

  it("marks every host route in the registry as host audience", () => {
    for (const [path, meta] of Object.entries(ROUTE_REGISTRY)) {
      if (path.startsWith("/host")) {
        expect(meta.audience).toBe("host");
      }
    }
  });

  /**
   * Menü ile ROUTE_REGISTRY iki AYRI listedir; kitleyi yalnızca birinde işaretlemek sessiz bir
   * hataya yol açar: öğe menüde görünür ama requireAudienceGuard girişte geri atar (canlıda
   * "kullanıcı/rol sayfaları açılmıyor" olarak ortaya çıktı). Bu test o ayrışmayı kilitler.
   */
  it("keeps navigation audience in sync with the route registry", () => {
    const mismatches: string[] = [];

    const check = (path: string, navAudience: string | undefined) => {
      const meta = ROUTE_REGISTRY[path];
      if (!meta) return; // registry'de olmayan yollar bu testin konusu değil
      const navEffective = navAudience ?? "tenant";
      const metaEffective = meta.audience ?? "tenant";
      if (navEffective !== metaEffective) {
        mismatches.push(
          `${path}: menü="${navEffective}" ROUTE_REGISTRY="${metaEffective}"`,
        );
      }
    };

    for (const module of NAVIGATION_MODULES) {
      if (module.path) check(module.path, module.audience);
      for (const sub of module.subItems ?? []) {
        check(sub.path, sub.audience);
      }
    }

    expect(mismatches).toEqual([]);
  });
});
