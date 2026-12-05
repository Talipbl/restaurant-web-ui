import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TenantDomainStatus, type TenantDto } from "../../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../../auth/hostAuthorization";
import TenantDetailView from "../TenantDetailView";

const mocks = vi.hoisted(() => ({
  getTenant: vi.fn(),
  updateTenant: vi.fn(),
  getDomains: vi.fn(),
  navigate: vi.fn(),
  writeText: vi.fn(),
  open: vi.fn(),
  granted: new Set<string>(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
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
    tenantManagementService: {
      getTenant: mocks.getTenant,
      updateTenant: mocks.updateTenant,
    },
    tenantDomainService: { getDomains: mocks.getDomains },
  };
});

const tenant: TenantDto = {
  id: "tenant-1",
  name: "ornek-isletme",
  extraProperties: { DisplayName: "Örnek İşletme" },
  creationTime: "2026-08-28T10:00:00Z",
};

describe("TenantDetailView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.granted.clear();
    mocks.granted.add(HOST_PERMISSIONS.tenantDomains.default);
    mocks.getTenant.mockResolvedValue(tenant);
    mocks.getDomains.mockResolvedValue([
      {
        id: "domain-1",
        tenantId: tenant.id,
        hostname: "app.ornek.com",
        isPrimary: true,
        status: TenantDomainStatus.Verified,
        creationTime: "2026-08-28T10:00:00Z",
        txtRecordName: "_verify",
        txtRecordValue: "token",
      },
    ]);
    mocks.writeText.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: mocks.writeText },
    });
    vi.stubGlobal("open", mocks.open);
  });

  it("loads direct tenant details and prioritizes the verified primary domain", async () => {
    render(<TenantDetailView tenantId={tenant.id} />);

    expect(await screen.findByRole("heading", { name: "Örnek İşletme" })).toBeInTheDocument();
    expect(mocks.getTenant).toHaveBeenCalledWith(tenant.id);
    expect(mocks.getDomains).toHaveBeenCalledWith(tenant.id);
    expect(screen.getByText("https://app.ornek.com")).toBeInTheDocument();
    // "İşletme Profili" sekme kontrolü
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: /İşletme Profili/ })).toBeInTheDocument();
  });

  it("copies the tenant id and opens its default URL safely", async () => {
    mocks.open.mockReturnValue({ opener: window });
    render(<TenantDetailView tenantId={tenant.id} />);
    await screen.findByRole("heading", { name: "Örnek İşletme" });

    fireEvent.click(screen.getByRole("button", { name: "Tenant ID'yi kopyala" }));
    await waitFor(() => expect(mocks.writeText).toHaveBeenCalledWith(tenant.id));

    fireEvent.click(screen.getByRole("button", { name: "URL'yi aç" }));
    expect(mocks.open).toHaveBeenCalledWith(
      "https://app.ornek.com",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("shows a safe not-found state for a missing tenant", async () => {
    mocks.getTenant.mockRejectedValue({ response: { status: 404, data: {} } });
    render(<TenantDetailView tenantId="missing" />);

    expect(await screen.findByText("Tenant bulunamadı")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tenantlara dön" })).toBeInTheDocument();
  });

  it("does not request domains without read permission", async () => {
    mocks.granted.clear();
    render(<TenantDetailView tenantId={tenant.id} />);

    await screen.findByRole("heading", { name: "Örnek İşletme" });
    expect(mocks.getDomains).not.toHaveBeenCalled();
    expect(screen.getByText("Görüntüleme izni yok")).toBeInTheDocument();
  });

  it("opens edit drawer and updates tenant display name", async () => {
    mocks.granted.add(HOST_PERMISSIONS.tenants.update);
    render(<TenantDetailView tenantId={tenant.id} />);
    await screen.findByRole("heading", { name: "Örnek İşletme" });

    fireEvent.click(screen.getByRole("button", { name: "Tenant Düzenle" }));
    const input = screen.getByLabelText(/İşletme adı/i);
    expect(input).toHaveValue("Örnek İşletme");
    expect(screen.getByLabelText(/Slug/i)).toHaveValue(tenant.name);
    expect(screen.getByLabelText(/Slug/i)).toHaveAttribute("readonly");

    fireEvent.change(input, { target: { value: "Yeni İşletme Adı" } });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(mocks.updateTenant).toHaveBeenCalledWith(tenant.id, {
        name: tenant.name,
        displayName: "Yeni İşletme Adı",
        concurrencyStamp: tenant.concurrencyStamp,
      }),
    );
  });
});
