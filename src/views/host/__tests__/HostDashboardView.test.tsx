import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HostDashboardView from "../HostDashboardView";

const mocks = vi.hoisted(() => ({
  getQuotas: vi.fn(),
  getAdoption: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l, currentLanguage: "tr" }),
}));

vi.mock("../../../components/common/AnimatedGreeting", () => ({
  AnimatedGreeting: () => <span>İyi Günler</span>,
  default: () => <span>İyi Günler</span>,
}));

vi.mock("../../../api/services/tenant", () => ({
  tenantQuotaUsageService: {
    getList: mocks.getQuotas,
  },
}));

vi.mock("../../../api/services/host", () => ({
  hostModuleAdoptionService: {
    getList: mocks.getAdoption,
  },
}));

describe("HostDashboardView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getQuotas.mockResolvedValue([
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
          { featureName: "Restaurant.Quotas.MaxUsers", displayName: "Maksimum Kullanıcı", currentCount: 8, limit: 10, isUnlimited: false, isAtLimit: false },
        ],
      },
    ]);
    mocks.getAdoption.mockResolvedValue([
      {
        tenantId: "t-1",
        tenantName: "Lezzet Lokantası",
        modules: [
          { featureName: "Restaurant.Features.Order", displayName: "Sipariş", isEnabled: true },
        ],
      },
    ]);
  });

  it("renders Hero greeting, KPI summary cards, chart and attention list", async () => {
    render(<HostDashboardView />);

    expect(await screen.findByText(/GustoERP/i)).toBeInTheDocument();
    expect(screen.getByText(/SaaS Yönetim Paneline Hoş Geldiniz/i)).toBeInTheDocument();
    expect(screen.getByText("Toplam Kiracı")).toBeInTheDocument();
    expect(screen.getByText("Kotası Dolanlar")).toBeInTheDocument();
    expect(screen.getByText("Ortalama Modül Benimseme")).toBeInTheDocument();
    expect(screen.getByText("Modül Benimseme Analitiği")).toBeInTheDocument();
    expect(screen.getByText("Lezzet Lokantası")).toBeInTheDocument();
    expect(screen.getByText("Limite Ulaşıldı")).toBeInTheDocument();

    // Toggle chart metric
    const tenantCountBtn = screen.getByRole("button", { name: "Kiracı Sayısı" });
    fireEvent.click(tenantCountBtn);
    expect(screen.getByText("1 Kiracı (%100)")).toBeInTheDocument();
  });
});

