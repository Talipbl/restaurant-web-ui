import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pencil,
  Plus,
  RotateCcw,
  Search,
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
import Drawer from "../../components/common/Drawer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
import StatusBadge from "../../components/common/StatusBadge";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { parseApiError } from "../../utils/apiErrorHandler";
import { useAuthSnapshot } from "../../auth/authService";
import Pagination from "../../components/common/Pagination";
import { usePermission } from "../../context/AbpContext";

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

  const hasActiveFilters = Boolean(searchQuery || roleFilter);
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
    user.id === authUser?.profile?.sub;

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
        title="Kullanıcı Yönetimi"
        description="Sistem kullanıcılarını, rollerini, erişim bilgilerini ve hesap durumlarını yönetin."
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
              <span>Yeni Kullanıcı</span>
            </button>
          )
        }
      />

      {/* Stats Summary */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Kullanıcı"
          value={loading ? "…" : totalCount}
          icon={Users}
          iconColor="text-blue-600"
          iconBgClass="bg-blue-50"
          subtext="Sistemdeki toplam hesaplar"
        />
        <StatCard
          title="Aktif Hesaplar"
          value={loading ? "…" : activeCount}
          icon={UserCheck}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext="Sisteme erişebilen kullanıcılar"
        />
        <StatCard
          title="Pasif Hesaplar"
          value={loading ? "…" : passiveCount}
          icon={UserX}
          iconColor="text-slate-500"
          iconBgClass="bg-slate-100"
          subtext="Devre dışı bırakılanlar"
        />
        <StatCard
          title="Tanımlı Roller"
          value={roles.length}
          icon={Shield}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext="Atanabilir güvenlik rolleri"
        />
      </StatsGrid>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              className="input w-full pl-9 text-sm"
              placeholder="Kullanıcı adı, isim veya e-posta ile ara..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>
          <div className="w-full sm:w-56">
            <select
              className="input w-full text-sm"
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">Tüm Roller</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-outline text-xs"
            onClick={handleResetFilters}
          >
            <RotateCcw size={14} />
            <span>Filtreleri Temizle</span>
          </button>
        )}
      </div>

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
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title="Düzenle"
                onClick={() => void handleOpenEdit(user)}
              >
                <Pencil size={15} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="btn btn-secondary btn-icon text-rose-600"
                title="Sil"
                disabled={isCurrentUser(user)}
                onClick={() => setDeletingUser(user)}
              >
                <Trash2 size={15} />
              </button>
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
            <FormField label="Kullanıcı adı" required>
              <input
                className="input w-full"
                placeholder="Örn: ahmet.yilmaz"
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
                className="input w-full"
                placeholder="Örn: ahmet@example.com"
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
                className="input w-full"
                placeholder="Örn: Ahmet"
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
                className="input w-full"
                placeholder="Örn: Yılmaz"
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
            <FormField label="Telefon Numarası">
              <input
                className="input w-full"
                placeholder="Örn: +90 555 000 00 00"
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
                  className="input w-full"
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
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <label className="flex cursor-pointer items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Hesap Durumu
                  </p>
                  <p className="text-xs text-slate-500">
                    Pasif yapılan kullanıcılar sisteme giriş yapamaz.
                  </p>
                </div>
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded text-emerald-600 focus:ring-emerald-500"
                  checked={editor.isActive}
                  disabled={isCurrentUser(editor.user)}
                  onChange={(event) =>
                    setEditor((current) =>
                      current
                        ? { ...current, isActive: event.target.checked }
                        : current,
                    )
                  }
                />
              </label>
            </div>
          )}
        </div>
      </Drawer>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingUser)}
        title="Kullanıcıyı Sil"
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
