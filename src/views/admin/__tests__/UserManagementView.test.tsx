import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserManagementView from "../UserManagementView";

const mocks = vi.hoisted(() => ({
  getUsers: vi.fn(),
  getRoles: vi.fn(),
  resetPassword: vi.fn(),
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

vi.mock("../../../api/services/shared/userPasswordService", () => ({
  userPasswordService: { resetPassword: mocks.resetPassword },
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
    mocks.resetPassword.mockResolvedValue(undefined);
  });

  /** FormField zorunlu alanlarda etiketin İÇİNE yıldız basıyor - bkz. ProfileView testi. */
  const labelFor = (text: string) => {
    const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`^${escaped}\\s*\\*?$`);
  };

  const openPasswordResetFor = async (userName: string) => {
    const row = (await screen.findByText(`@${userName}`)).closest("tr");
    fireEvent.click(
      within(row as HTMLElement).getByTitle("Parolayı Sıfırla"),
    );
  };

  it("renders user management stats, table and user rows", async () => {
    render(<UserManagementView />);

    expect(await screen.findByText("Kullanıcı Yönetimi")).toBeInTheDocument();
    expect(screen.getByText("Toplam Kullanıcı")).toBeInTheDocument();
    expect(screen.getByText("Aktif Hesaplar")).toBeInTheDocument();
    expect(screen.getByText("@admin")).toBeInTheDocument();
    expect(screen.getByText("@kasiyer")).toBeInTheDocument();
  });

  it("resets another user's password through the scoped admin endpoint", async () => {
    render(<UserManagementView />);

    await openPasswordResetFor("kasiyer");

    fireEvent.change(screen.getByLabelText(labelFor("Yeni Parola")), {
      target: { value: "Yeni1!" },
    });
    fireEvent.change(screen.getByLabelText(labelFor("Yeni Parola (Tekrar)")), {
      target: { value: "Yeni1!" },
    });
    // "Parolayı Sıfırla" hem satır aksiyonlarında hem modal'da geçiyor - gönderim
    // düğmesi bu yüzden modal'ın içinden alınır.
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Parolayı Sıfırla/,
      }),
    );

    await waitFor(() =>
      expect(mocks.resetPassword).toHaveBeenCalledWith("u-2", {
        newPassword: "Yeni1!",
      }),
    );
  });

  it("does not submit when the two password fields differ", async () => {
    render(<UserManagementView />);

    await openPasswordResetFor("kasiyer");

    fireEvent.change(screen.getByLabelText(labelFor("Yeni Parola")), {
      target: { value: "Yeni1!" },
    });
    fireEvent.change(screen.getByLabelText(labelFor("Yeni Parola (Tekrar)")), {
      target: { value: "Baska1!" },
    });
    // "Parolayı Sıfırla" hem satır aksiyonlarında hem modal'da geçiyor - gönderim
    // düğmesi bu yüzden modal'ın içinden alınır.
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Parolayı Sıfırla/,
      }),
    );

    await waitFor(() => expect(mocks.resetPassword).not.toHaveBeenCalled());
  });

  /**
   * Sunucu da kendine sıfırlamayı reddeder (Shared:UserPassword:CannotResetSelf) - bu, o
   * kuralın istemci tarafındaki simetriğidir. Oturumdaki kullanıcı "u-1"/@admin.
   */
  it("disables the reset action on the signed-in user's own row", async () => {
    render(<UserManagementView />);

    const ownRow = (await screen.findByText("@admin")).closest("tr");
    expect(
      within(ownRow as HTMLElement).getByTitle("Parolayı Sıfırla"),
    ).toBeDisabled();
  });

  it("hides the reset action without the Shared.Users.ResetPassword permission", async () => {
    mocks.isGranted.mockImplementation(
      (policy: string) => policy !== "Shared.Users.ResetPassword",
    );
    render(<UserManagementView />);

    await screen.findByText("@kasiyer");
    expect(screen.queryByTitle("Parolayı Sıfırla")).not.toBeInTheDocument();
  });
});
