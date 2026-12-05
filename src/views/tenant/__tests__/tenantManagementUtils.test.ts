import { describe, expect, it } from "vitest";
import {
  TenantDomainStatus,
  type TenantDomainDto,
} from "../../../api/services/tenant";
import {
  buildDefaultTenantAddress,
  buildDefaultTenantUrl,
  isValidTenantHostname,
  isValidTenantSlug,
  normalizeTenantHostname,
  selectRepresentativeDomain,
  suggestTenantSlug,
} from "../tenantManagementUtils";

const domain = (
  id: string,
  status: TenantDomainStatus,
  isPrimary = false,
): TenantDomainDto => ({
  id,
  tenantId: "tenant-1",
  hostname: `${id}.example.com`,
  isPrimary,
  status,
  creationTime: "2026-08-28T10:00:00Z",
  txtRecordName: "_verify",
  txtRecordValue: "token",
});

describe("tenant management utilities", () => {
  it("creates an editable DNS-safe slug suggestion", () => {
    expect(suggestTenantSlug("  Şık Öğün & İçecek  ")).toBe(
      "sik-ogun-icecek",
    );
    expect(isValidTenantSlug("sik-ogun-icecek")).toBe(true);
    expect(isValidTenantSlug("Invalid Slug")).toBe(false);
  });

  it("normalizes and validates fully qualified tenant hostnames", () => {
    expect(normalizeTenantHostname(" HTTPS://App.Example.COM/path ")).toBe(
      "app.example.com",
    );
    expect(isValidTenantHostname("app.example.com")).toBe(true);
    expect(isValidTenantHostname("localhost")).toBe(false);
    expect(isValidTenantHostname("bad_label.example.com")).toBe(false);
  });

  it("prefers the primary domain for list summaries", () => {
    const verified = domain("verified", TenantDomainStatus.Verified);
    const primary = domain("primary", TenantDomainStatus.Verified, true);
    expect(selectRepresentativeDomain([verified, primary])).toBe(primary);
  });

  it("uses a verified primary domain as the default address", () => {
    const primary = domain("primary", TenantDomainStatus.Verified, true);
    expect(buildDefaultTenantAddress("tenant", primary)).toBe(
      "primary.example.com",
    );
    expect(buildDefaultTenantUrl("tenant", primary)).toBe(
      "https://primary.example.com",
    );
  });
});
