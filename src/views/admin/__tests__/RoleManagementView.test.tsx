import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RoleManagementView from "../RoleManagementView";

const mocks = vi.hoisted(() => ({
  getRoles: vi.fn(),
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
    getRoles: mocks.getRoles,
  },
}));

describe("RoleManagementView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getRoles.mockResolvedValue({
      totalCount: 2,
      items: [
        { id: "r-1", name: "admin", isDefault: true, isPublic: true },
        { id: "r-2", name: "waiter", isDefault: false, isPublic: true },
      ],
    });
  });

  it("renders role management header and roles in table", async () => {
    render(<RoleManagementView />);

    expect(await screen.findByText("Rol ve İzin Yönetimi")).toBeInTheDocument();
    expect(screen.getByText("Toplam Rol")).toBeInTheDocument();
    expect(screen.getByText("admin")).toBeInTheDocument();
    expect(screen.getByText("waiter")).toBeInTheDocument();
  });
});
