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
    expect(screen.getByText("Yeni Rol")).toBeInTheDocument();
    expect(screen.getAllByTitle("İzin matrisini yönet")).toHaveLength(2);
    expect(screen.getAllByTitle("Düzenle")).toHaveLength(2);
    expect(screen.getAllByTitle("Sil")).toHaveLength(2);
  });

  it("hides permission matrix action when AbpIdentity.Roles.ManagePermissions is not granted", async () => {
    mocks.isGranted.mockImplementation(
      (perm: string) => perm !== "AbpIdentity.Roles.ManagePermissions",
    );

    render(<RoleManagementView />);

    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(screen.queryByTitle("İzin matrisini yönet")).not.toBeInTheDocument();
    expect(screen.getAllByTitle("Düzenle")).toHaveLength(2);
  });

  it("hides new role button when AbpIdentity.Roles.Create is not granted", async () => {
    mocks.isGranted.mockImplementation(
      (perm: string) => perm !== "AbpIdentity.Roles.Create",
    );

    render(<RoleManagementView />);

    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(screen.queryByText("Yeni Rol")).not.toBeInTheDocument();
  });

  it("hides edit action when AbpIdentity.Roles.Update is not granted", async () => {
    mocks.isGranted.mockImplementation(
      (perm: string) => perm !== "AbpIdentity.Roles.Update",
    );

    render(<RoleManagementView />);

    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(screen.queryByTitle("Düzenle")).not.toBeInTheDocument();
    expect(screen.getAllByTitle("İzin matrisini yönet")).toHaveLength(2);
  });

  it("hides delete action when AbpIdentity.Roles.Delete is not granted", async () => {
    mocks.isGranted.mockImplementation(
      (perm: string) => perm !== "AbpIdentity.Roles.Delete",
    );

    render(<RoleManagementView />);

    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(screen.queryByTitle("Sil")).not.toBeInTheDocument();
  });
});
