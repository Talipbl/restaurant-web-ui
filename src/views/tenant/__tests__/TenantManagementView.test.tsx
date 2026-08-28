import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_PERMISSIONS } from "../../../auth/hostAuthorization";
import { TenantDomainStatus, type TenantDto } from "../../../api/services/tenant";
import TenantManagementView from "../TenantManagementView";

const mocks = vi.hoisted(() => ({
  getTenants: vi.fn(),
  createTenant: vi.fn(),
  updateTenant: vi.fn(),
  deleteTenant: vi.fn(),
  getDomains: vi.fn(),
  navigate: vi.fn(),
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
      getTenants: mocks.getTenants,
      createTenant: mocks.createTenant,
      updateTenant: mocks.updateTenant,
      deleteTenant: mocks.deleteTenant,
    },
    tenantDomainService: {
      getDomains: mocks.getDomains,
    },
  };
});

const tenant: TenantDto = {
  id: "tenant-1",
  name: "ornek-isletme",
  extraProperties: { DisplayName: "Örnek İşletme" },
  concurrencyStamp: "stamp-1",
  creationTime: "2026-08-28T10:00:00Z",
};

describe("TenantManagementView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.granted.clear();
    Object.values(HOST_PERMISSIONS.tenants).forEach((permission) =>
      mocks.granted.add(permission),
    );
    mocks.granted.add(HOST_PERMISSIONS.tenantDomains.default);
    mocks.getTenants.mockResolvedValue({ items: [tenant], totalCount: 1 });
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
    mocks.createTenant.mockResolvedValue(tenant);
    mocks.updateTenant.mockResolvedValue(tenant);
    mocks.deleteTenant.mockResolvedValue(undefined);
  });

  it("lists tenants with their primary domain summary", async () => {
    render(<TenantManagementView />);

    expect(await screen.findByText("Örnek İşletme")).toBeInTheDocument();
    expect(screen.getByText("app.ornek.com")).toBeInTheDocument();
    expect(screen.getByText("Doğrulandı")).toBeInTheDocument();
    expect(mocks.getTenants).toHaveBeenCalledWith(
      expect.objectContaining({ maxResultCount: 20, skipCount: 0 }),
    );
  });

  it("suggests an editable slug and creates a tenant", async () => {
    render(<TenantManagementView />);
    await screen.findByText("Örnek İşletme");

    fireEvent.click(screen.getByRole("button", { name: "Yeni Tenant" }));
    fireEvent.change(screen.getByLabelText(/İşletme adı/i), {
      target: { value: "Şık Öğün" },
    });
    expect(screen.getByLabelText(/Slug/i)).toHaveValue("sik-ogun");
    fireEvent.change(screen.getByLabelText(/Admin e-posta/i), {
      target: { value: "admin@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/İlk parola/i), {
      target: { value: "Secure123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(mocks.createTenant).toHaveBeenCalledWith({
        name: "sik-ogun",
        displayName: "Şık Öğün",
        adminEmailAddress: "admin@example.com",
        adminPassword: "Secure123!",
      }),
    );
  });

  it("requires the exact slug before deletion", async () => {
    render(<TenantManagementView />);
    await screen.findByText("Örnek İşletme");

    fireEvent.click(screen.getByRole("button", { name: "Sil" }));
    const dialog = screen.getByRole("dialog");
    const confirmButton = within(dialog).getByRole("button", { name: "Sil" });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText(/tenant slug'ını yazın/i), {
      target: { value: tenant.name },
    });
    expect(confirmButton).toBeEnabled();
    fireEvent.click(confirmButton);

    await waitFor(() =>
      expect(mocks.deleteTenant).toHaveBeenCalledWith(tenant.id),
    );
  });

  it("keeps the slug immutable while updating the display name", async () => {
    render(<TenantManagementView />);
    await screen.findByText("Örnek İşletme");

    fireEvent.click(screen.getByRole("button", { name: "Düzenle" }));
    expect(screen.getByLabelText(/Slug/i)).toHaveAttribute("readonly");
    fireEvent.change(screen.getByLabelText(/İşletme adı/i), {
      target: { value: "Yeni Görünen Ad" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(mocks.updateTenant).toHaveBeenCalledWith(tenant.id, {
        name: tenant.name,
        displayName: "Yeni Görünen Ad",
        concurrencyStamp: tenant.concurrencyStamp,
      }),
    );
  });

  it("does not render unauthorized mutation actions", async () => {
    mocks.granted.clear();
    render(<TenantManagementView />);

    await screen.findByText("Örnek İşletme");
    expect(screen.queryByRole("button", { name: "Yeni Tenant" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Düzenle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sil" })).not.toBeInTheDocument();
    expect(mocks.getDomains).not.toHaveBeenCalled();
  });
});
