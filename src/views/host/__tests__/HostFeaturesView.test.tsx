import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HostFeaturesView from "../HostFeaturesView";

const mocks = vi.hoisted(() => ({
  getHostFeatures: vi.fn(),
  updateHostFeatures: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l }),
}));

vi.mock("../../../api/services/tenant", () => ({
  featureManagementService: {
    getHostFeatures: mocks.getHostFeatures,
    updateHostFeatures: mocks.updateHostFeatures,
  },
  TENANT_FEATURE_NAMES: {
    order: "Restaurant.Order",
    inventory: "Restaurant.Inventory",
    procurement: "Restaurant.Inventory.Procurement",
    recipe: "Restaurant.Recipe",
    maxUsers: "Restaurant.Quotas.MaxUsers",
    maxOrganizationUnits: "Restaurant.Quotas.MaxOrganizationUnits",
    maxProducts: "Restaurant.Quotas.MaxProducts",
  },
  UNLIMITED_QUOTA_VALUE: "-1",
}));

describe("HostFeaturesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getHostFeatures.mockResolvedValue({
      groups: [
        {
          name: "General",
          displayName: "Genel Özellikler",
          features: [
            { name: "Restaurant.Order", displayName: "Sipariş", value: "true", depth: 0 },
            { name: "Restaurant.Inventory", displayName: "Envanter", value: "true", depth: 0 },
            { name: "Restaurant.Inventory.Procurement", displayName: "Satın Alma", value: "true", depth: 1 },
            { name: "Restaurant.Recipe", displayName: "Reçete", value: "true", depth: 0 },
            { name: "Restaurant.Quotas.MaxUsers", displayName: "Maksimum Kullanıcı", value: "10", depth: 0 },
            { name: "Restaurant.Quotas.MaxOrganizationUnits", displayName: "Maksimum Organizasyon Birimi", value: "5", depth: 0 },
            { name: "Restaurant.Quotas.MaxProducts", displayName: "Maksimum Ürün", value: "100", depth: 0 },
          ],
        },
      ],
    });
    mocks.updateHostFeatures.mockResolvedValue(undefined);
  });

  it("renders product modules and quota cards, and saves updated values", async () => {
    render(<HostFeaturesView />);

    expect(await screen.findByText("Host Özellikleri")).toBeInTheDocument();
    expect(screen.getByText("Ürün Modülleri")).toBeInTheDocument();
    expect(screen.getByText("Varsayılan Kotalar")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Sipariş" })).toBeChecked();

    fireEvent.click(screen.getByRole("switch", { name: "Sipariş" }));
    
    // Save button should show 1 change
    const saveButtons = screen.getAllByRole("button", { name: /Kaydet \(1\)/i });
    expect(saveButtons[0]).toBeInTheDocument();
    fireEvent.click(saveButtons[0]);

    await waitFor(() =>
      expect(mocks.updateHostFeatures).toHaveBeenCalledWith(
        expect.arrayContaining([
          { name: "Restaurant.Order", value: "false" },
        ]),
      ),
    );
  });
});

