import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrganizationUnitManagementView from "../OrganizationUnitManagementView";

const mocks = vi.hoisted(() => ({
  getPage: vi.fn(),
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

vi.mock("../../../api/services/shared/organizationUnitService", () => ({
  organizationUnitService: {
    getPage: mocks.getPage,
  },
}));

describe("OrganizationUnitManagementView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getPage.mockResolvedValue({
      totalCount: 2,
      items: [
        { id: "ou-1", displayName: "Merkez Şube", code: "00001", parentId: null },
        { id: "ou-2", displayName: "Mutfak Departmanı", code: "00001.00001", parentId: "ou-1" },
      ],
    });
  });

  it("renders organization units and hierarchical tree names", async () => {
    render(<OrganizationUnitManagementView />);

    expect(await screen.findByText("Organizasyon Birimleri")).toBeInTheDocument();
    expect(screen.getAllByText("Merkez Şube").length).toBeGreaterThan(0);
    expect(screen.getByText("Mutfak Departmanı")).toBeInTheDocument();
  });
});
