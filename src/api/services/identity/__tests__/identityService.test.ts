import { beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "../../../apiClient";
import identityService from "../identityService";
import permissionManagementService from "../permissionManagementService";

vi.mock("../../../apiClient", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("identityService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("gets users with the ABP paged query contract", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { totalCount: 0, items: [] },
    });

    await identityService.getUsers({
      filter: "ayse",
      skipCount: 20,
      maxResultCount: 20,
    });

    expect(apiClient.get).toHaveBeenCalledWith("/identity/users", {
      params: { filter: "ayse", skipCount: 20, maxResultCount: 20 },
    });
  });

  it("includes the selected role id in the user list query", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { totalCount: 0, items: [] },
    });

    await identityService.getUsers({ roleId: "role-1", maxResultCount: 20 });

    expect(apiClient.get).toHaveBeenCalledWith("/identity/users", {
      params: { roleId: "role-1", maxResultCount: 20 },
    });
  });

  it("creates a user with role assignments", async () => {
    const input = {
      userName: "ayse",
      email: "ayse@example.com",
      password: "Secret123!",
      roleNames: ["Manager"],
    };
    (apiClient.post as any).mockResolvedValueOnce({
      data: { id: "user-1", ...input, isActive: true },
    });

    await identityService.createUser(input);

    expect(apiClient.post).toHaveBeenCalledWith("/identity/users", input);
  });

  it("gets role permissions using the role provider", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { entityDisplayName: "Manager", groups: [] },
    });

    await permissionManagementService.getPermissions("R", "Manager");

    expect(apiClient.get).toHaveBeenCalledWith(
      "/permission-management/permissions",
      {
        params: { providerName: "R", providerKey: "Manager" },
      },
    );
  });

  it("sends only permission names and grant values when saving a matrix", async () => {
    (apiClient.put as any).mockResolvedValueOnce({ data: {} });

    await permissionManagementService.updatePermissions("R", "Manager", [
      {
        name: "Shared.OrganizationUnits.View",
        displayName: "Görüntüle",
        isGranted: true,
      },
    ]);

    expect(apiClient.put).toHaveBeenCalledWith(
      "/permission-management/permissions",
      {
        permissions: [
          { name: "Shared.OrganizationUnits.View", isGranted: true },
        ],
      },
      { params: { providerName: "R", providerKey: "Manager" } },
    );
  });
});
