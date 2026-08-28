import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TENANT_FEATURE_NAMES } from "../../../api/services/tenant";
import TenantQuotaUsageSection from "../TenantQuotaUsageSection";

const mocks = vi.hoisted(() => ({
  getList: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({ l: mocks.l }),
}));

vi.mock("../../../api/services/tenant", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../api/services/tenant")>();
  return {
    ...original,
    tenantQuotaUsageService: { getList: mocks.getList },
  };
});

const quotaUsage = {
  tenantId: "tenant-1",
  tenantName: "gusto",
  quotas: [
    {
      featureName: TENANT_FEATURE_NAMES.maxUsers,
      displayName: "Maksimum kullanıcı",
      currentCount: 5,
      limit: 5,
      isUnlimited: false,
      isAtLimit: true,
    },
    {
      featureName: TENANT_FEATURE_NAMES.maxProducts,
      displayName: "Maksimum ürün",
      currentCount: 120,
      limit: -1,
      isUnlimited: true,
      isAtLimit: false,
    },
  ],
};

describe("TenantQuotaUsageSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getList.mockResolvedValue([quotaUsage]);
  });

  it("shows current counts, limits, unlimited and at-limit states", async () => {
    render(<TenantQuotaUsageSection tenantId="tenant-1" />);

    expect(await screen.findByText("Maksimum kullanıcı")).toBeInTheDocument();
    expect(screen.getByText("5 / 5")).toBeInTheDocument();
    expect(screen.getByText("Limite ulaşıldı")).toBeInTheDocument();
    expect(screen.getByText("Sınırsız")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Maksimum kullanıcı" })).toHaveAttribute(
      "aria-valuenow",
      "5",
    );
    expect(mocks.getList).toHaveBeenCalledTimes(1);
  });

  it("selects only the requested tenant from the cross-tenant response", async () => {
    mocks.getList.mockResolvedValue([
      { ...quotaUsage, tenantId: "other-tenant" },
      { ...quotaUsage, tenantId: "TENANT-1" },
    ]);
    render(<TenantQuotaUsageSection tenantId="tenant-1" />);

    expect(await screen.findByText("Maksimum kullanıcı")).toBeInTheDocument();
  });

  it("shows the server error message and retries", async () => {
    mocks.getList
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: { error: { message: "Kota servisi geçici olarak kullanılamıyor." } },
        },
      })
      .mockResolvedValueOnce([quotaUsage]);
    render(<TenantQuotaUsageSection tenantId="tenant-1" />);

    expect(
      await screen.findByText("Kota servisi geçici olarak kullanılamıyor."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /yeniden dene/i }));

    await waitFor(() => expect(mocks.getList).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Maksimum kullanıcı")).toBeInTheDocument();
  });
});
