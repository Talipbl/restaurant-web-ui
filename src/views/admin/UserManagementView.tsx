import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserRound,
  UserX,
  Users,
} from "lucide-react";
import {
  identityService,
  type CreateIdentityUserDto,
  type IdentityRoleDto,
  type IdentityUserDto,
  type UpdateIdentityUserDto,
} from "../../api/services/identity/identityService";
import DataTable, { type Column } from "../../components/common/DataTable";
import { Button } from "../../components/ui/button";
import { TableActionButton } from "../../components/common/TableActionButton";
import Drawer from "../../components/common/Drawer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "../../components/common/Modal";
import { userPasswordService } from "../../api/services/shared/userPasswordService";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
import StatusBadge from "../../components/common/StatusBadge";
import Switch from "../../components/common/Switch";
import FilterBar from "../../components/common/FilterBar";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { parseApiError } from "../../utils/apiErrorHandler";
import { useAuthSnapshot } from "../../auth/authService";
import Pagination from "../../components/common/Pagination";
import { usePermission, useLocalization } from '../../context/AbpContext';

const PAGE_SIZE_DEFAULT = 20;

interface UserEditorState {
  user?: IdentityUserDto;
  userName: string;
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
  password: string;
  isActive: boolean;
  roleNames: string[];
}

// ──────────────────────────────────────────────
// User Management View
// ──────────────────────────────────────────────
export const UserManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { user: authUser } = useAuthSnapshot();
  const { isGranted } = usePermission();
  const [users, setUsers] = useState<IdentityUserDto[]>([]);
  const [roles, setRoles] = useState<IdentityRoleDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const [editor, setEditor] = useState<UserEditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingUser, setDeletingUser] = useState<IdentityUserDto | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Parola sıfırlama, kullanıcı düzenleme drawer'ından AYRI tutulur: ayrı bir izin
  // (Shared.Users.ResetPassword) ve ayrı bir uç kullanır; düzenleme formuna gömülseydi
  // parolayı değiştirme yetkisi olmayan bir yönetici için alanı gizlemek gerekirdi.
  const [passwordResetUser, setPasswordResetUser] =
    useState<IdentityUserDto | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showResetNew, setShowResetNew] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_DEFAULT);

  // ── Fetch ──────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersResponse, rolesResponse] = await Promise.all([
        identityService.getUsers({
          filter: searchQuery.trim() || undefined,
          roleId: roleFilter || undefined,
          sorting: "userName asc",
          skipCount: (currentPage - 1) * pageSize,
          maxResultCount: pageSize,
        }),
        identityService.getRoles({ maxResultCount: 100 }),
      ]);
      const pageUsers = usersResponse.items || [];
      setUsers(pageUsers);
      setTotalCount(usersResponse.totalCount ?? pageUsers.length);
      setRoles(rolesResponse.items || []);
    } catch (err: unknown) {
      setError(parseApiError(err, "Kullanıcılar yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, roleFilter, searchQuery]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter]);

  // Derived stats
  const activeCount = useMemo(
    () => users.filter((u) => u.isActive).length,
    [users],
  );
  const passiveCount = useMemo(
    () => users.filter((u) => !u.isActive).length,
    [users],
  );

  const handleResetFilters = () => {
    setSearchQuery("");
    setRoleFilter("");
  };

  // ── Handlers ──────────────────────────────
  const handleOpenCreate = () => {
    setEditor({
      userName: "",
      name: "",
      surname: "",
      email: "",
      phoneNumber: "",
      password: "",
      isActive: true,
      roleNames: [],
    });
  };

  const handleOpenEdit = async (user: IdentityUserDto) => {
    try {
      const detail = await identityService.getUser(user.id);
      setEditor({
        user: detail,
        userName: detail.userName,
        name: detail.name || "",
        surname: detail.surname || "",
        email: detail.email || "",
        phoneNumber: detail.phoneNumber || "",
        password: "",
        isActive: detail.isActive,
        roleNames: detail.roleNames || [],
      });
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Kullanıcı bilgileri alınamadı.").message,
        type: "error",
      });
    }
  };

  const isCurrentUser = (user: IdentityUserDto) =>
    user.id === authUser?.id;

  const handleSave = async () => {
    if (
      !editor?.userName.trim() ||
      !editor.email.trim() ||
      (!editor.user && !editor.password)
    ) {
      setToast({
        message:
          "Kullanıcı adı, e-posta ve yeni kullanıcı için parola zorunludur.",
        type: "error",
      });
      return;
    }
    setSaving(true);
    try {
      if (editor.user) {
        const input: UpdateIdentityUserDto = {
          userName: editor.userName.trim(),
          name: editor.name.trim() || undefined,
          surname: editor.surname.trim() || undefined,
          email: editor.email.trim(),
          phoneNumber: editor.phoneNumber.trim() || undefined,
          roleNames: editor.roleNames,
          isActive: editor.isActive,
        };
        await identityService.updateUser(editor.user.id, input);
      } else {
        const input: CreateIdentityUserDto = {
          userName: editor.userName.trim(),
          name: editor.name.trim() || undefined,
          surname: editor.surname.trim() || undefined,
          email: editor.email.trim(),
          phoneNumber: editor.phoneNumber.trim() || undefined,
          password: editor.password,
          roleNames: editor.roleNames,
        };
        await identityService.createUser(input);
      }
      setEditor(null);
      setToast({ message: "Kullanıcı kaydedildi.", type: "success" });
      await fetchUsers();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Kullanıcı kaydedilemedi.").message,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingUser) return;
    if (isCurrentUser(deletingUser)) {
      setDeletingUser(null);
      setToast({ message: "Kendi hesabınızı silemezsiniz.", type: "error" });
      return;
    }
    setIsDeleting(true);
    try {
      await identityService.deleteUser(deletingUser.id);
      setDeletingUser(null);
      setToast({ message: "Kullanıcı silindi.", type: "success" });
      await fetchUsers();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Kullanıcı silinemedi.").message,
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const closePasswordReset = () => {
    setPasswordResetUser(null);
    setNewPassword("");
    setConfirmPassword("");
    setShowResetNew(false);
    setShowResetConfirm(false);
  };

  const handleResetPassword = async () => {
    if (!passwordResetUser) return;

    // Uzunluk/karmaşıklık kuralları BİLİNÇLİ olarak burada tekrarlanmaz - tek doğruluk
    // kaynağı sunucudaki Abp.Identity.Password.* ayarlarıdır (kiracı bazında değişebilir).
    // Burada yalnızca sunucunun bilemeyeceği şey doğrulanır: iki alanın tutarlılığı.
    if (newPassword !== confirmPassword) {
      setToast({
        message: l("PasswordsDoNotMatch", "Girdiğiniz parolalar eşleşmiyor."),
        type: "error",
      });
      return;
    }

    setIsResettingPassword(true);
    try {
      await userPasswordService.resetPassword(passwordResetUser.id, {
        newPassword,
      });
      closePasswordReset();
      setToast({
        message: l(
          "UserPasswordResetSuccessfully",
          "Kullanıcının parolası sıfırlandı.",
        ),
        type: "success",
      });
    } catch (err: unknown) {
      setToast({
        message: parseApiError(
          err,
          l("UserPasswordCouldNotBeReset", "Parola sıfırlanamadı."),
          l,
        ).message,
        type: "error",
      });
    } finally {
      setIsResettingPassword(false);
    }
  };

  const toggleRole = (roleName: string) => {
    setEditor((current) =>
      current
        ? {
            ...current,
            roleNames: current.roleNames.includes(roleName)
              ? current.roleNames.filter((name) => name !== roleName)
              : [...current.roleNames, roleName],
          }
        : current,
    );
  };

  const columns: Column<IdentityUserDto>[] = [
    {
      key: "userName",
      title: "Kullanıcı",
      render: (user) => {
        const fullName =
          [user.name, user.surname].filter(Boolean).join(" ") || user.userName;
        const initial = (fullName.charAt(0) || "U").toUpperCase();
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-bold text-blue-700 shadow-2xs">
              {initial}
            </div>
            <div>
              <p className="font-semibold text-slate-800">{fullName}</p>
              <p className="text-xs text-slate-500">@{user.userName}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "email",
      title: "E-posta",
      render: (user) => (
        <span className="text-xs font-medium text-slate-600">
          {user.email || "—"}
        </span>
      ),
    },
    {
      key: "roleNames",
      title: "Roller",
      render: (user) => {
        if (!user.roleNames || user.roleNames.length === 0) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {user.roleNames.map((role) => (
              <span
                key={role}
                className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700"
              >
                {role}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "isActive",
      title: "Durum",
      render: (user) => (
        <StatusBadge status={user.isActive ? "active" : "passive"} />
      ),
    },
  ];

  const canCreate = isGranted("AbpIdentity.Users.Create");
  const canUpdate = isGranted("AbpIdentity.Users.Update");
  const canDelete = isGranted("AbpIdentity.Users.Delete");
  // ABP'nin AbpIdentity.Users.Update izninden AYRI - parola sıfırlama şube (OU) kapsamlı,
  // kendi ucu ve kendi izni var (bkz. userPasswordService).
  const canResetPassword = isGranted("Shared.Users.ResetPassword");

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        title={l('UserManagement', 'Kullanıcı Yönetimi')}
        description={l('ManageSystemUsersRolesAndAccess', 'Sistem kullanıcılarını, rollerini, erişim bilgilerini ve hesap durumlarını yönetin.')}
        icon={UserRound}
        iconColor="text-blue-600"
        badgeBgClass="bg-blue-500/10"
        badgeBorderClass="border-blue-500/20"
        actions={
          canCreate && (
            <button
              type="button"
              className="btn btn-primary shadow-2xs"
              onClick={handleOpenCreate}
            >
              <Plus size={16} />
              <span>{l('NewUser', 'Yeni Kullanıcı')}</span>
            </button>
          )
        }
      />

      {/* Stats Summary */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalUsers', 'Toplam Kullanıcı')}
          value={loading ? "…" : totalCount}
          icon={Users}
          iconColor="text-blue-600"
          iconBgClass="bg-blue-50"
          subtext={l('TotalSystemAccounts', 'Sistemdeki toplam hesaplar')}
        />
        <StatCard
          title={l('ActiveAccounts', 'Aktif Hesaplar')}
          value={loading ? "…" : activeCount}
          icon={UserCheck}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('ActiveUsersSubtext', 'Sisteme erişebilen kullanıcılar')}
        />
        <StatCard
          title={l('PassiveAccounts', 'Pasif Hesaplar')}
          value={loading ? "…" : passiveCount}
          icon={UserX}
          iconColor="text-slate-500"
          iconBgClass="bg-slate-100"
          subtext={l('PassiveUsersSubtext', 'Devre dışı bırakılanlar')}
        />
        <StatCard
          title={l('DefinedRoles', 'Tanımlı Roller')}
          value={roles.length}
          icon={Shield}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext={l('AssignableSecurityRoles', 'Atanabilir güvenlik rolleri')}
        />
      </StatsGrid>

      {/* Standard Application FilterBar */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Kullanıcı adı, isim veya e-posta ile ara..."
        dropdownFilters={[
          {
            key: "roleFilter",
            label: "Tüm Roller",
            placeholder: "Tüm Roller",
            value: roleFilter,
            options: roles.map((role) => ({
              value: role.id,
              label: role.name,
            })),
            onChange: setRoleFilter,
          },
        ]}
        onResetFilters={handleResetFilters}
      />

      {/* Data Table */}
      <DataTable
        data={users}
        columns={columns}
        keyExtractor={(user) => user.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchUsers()}
        emptyText="Arama kriterlerine uygun kullanıcı bulunamadı."
        actions={(user) => (
          <div className="flex items-center gap-1">
            {canUpdate && (
              <TableActionButton
                actionType="edit"
                title={l('Edit', 'Düzenle')}
                onClick={() => void handleOpenEdit(user)}
              />
            )}
            {canResetPassword && (
              <TableActionButton
                variant="soft-amber"
                icon={<KeyRound className="h-4 w-4" />}
                title={l("ResetPassword", "Parolayı Sıfırla")}
                // Sunucu da kendine sıfırlamayı reddeder (Shared:UserPassword:CannotResetSelf);
                // bu, o kuralın istemci tarafındaki simetriğidir - kendi parolası için
                // kullanıcı Profilim ekranını kullanır (mevcut parola sorulur).
                disabled={isCurrentUser(user)}
                onClick={() => {
                  setNewPassword("");
                  setConfirmPassword("");
                  setPasswordResetUser(user);
                }}
              />
            )}
            {canDelete && (
              <TableActionButton
                actionType="delete"
                title="Sil"
                disabled={isCurrentUser(user)}
                onClick={() => setDeletingUser(user)}
              />
            )}
          </div>
        )}
      />

      {totalCount > pageSize && (
        <Pagination
          currentPage={currentPage}
          totalCount={totalCount}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setCurrentPage(1);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
        />
      )}

      {/* Create / Edit Drawer */}
      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={editor?.user ? "Kullanıcı Düzenle" : "Yeni Kullanıcı Oluştur"}
        subtitle={
          editor?.user
            ? `@${editor.user.userName} kullanıcısının bilgilerini güncelleyin`
            : "Sisteme yeni bir kullanıcı hesabı ekleyin"
        }
        icon={UserRound}
        widthClass="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={() => setEditor(null)}
            >
              Vazgeç
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label={l('Username', 'Kullanıcı adı')} required>
              <input
                className="form-input w-full"
                placeholder={l('ExampleUsername', 'Örn: ahmet.yilmaz')}
                value={editor?.userName || ""}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, userName: event.target.value }
                      : current,
                  )
                }
              />
            </FormField>
            <FormField label="E-posta adresi" required>
              <input
                type="email"
                className="form-input w-full"
                placeholder={l('ExampleEmail', 'Örn: ahmet@example.com')}
                value={editor?.email || ""}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, email: event.target.value }
                      : current,
                  )
                }
              />
            </FormField>
            <FormField label="Ad">
              <input
                className="form-input w-full"
                placeholder={l('ExampleFirstName', 'Örn: Ahmet')}
                value={editor?.name || ""}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, name: event.target.value }
                      : current,
                  )
                }
              />
            </FormField>
            <FormField label="Soyad">
              <input
                className="form-input w-full"
                placeholder={l('ExampleLastName', 'Örn: Yılmaz')}
                value={editor?.surname || ""}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, surname: event.target.value }
                      : current,
                  )
                }
              />
            </FormField>
            <FormField label={l('PhoneNumber', 'Telefon Numarası')}>
              <input
                className="form-input w-full"
                placeholder={l('ExamplePhoneNumber', 'Örn: +90 555 000 00 00')}
                value={editor?.phoneNumber || ""}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, phoneNumber: event.target.value }
                      : current,
                  )
                }
              />
            </FormField>
            {!editor?.user && (
              <FormField label="Parola" required>
                <input
                  type="password"
                  className="form-input w-full"
                  placeholder="En az 6 karakter"
                  value={editor?.password || ""}
                  onChange={(event) =>
                    setEditor((current) =>
                      current
                        ? { ...current, password: event.target.value }
                        : current,
                    )
                  }
                />
              </FormField>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              Atanacak Roller
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {roles.map((role) => {
                const isSelected = editor?.roleNames.includes(role.name) || false;
                return (
                  <label
                    key={role.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? "border-blue-300 bg-blue-50/60 font-semibold text-blue-900"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="text-sm">{role.name}</span>
                    <input
                      type="checkbox"
                      className="rounded text-blue-600 focus:ring-blue-500"
                      checked={isSelected}
                      onChange={() => toggleRole(role.name)}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {editor?.user && (
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {l("AccountStatus", "Hesap Durumu")}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {l(
                      "PassiveUserNote",
                      "Pasif yapılan kullanıcılar sisteme giriş yapamaz.",
                    )}
                  </p>
                </div>
                <Switch
                  checked={editor.isActive}
                  disabled={isCurrentUser(editor.user)}
                  onChange={(checked) =>
                    setEditor((current) =>
                      current ? { ...current, isActive: checked } : current,
                    )
                  }
                  size="md"
                />
              </div>
            </div>
          )}
        </div>
      </Drawer>

      {/* Parola Sıfırlama */}
      <Modal
        isOpen={Boolean(passwordResetUser)}
        onClose={() => !isResettingPassword && closePasswordReset()}
        maxWidthClass="max-w-md"
      >
        <ModalHeader
          title={l("ResetPassword", "Parolayı Sıfırla")}
          subtitle={
            passwordResetUser
              ? `@${passwordResetUser.userName}`
              : undefined
          }
          icon={KeyRound}
          iconColor="text-amber-600"
          badgeBgClass="bg-amber-500/10"
          badgeBorderClass="border-amber-500/20"
          onClose={() => !isResettingPassword && closePasswordReset()}
        />
        <ModalBody>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {l(
              "ResetPasswordExplanation",
              "Kullanıcının mevcut parolası sorulmaz. Belirlediğiniz yeni parolayı kullanıcıya güvenli bir kanaldan iletin; işlem kayıt altına alınır.",
            )}
          </p>

          <FormField
            label={l("NewPassword", "Yeni Parola")}
            htmlFor="reset-new-password"
            required
          >
            <div className="relative">
              <input
                id="reset-new-password"
                type={showResetNew ? "text" : "password"}
                autoComplete="new-password"
                className="form-input w-full pr-10"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                onClick={() => setShowResetNew(!showResetNew)}
                tabIndex={-1}
                aria-label={showResetNew ? l("HidePassword", "Gizle") : l("ShowPassword", "Göster")}
              >
                {showResetNew ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>

          <FormField
            label={l("ConfirmNewPassword", "Yeni Parola (Tekrar)")}
            htmlFor="reset-confirm-password"
            required
            error={
              confirmPassword && newPassword !== confirmPassword
                ? l("PasswordsDoNotMatch", "Girdiğiniz parolalar eşleşmiyor.")
                : null
            }
          >
            <div className="relative">
              <input
                id="reset-confirm-password"
                type={showResetConfirm ? "text" : "password"}
                autoComplete="new-password"
                className="form-input w-full pr-10"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                onClick={() => setShowResetConfirm(!showResetConfirm)}
                tabIndex={-1}
                aria-label={showResetConfirm ? l("HidePassword", "Gizle") : l("ShowPassword", "Göster")}
              >
                {showResetConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>

          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-300">
            <Shield size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {l(
                "ResetPasswordSignsOutUser",
                "Parola sıfırlandığında kullanıcının açık oturumları kapanır. PIN kodu bu işlemden etkilenmez.",
              )}
            </span>
          </div>
        </ModalBody>
        <ModalFooter
          onCancel={closePasswordReset}
          onSubmit={() => void handleResetPassword()}
          cancelText={l("Cancel", "Vazgeç")}
          submitText={l("ResetPassword", "Parolayı Sıfırla")}
          submitting={isResettingPassword}
          submitDisabled={!newPassword || !confirmPassword}
          submitIcon={KeyRound}
          noteText={l("RequiredFieldsNote", "Zorunlu alanları (*) doldurun.")}
        />
      </Modal>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingUser)}
        title={l('DeleteUser', 'Kullanıcıyı Sil')}
        message={
          <span>
            <strong>{deletingUser?.userName}</strong> kullanıcısını silmek
            istediğinize emin misiniz? Bu işlem geri alınamaz.
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setDeletingUser(null)}
      />
    </div>
  );
};

export default UserManagementView;
