import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminView from "../AdminView";

const mocks = vi.hoisted(() => ({
  getUsers: vi.fn(),
  getRoles: vi.fn(),
  getUnits: vi.fn(),
  getTenants: vi.fn(),
  isGranted: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l }),
  usePermission: () => ({ isGranted: mocks.isGranted }),
}));

vi.mock("../../../api/services/identity/identityService", () => ({
  identityService: {
    getUsers: mocks.getUsers,
    getRoles: mocks.getRoles,
  },
}));

vi.mock("../../../api/services/shared/organizationUnitService", () => ({
  organizationUnitService: {
    getPage: mocks.getUnits,
  },
}));

vi.mock("../../../api/services/tenant", () => ({
  tenantQuotaUsageService: {
    getList: mocks.getTenants,
  },
}));

describe("AdminView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getUsers.mockResolvedValue({ totalCount: 12, items: [] });
    mocks.getRoles.mockResolvedValue({ totalCount: 4, items: [] });
    mocks.getUnits.mockResolvedValue({ totalCount: 3, items: [] });
    mocks.getTenants.mockResolvedValue([{ tenantId: "1" }, { tenantId: "2" }]);
  });

  it("renders Admin overview, KPI cards, and accessible navigation modules", async () => {
    render(<AdminView />);

    expect(await screen.findByText("Yönetim ve Yetkiler")).toBeInTheDocument();
    expect(screen.getByText("Sistem Kullanıcıları")).toBeInTheDocument();
    expect(screen.getByText("Tanımlı Roller")).toBeInTheDocument();
    expect(screen.getByText("Kullanıcı Yönetimi")).toBeInTheDocument();
    expect(screen.getByText("Rol ve İzin Yönetimi")).toBeInTheDocument();
    expect(screen.getAllByText("Organizasyon Birimleri").length).toBeGreaterThan(0);
    expect(screen.getByText("Kiracı (Tenant) Yönetimi")).toBeInTheDocument();
  });
});
