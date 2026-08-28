import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserManagementView from "../UserManagementView";

const mocks = vi.hoisted(() => ({
  getUsers: vi.fn(),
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

vi.mock("../../../auth/authService", () => ({
  useAuthSnapshot: () => ({ user: { id: "u-1", userName: "admin" } }),
}));

vi.mock("../../../api/services/identity/identityService", () => ({
  identityService: {
    getUsers: mocks.getUsers,
    getRoles: mocks.getRoles,
  },
}));

describe("UserManagementView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getUsers.mockResolvedValue({
      totalCount: 2,
      items: [
        {
          id: "u-1",
          userName: "admin",
          name: "Admin",
          surname: "User",
          email: "admin@example.com",
          isActive: true,
          roleNames: ["admin"],
        },
        {
          id: "u-2",
          userName: "kasiyer",
          name: "Kasa",
          surname: "Gorevlisi",
          email: "kasa@example.com",
          isActive: false,
          roleNames: ["cashier"],
        },
      ],
    });
    mocks.getRoles.mockResolvedValue({
      totalCount: 2,
      items: [
        { id: "r-1", name: "admin" },
        { id: "r-2", name: "cashier" },
      ],
    });
  });

  it("renders user management stats, table and user rows", async () => {
    render(<UserManagementView />);

    expect(await screen.findByText("Kullanıcı Yönetimi")).toBeInTheDocument();
    expect(screen.getByText("Toplam Kullanıcı")).toBeInTheDocument();
    expect(screen.getByText("Aktif Hesaplar")).toBeInTheDocument();
    expect(screen.getByText("@admin")).toBeInTheDocument();
    expect(screen.getByText("@kasiyer")).toBeInTheDocument();
  });
});
