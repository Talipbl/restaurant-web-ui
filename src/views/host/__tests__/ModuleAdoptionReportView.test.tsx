import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ModuleAdoptionReportView from "../ModuleAdoptionReportView";

const mocks = vi.hoisted(() => ({
  getList: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l }),
}));

vi.mock("../../../api/services/host", () => ({
  hostModuleAdoptionService: {
    getList: mocks.getList,
  },
}));

describe("ModuleAdoptionReportView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getList.mockResolvedValue([
      {
        tenantId: "t-1",
        tenantName: "Lezzet Lokantası",
        modules: [
          { featureName: "Restaurant.Features.Order", displayName: "Sipariş", isEnabled: true },
          { featureName: "Restaurant.Features.Inventory", displayName: "Envanter", isEnabled: true },
        ],
      },
      {
        tenantId: "t-2",
        tenantName: "Boğaz Balıkçısı",
        modules: [
          { featureName: "Restaurant.Features.Order", displayName: "Sipariş", isEnabled: true },
          { featureName: "Restaurant.Features.Inventory", displayName: "Envanter", isEnabled: false },
        ],
      },
    ]);
  });

  it("renders adoption summary cards, matrix table, and filters", async () => {
    render(<ModuleAdoptionReportView />);

    expect(await screen.findByText("Modül Kullanımı")).toBeInTheDocument();
    expect(screen.getByText("En Popüler Modül")).toBeInTheDocument();
    expect(screen.getByText("Lezzet Lokantası")).toBeInTheDocument();
    expect(screen.getByText("Boğaz Balıkçısı")).toBeInTheDocument();

    // Filter by full suite
    fireEvent.click(screen.getByRole("button", { name: /Tam Paket/i }));
    expect(screen.getByText("Lezzet Lokantası")).toBeInTheDocument();
    expect(screen.queryByText("Boğaz Balıkçısı")).not.toBeInTheDocument();
  });
});

