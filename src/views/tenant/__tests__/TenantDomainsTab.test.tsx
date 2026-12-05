import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TenantDomainStatus,
  type TenantDomainDto,
} from "../../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../../auth/hostAuthorization";
import TenantDomainsTab from "../TenantDomainsTab";

const mocks = vi.hoisted(() => ({
  createDomain: vi.fn(),
  verifyDomain: vi.fn(),
  setPrimaryDomain: vi.fn(),
  deleteDomain: vi.fn(),
  granted: new Set<string>(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l }),
  usePermission: () => ({
    isGranted: (permission: string) => mocks.granted.has(permission),
  }),
}));

vi.mock("../../../api/services/tenant", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../api/services/tenant")>();
  return {
    ...original,
    tenantDomainService: {
      createDomain: mocks.createDomain,
      verifyDomain: mocks.verifyDomain,
      setPrimaryDomain: mocks.setPrimaryDomain,
      deleteDomain: mocks.deleteDomain,
    },
  };
});

const domain = (
  id: string,
  status: TenantDomainStatus,
  overrides: Partial<TenantDomainDto> = {},
): TenantDomainDto => ({
  id,
  tenantId: "tenant-1",
  hostname: `${id}.example.com`,
  isPrimary: false,
  status,
  creationTime: "2026-08-28T10:00:00Z",
  lastCheckedAt: "2026-08-28T10:05:00Z",
  verifiedAt:
    status === TenantDomainStatus.Verified ? "2026-08-28T10:04:00Z" : null,
  txtRecordName: `_gusto-${id}`,
  txtRecordValue: `token-${id}`,
  ...overrides,
});

describe("TenantDomainsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.granted.clear();
    mocks.granted.add(HOST_PERMISSIONS.tenantDomains.default);
    mocks.granted.add(HOST_PERMISSIONS.tenantDomains.create);
    mocks.granted.add(HOST_PERMISSIONS.tenantDomains.delete);
    mocks.deleteDomain.mockResolvedValue(undefined);
  });

  it("shows domain state, DNS records and timestamp details", () => {
    render(
      <TenantDomainsTab
        tenantId="tenant-1"
        initialDomains={[
          domain("pending", TenantDomainStatus.Pending),
          domain("verified", TenantDomainStatus.Verified, { isPrimary: true }),
          domain("failed", TenantDomainStatus.Failed),
          domain("disabled", TenantDomainStatus.Disabled),
        ]}
        onDomainsChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Bekliyor")).toBeInTheDocument();
    expect(screen.getByText("Doğrulandı", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("Başarısız")).toBeInTheDocument();
    expect(screen.getByText("Devre dışı")).toBeInTheDocument();
    expect(screen.getByText("_gusto-pending")).toBeInTheDocument();
    expect(screen.getByText("token-pending")).toBeInTheDocument();
    expect(screen.getAllByText("Son kontrol", { exact: false })).toHaveLength(4);
  });

  it("normalizes a new hostname and exposes its TXT record immediately", async () => {
    const created = domain("created", TenantDomainStatus.Pending, {
      hostname: "app.example.com",
    });
    mocks.createDomain.mockResolvedValue(created);
    const onDomainsChange = vi.fn();
    render(
      <TenantDomainsTab
        tenantId="tenant-1"
        initialDomains={[]}
        onDomainsChange={onDomainsChange}
      />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Domain Ekle" })[0]);
    const drawer = screen.getByRole("dialog");
    fireEvent.change(within(drawer).getByLabelText(/Alan adı/), {
      target: { value: " HTTPS://App.Example.COM/path " },
    });
    fireEvent.click(within(drawer).getByRole("button", { name: "Domain Ekle" }));

    await waitFor(() =>
      expect(mocks.createDomain).toHaveBeenCalledWith({
        tenantId: "tenant-1",
        hostname: "app.example.com",
      }),
    );
    expect(await screen.findByText("_gusto-created")).toBeInTheDocument();
    expect(onDomainsChange).toHaveBeenCalledWith([created]);
  });

  it("keeps the DNS verification failure reason visible on the card", async () => {
    const pending = domain("pending", TenantDomainStatus.Pending);
    const failed = domain("pending", TenantDomainStatus.Failed);
    mocks.verifyDomain.mockResolvedValue({
      domain: failed,
      success: false,
      failureReason: "TXT kaydı bulunamadı.",
    });
    render(
      <TenantDomainsTab
        tenantId="tenant-1"
        initialDomains={[pending]}
        onDomainsChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Şimdi doğrula" }));

    await waitFor(() =>
      expect(
        within(screen.getByRole("article")).getByText(
          (_, element) =>
            element?.tagName === "DIV" &&
            element.textContent ===
              "Doğrulama başarısız: TXT kaydı bulunamadı.",
        ),
      ).toBeInTheDocument(),
    );
    expect(mocks.verifyDomain).toHaveBeenCalledWith("pending");
    expect(screen.getByText("Başarısız")).toBeInTheDocument();
  });

  it("offers primary selection only for verified domains", async () => {
    const pending = domain("pending", TenantDomainStatus.Pending);
    const verified = domain("verified", TenantDomainStatus.Verified);
    const updated = { ...verified, isPrimary: true };
    mocks.setPrimaryDomain.mockResolvedValue(updated);
    const onDomainsChange = vi.fn();
    render(
      <TenantDomainsTab
        tenantId="tenant-1"
        initialDomains={[pending, verified]}
        onDomainsChange={onDomainsChange}
      />,
    );

    expect(screen.getAllByRole("button", { name: "Primary yap" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Primary yap" }));

    await waitFor(() => expect(mocks.setPrimaryDomain).toHaveBeenCalledWith("verified"));
    expect(onDomainsChange).toHaveBeenLastCalledWith([
      { ...pending, isPrimary: false },
      { ...verified, isPrimary: true },
    ]);
  });

  it("deletes a domain only after confirmation", async () => {
    const existing = domain("delete-me", TenantDomainStatus.Pending);
    const onDomainsChange = vi.fn();
    render(
      <TenantDomainsTab
        tenantId="tenant-1"
        initialDomains={[existing]}
        onDomainsChange={onDomainsChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sil" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("delete-me.example.com")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sil" }));

    await waitFor(() => expect(mocks.deleteDomain).toHaveBeenCalledWith("delete-me"));
    expect(onDomainsChange).toHaveBeenLastCalledWith([]);
  });
});
