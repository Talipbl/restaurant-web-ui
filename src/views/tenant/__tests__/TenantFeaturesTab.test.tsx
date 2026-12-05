import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TENANT_FEATURE_NAMES,
  UNLIMITED_QUOTA_VALUE,
} from "../../../api/services/tenant";
import { HOST_PERMISSIONS } from "../../../auth/hostAuthorization";
import TenantFeaturesTab from "../TenantFeaturesTab";

const mocks = vi.hoisted(() => ({
  getTenantFeatures: vi.fn(),
  getQuotaUsage: vi.fn(),
  updateTenantFeatures: vi.fn(),
  granted: new Set<string>(),
  l: (key: string, fallback?: string) => fallback || key,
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
    featureManagementService: {
      getTenantFeatures: mocks.getTenantFeatures,
      updateTenantFeatures: mocks.updateTenantFeatures,
    },
    tenantQuotaUsageService: {
      getList: mocks.getQuotaUsage,
    },
  };
});

const feature = (name: string, value: string, parentName?: string) => ({
  name,
  value,
  parentName,
  displayName: name,
});

const featureResult = {
  groups: [
    {
      name: "modules",
      displayName: "Modules",
      features: [
        feature(TENANT_FEATURE_NAMES.order, "true"),
        feature(TENANT_FEATURE_NAMES.inventory, "true"),
        feature(
          TENANT_FEATURE_NAMES.procurement,
          "true",
          TENANT_FEATURE_NAMES.inventory,
        ),
        feature(TENANT_FEATURE_NAMES.recipe, "true"),
      ],
    },
    {
      name: "quotas",
      displayName: "Quotas",
      features: [
        feature(TENANT_FEATURE_NAMES.maxUsers, "5"),
        feature(TENANT_FEATURE_NAMES.maxOrganizationUnits, "10"),
        feature(TENANT_FEATURE_NAMES.maxProducts, "100"),
      ],
    },
  ],
};

describe("TenantFeaturesTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.granted.clear();
    mocks.granted.add(HOST_PERMISSIONS.features.manageHostFeatures);
    mocks.getTenantFeatures.mockResolvedValue(featureResult);
    mocks.updateTenantFeatures.mockResolvedValue(undefined);
    mocks.getQuotaUsage.mockResolvedValue([]);
  });

  it("loads values through the tenant feature provider service", async () => {
    render(<TenantFeaturesTab tenantId="tenant-1" />);

    expect(await screen.findByText("Ürün Modülleri")).toBeInTheDocument();
    expect(mocks.getTenantFeatures).toHaveBeenCalledWith("tenant-1");
    expect(screen.getByRole("switch", { name: "Sipariş" })).toBeChecked();
    expect(screen.getByRole("spinbutton", { name: "Maksimum kullanıcı" })).toHaveValue(5);
  });

  it("disables procurement while inventory is turned off", async () => {
    render(<TenantFeaturesTab tenantId="tenant-1" />);
    await screen.findByText("Ürün Modülleri");

    fireEvent.click(screen.getByRole("switch", { name: "Envanter" }));
    expect(screen.getByRole("switch", { name: "Satın Alma" })).toBeDisabled();
    expect(
      screen.getByText("Satın Alma için önce Envanter modülünü açın."),
    ).toBeInTheDocument();
  });

  it("serializes unlimited as -1 after showing a change summary", async () => {
    render(<TenantFeaturesTab tenantId="tenant-1" />);
    const quotaHeading = await screen.findByRole("heading", {
      name: "Maksimum kullanıcı",
    });
    const quotaCard = quotaHeading.closest("article");
    expect(quotaCard).not.toBeNull();

    fireEvent.click(within(quotaCard!).getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "İncele ve Kaydet" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Değişiklik Özeti")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === "5 → Sınırsız",
      ),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Onayla ve Kaydet" }));

    await waitFor(() =>
      expect(mocks.updateTenantFeatures).toHaveBeenCalledWith("tenant-1", [
        {
          name: TENANT_FEATURE_NAMES.maxUsers,
          value: UNLIMITED_QUOTA_VALUE,
        },
      ]),
    );
  });

  it("rejects quota values below -1", async () => {
    render(<TenantFeaturesTab tenantId="tenant-1" />);
    const input = await screen.findByRole("spinbutton", {
      name: "Maksimum kullanıcı",
    });
    fireEvent.change(input, { target: { value: "-2" } });
    fireEvent.click(screen.getByRole("button", { name: "İncele ve Kaydet" }));

    expect(
      screen.getByText("Sıfır veya daha büyük bir tam sayı girin ya da Sınırsız seçin."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not request feature values without host feature permission", () => {
    mocks.granted.clear();
    render(<TenantFeaturesTab tenantId="tenant-1" />);

    expect(screen.getByText("Feature yönetimi izni gerekli")).toBeInTheDocument();
    expect(mocks.getTenantFeatures).not.toHaveBeenCalled();
    expect(mocks.getQuotaUsage).not.toHaveBeenCalled();
  });

  it("loads current quota usage without granting feature edit permission", async () => {
    mocks.granted.clear();
    mocks.granted.add(HOST_PERMISSIONS.tenantQuotas.default);
    mocks.getQuotaUsage.mockResolvedValue([
      {
        tenantId: "tenant-1",
        tenantName: "gusto",
        quotas: [
          {
            featureName: TENANT_FEATURE_NAMES.maxUsers,
            displayName: "Maksimum kullanıcı",
            currentCount: 3,
            limit: 5,
            isUnlimited: false,
            isAtLimit: false,
          },
        ],
      },
    ]);

    render(<TenantFeaturesTab tenantId="tenant-1" />);

    expect(await screen.findByText("Mevcut Kota Kullanımı")).toBeInTheDocument();
    expect(screen.getByText("3 / 5")).toBeInTheDocument();
    expect(mocks.getQuotaUsage).toHaveBeenCalledTimes(1);
    expect(mocks.getTenantFeatures).not.toHaveBeenCalled();
  });
});
