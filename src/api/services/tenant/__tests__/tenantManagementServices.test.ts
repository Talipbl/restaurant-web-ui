import { beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "../../../apiClient";
import {
  getTenantDisplayName,
  tenantManagementService,
} from "../tenantManagementService";
import { featureManagementService } from "../featureManagementService";
import {
  TenantDomainStatus,
  tenantDomainService,
} from "../tenantDomainService";
import { tenantManagementQueryKeys } from "../tenantManagementQueryKeys";
import { tenantQuotaUsageService } from "../tenantQuotaUsageService";

vi.mock("../../../apiClient", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("tenant management API services", () => {
  beforeEach(() => vi.clearAllMocks());

  it("gets tenants with the ABP paged query contract", async () => {
    const response = { totalCount: 0, items: [] };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: response });

    await expect(
      tenantManagementService.getTenants({
        filter: "gusto",
        sorting: "name asc",
        skipCount: 20,
        maxResultCount: 20,
      }),
    ).resolves.toEqual(response);

    expect(apiClient.get).toHaveBeenCalledWith("/multi-tenancy/tenants", {
      params: {
        filter: "gusto",
        sorting: "name asc",
        skipCount: 20,
        maxResultCount: 20,
      },
    });
  });

  it("maps the friendly display name to the ABP extra property on create", async () => {
    const input = {
      name: "gusto-kadikoy",
      displayName: "Gusto Kadıköy",
      adminEmailAddress: "admin@gusto.test",
      adminPassword: "Secret123!",
    };
    const tenant = {
      id: "tenant-1",
      name: input.name,
      extraProperties: { DisplayName: input.displayName },
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: tenant });

    await expect(tenantManagementService.createTenant(input)).resolves.toEqual(
      tenant,
    );

    expect(apiClient.post).toHaveBeenCalledWith("/multi-tenancy/tenants", {
      name: "gusto-kadikoy",
      adminEmailAddress: "admin@gusto.test",
      adminPassword: "Secret123!",
      extraProperties: { DisplayName: "Gusto Kadıköy" },
    });
  });

  it("keeps concurrency information while updating a tenant", async () => {
    const tenant = {
      id: "tenant-1",
      name: "gusto-kadikoy",
      concurrencyStamp: "stamp-1",
      extraProperties: { DisplayName: "Gusto Restaurant" },
    };
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: tenant });

    await tenantManagementService.updateTenant("tenant-1", {
      name: "gusto-kadikoy",
      displayName: "Gusto Restaurant",
      concurrencyStamp: "stamp-1",
    });

    expect(apiClient.put).toHaveBeenCalledWith(
      "/multi-tenancy/tenants/tenant-1",
      {
        name: "gusto-kadikoy",
        concurrencyStamp: "stamp-1",
        extraProperties: { DisplayName: "Gusto Restaurant" },
      },
    );
  });

  it("uses the slug when a tenant has no display name", () => {
    expect(
      getTenantDisplayName({
        name: "gusto-kadikoy",
        extraProperties: {},
      }),
    ).toBe("gusto-kadikoy");
  });

  it("deletes a tenant through the standard tenant endpoint", async () => {
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: undefined });

    await tenantManagementService.deleteTenant("tenant-1");

    expect(apiClient.delete).toHaveBeenCalledWith(
      "/multi-tenancy/tenants/tenant-1",
    );
  });

  it("reads and updates features with the tenant provider contract", async () => {
    const result = { groups: [] };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: result });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: undefined });

    await expect(
      featureManagementService.getTenantFeatures("tenant-1"),
    ).resolves.toEqual(result);
    await featureManagementService.updateTenantFeatures("tenant-1", [
      { name: "Restaurant.Order", value: "true" },
    ]);

    const params = { providerName: "T", providerKey: "tenant-1" };
    expect(apiClient.get).toHaveBeenCalledWith(
      "/feature-management/features",
      { params },
    );
    expect(apiClient.put).toHaveBeenCalledWith(
      "/feature-management/features",
      {
        features: [{ name: "Restaurant.Order", value: "true" }],
      },
      { params },
    );
  });

  it("supports the complete tenant-domain command contract", async () => {
    const domain = {
      id: "domain-1",
      tenantId: "tenant-1",
      hostname: "app.gusto.test",
      isPrimary: false,
      status: TenantDomainStatus.Pending,
      creationTime: "2026-08-28T10:00:00Z",
      txtRecordName: "_restaurant-verify.app.gusto.test",
      txtRecordValue: "token",
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [domain] });
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce({ data: domain })
      .mockResolvedValueOnce({
        data: { domain, success: false, failureReason: "Record not found" },
      })
      .mockResolvedValueOnce({ data: { ...domain, isPrimary: true } });
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ data: undefined });

    await tenantDomainService.getDomains("tenant-1");
    await tenantDomainService.createDomain({
      tenantId: "tenant-1",
      hostname: "app.gusto.test",
    });
    await tenantDomainService.verifyDomain("domain-1");
    await tenantDomainService.setPrimaryDomain("domain-1");
    await tenantDomainService.deleteDomain("domain-1");

    expect(apiClient.get).toHaveBeenCalledWith("/shared/tenant-domains", {
      params: { tenantId: "tenant-1" },
    });
    expect(apiClient.post).toHaveBeenNthCalledWith(
      1,
      "/shared/tenant-domains",
      { tenantId: "tenant-1", hostname: "app.gusto.test" },
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/shared/tenant-domains/domain-1/verify",
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      3,
      "/shared/tenant-domains/domain-1/set-primary",
    );
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/shared/tenant-domains/domain-1",
    );
  });

  it("lists current quota usage through the host-only endpoint", async () => {
    const usage = [
      {
        tenantId: "tenant-1",
        tenantName: "gusto",
        quotas: [
          {
            featureName: "Restaurant.Quotas.MaxUsers",
            displayName: "Maksimum kullanıcı",
            currentCount: 4,
            limit: 5,
            isUnlimited: false,
            isAtLimit: false,
          },
        ],
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: usage });

    await expect(tenantQuotaUsageService.getList()).resolves.toEqual(usage);
    expect(apiClient.get).toHaveBeenCalledWith("/app/tenant-quota-usage");
  });

  it("propagates normalized API errors without replacing their metadata", async () => {
    const error = Object.assign(new Error("Hostname already exists"), {
      code: "Shared:TenantDomain:DuplicateHostname",
      status: 409,
    });
    vi.mocked(apiClient.post).mockRejectedValueOnce(error);

    await expect(
      tenantDomainService.createDomain({
        tenantId: "tenant-1",
        hostname: "app.gusto.test",
      }),
    ).rejects.toBe(error);
  });

  it("builds stable query keys for tenant-scoped resources", () => {
    expect(tenantManagementQueryKeys.detail("tenant-1")).toEqual([
      "tenant-management",
      "detail",
      "tenant-1",
    ]);
    expect(tenantManagementQueryKeys.features("tenant-1")).toEqual([
      "tenant-management",
      "detail",
      "tenant-1",
      "features",
    ]);
    expect(tenantManagementQueryKeys.domains("tenant-1")).toEqual([
      "tenant-management",
      "detail",
      "tenant-1",
      "domains",
    ]);
  });
});
