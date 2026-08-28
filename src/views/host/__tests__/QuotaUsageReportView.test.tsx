import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import QuotaUsageReportView from "../QuotaUsageReportView";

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

vi.mock("../../../api/services/tenant", () => ({
  tenantQuotaUsageService: {
    getList: mocks.getList,
  },
}));

describe("QuotaUsageReportView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getList.mockResolvedValue([
      {
        tenantId: "t-1",
        tenantName: "Lezzet Lokantası",
        quotas: [
          { featureName: "Restaurant.Quotas.MaxUsers", displayName: "Maksimum Kullanıcı", currentCount: 10, limit: 10, isUnlimited: false, isAtLimit: true },
        ],
      },
      {
        tenantId: "t-2",
        tenantName: "Boğaz Balıkçısı",
        quotas: [
          { featureName: "Restaurant.Quotas.MaxUsers", displayName: "Maksimum Kullanıcı", currentCount: 2, limit: 10, isUnlimited: false, isAtLimit: false },
        ],
      },
    ]);
  });

  it("renders quota report table, KPI stats, and filters attention tenants", async () => {
    render(<QuotaUsageReportView />);

    expect(await screen.findByText("Kota Kullanımı")).toBeInTheDocument();
    expect(screen.getByText("Lezzet Lokantası")).toBeInTheDocument();
    expect(screen.getByText("Boğaz Balıkçısı")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /CSV Olarak İndir/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Dikkat/i }));
    expect(screen.getByText("Lezzet Lokantası")).toBeInTheDocument();
    expect(screen.queryByText("Boğaz Balıkçısı")).not.toBeInTheDocument();
  });
});

