import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  identityService,
  type CreateIdentityRoleDto,
  type IdentityRoleDto,
} from "../../api/services/identity/identityService";
import {
  permissionManagementService,
  type PermissionGroupDto,
} from "../../api/services/identity/permissionManagementService";
import DataTable, { type Column } from "../../components/common/DataTable";
import Drawer from "../../components/common/Drawer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
import { parseApiError } from "../../utils/apiErrorHandler";
import { usePermission } from "../../context/AbpContext";
import {
  filterPermissionGroups,
  getPermissionSnapshot,
  togglePermissionGroup,
} from "./utils/permissionMatrix";

interface RoleEditorState extends CreateIdentityRoleDto {
  role?: IdentityRoleDto;
}

// ──────────────────────────────────────────────
// Role Management View
// ──────────────────────────────────────────────
export const RoleManagementView: React.FC = () => {
  const { isGranted } = usePermission();
  const [roles, setRoles] = useState<IdentityRoleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const [editor, setEditor] = useState<RoleEditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingRole, setDeletingRole] = useState<IdentityRoleDto | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [permissionRole, setPermissionRole] = useState<IdentityRoleDto | null>(
    null,
  );
  const [permissionGroups, setPermissionGroups] = useState<
    PermissionGroupDto[]
  >([]);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [permissionsSaving, setPermissionsSaving] = useState(false);
  const [confirmingPermissions, setConfirmingPermissions] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [initialPermissionSnapshot, setInitialPermissionSnapshot] =
    useState("");
  const [permissionQuery, setPermissionQuery] = useState("");

  // ── Fetch ──────────────────────────────────
  const fetchRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await identityService.getRoles({ maxResultCount: 100 });
      setRoles(response.items || []);
    } catch (err: unknown) {
      setError(parseApiError(err, "Roller yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRoles();
  }, [fetchRoles]);

  const fetchPermissions = useCallback(async (role: IdentityRoleDto) => {
    setPermissionRole(role);
    setPermissionsLoading(true);
    try {
      const response = await permissionManagementService.getPermissions(
        "R",
        role.name,
      );
      const groups = response.groups || [];
      setPermissionGroups(groups);
      setInitialPermissionSnapshot(getPermissionSnapshot(groups));
      setPermissionQuery("");
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Rol izinleri yüklenemedi.").message,
        type: "error",
      });
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  // ── Handlers ──────────────────────────────
  const handleSaveRole = async () => {
    if (!editor?.name.trim()) {
      setToast({ message: "Rol adı zorunludur.", type: "error" });
      return;
    }

    setSaving(true);
    const input: CreateIdentityRoleDto = {
      name: editor.name.trim(),
      isDefault: editor.isDefault,
      isPublic: editor.isPublic,
    };

    try {
      if (editor.role) {
        await identityService.updateRole(editor.role.id, input);
      } else {
        await identityService.createRole(input);
      }
      setEditor(null);
      setToast({ message: "Rol kaydedildi.", type: "success" });
      await fetchRoles();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Rol kaydedilemedi.").message,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!deletingRole) return;
    setIsDeleting(true);
    try {
      await identityService.deleteRole(deletingRole.id);
      setDeletingRole(null);
      setToast({ message: "Rol silindi.", type: "success" });
      await fetchRoles();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Rol silinemedi.").message,
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePermissionToggle = (
    groupName: string,
    permissionName: string,
  ) => {
    setPermissionGroups((current) =>
      current.map((group) =>
        group.name !== groupName
          ? group
          : {
              ...group,
              permissions: group.permissions.map((permission) =>
                permission.name === permissionName
                  ? { ...permission, isGranted: !permission.isGranted }
                  : permission,
              ),
            },
      ),
    );
  };

  const handleSavePermissions = async () => {
    if (!permissionRole) return;
    setPermissionsSaving(true);
    try {
      await permissionManagementService.updatePermissions(
        "R",
        permissionRole.name,
        permissionGroups.flatMap((group) => group.permissions),
      );
      setInitialPermissionSnapshot(getPermissionSnapshot(permissionGroups));
      setToast({ message: "Rol izinleri güncellendi.", type: "success" });
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Rol izinleri güncellenemedi.").message,
        type: "error",
      });
    } finally {
      setPermissionsSaving(false);
    }
  };

  const handleToggleGroup = (groupName: string) => {
    setPermissionGroups((current) => togglePermissionGroup(current, groupName));
  };

  const filteredPermissionGroups = useMemo(
    () => filterPermissionGroups(permissionGroups, permissionQuery),
    [permissionGroups, permissionQuery],
  );

  const hasUnsavedPermissionChanges =
    getPermissionSnapshot(permissionGroups) !== initialPermissionSnapshot;

  const handleClosePermissions = () => {
    if (hasUnsavedPermissionChanges) {
      setConfirmingDiscard(true);
      return;
    }
    setPermissionRole(null);
  };

  const columns: Column<IdentityRoleDto>[] = [
    {
      key: "name",
      title: "Rol",
      render: (role) => (
        <span className="font-semibold text-slate-800">{role.name}</span>
      ),
    },
    {
      key: "isDefault",
      title: "Varsayılan",
      render: (role) => (role.isDefault ? "Evet" : "Hayır"),
    },
    {
      key: "isPublic",
      title: "Genel",
      render: (role) => (role.isPublic ? "Evet" : "Hayır"),
    },
  ];

  const canCreate = isGranted("AbpIdentity.Roles.Create");
  const canUpdate = isGranted("AbpIdentity.Roles.Update");
  const canDelete = isGranted("AbpIdentity.Roles.Delete");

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
        title="Rol ve İzin Yönetimi"
        description="Rolleri oluşturun ve her rolün yetki matrisini yönetin."
        icon={KeyRound}
        actions={
          canCreate && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                setEditor({ name: "", isDefault: false, isPublic: true })
              }
            >
              <Plus size={16} />
              <span>Yeni Rol</span>
            </button>
          )
        }
      />
      <DataTable
        data={roles}
        columns={columns}
        keyExtractor={(role) => role.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchRoles()}
        showSearchHeader
        searchFields={["name"]}
        emptyText="Rol bulunamadı."
        actions={(role) => (
          <div className="flex items-center gap-1">
            {canUpdate && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title="İzinleri yönet"
                onClick={() => void fetchPermissions(role)}
              >
                <ShieldCheck size={15} />
              </button>
            )}
            {canUpdate && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title="Düzenle"
                onClick={() =>
                  setEditor({
                    role,
                    name: role.name,
                    isDefault: role.isDefault,
                    isPublic: role.isPublic,
                  })
                }
              >
                <Pencil size={15} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="btn btn-secondary btn-icon text-rose-600"
                title="Sil"
                onClick={() => setDeletingRole(role)}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      />
      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={editor?.role ? "Rol Düzenle" : "Yeni Rol"}
        icon={KeyRound}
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
              onClick={() => void handleSaveRole()}
            >
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <FormField label="Rol adı" required>
            <input
              className="input w-full"
              value={editor?.name || ""}
              onChange={(event) =>
                setEditor((current) =>
                  current ? { ...current, name: event.target.value } : current,
                )
              }
            />
          </FormField>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={editor?.isDefault || false}
              onChange={(event) =>
                setEditor((current) =>
                  current
                    ? { ...current, isDefault: event.target.checked }
                    : current,
                )
              }
            />
            Yeni kullanıcılara varsayılan olarak ata
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={editor?.isPublic || false}
              onChange={(event) =>
                setEditor((current) =>
                  current
                    ? { ...current, isPublic: event.target.checked }
                    : current,
                )
              }
            />
            Genel rol
          </label>
        </div>
      </Drawer>
      <Drawer
        isOpen={Boolean(permissionRole)}
        onClose={handleClosePermissions}
        title="Rol İzinleri"
        subtitle={permissionRole?.name}
        icon={ShieldCheck}
        widthClass="max-w-xl"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline"
              disabled={permissionsSaving}
              onClick={handleClosePermissions}
            >
              Kapat
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={permissionsLoading || permissionsSaving}
              onClick={() => setConfirmingPermissions(true)}
            >
              {permissionsSaving ? "Kaydediliyor…" : "İzinleri Kaydet"}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {permissionsLoading ? (
            <p className="text-sm text-slate-500">İzinler yükleniyor…</p>
          ) : (
            <>
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  className="input w-full pl-9"
                  placeholder="Modül veya izin ara..."
                  value={permissionQuery}
                  onChange={(event) => setPermissionQuery(event.target.value)}
                />
              </div>

              {filteredPermissionGroups.map((group) => (
                <section key={group.name}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      {group.displayName}
                    </h3>
                    <button
                      type="button"
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                      onClick={() => handleToggleGroup(group.name)}
                    >
                      {group.permissions.every(
                        (permission) => permission.isGranted,
                      )
                        ? "Tümünü kaldır"
                        : "Tümünü seç"}
                    </button>
                  </div>
                  <div className="divide-y rounded-xl border border-slate-200">
                    {group.permissions.map((permission) => (
                      <label
                        key={permission.name}
                        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <span>{permission.displayName}</span>
                        <input
                          type="checkbox"
                          checked={permission.isGranted}
                          onChange={() =>
                            handlePermissionToggle(group.name, permission.name)
                          }
                        />
                      </label>
                    ))}
                  </div>
                </section>
              ))}

              {filteredPermissionGroups.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  Arama ile eşleşen izin bulunamadı.
                </p>
              )}
            </>
          )}
        </div>
      </Drawer>
      <ConfirmDialog
        isOpen={Boolean(deletingRole)}
        title="Rolü sil"
        message={
          <span>
            <strong>{deletingRole?.name}</strong> rolü silinecek.
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleDeleteRole}
        onClose={() => setDeletingRole(null)}
      />
      <ConfirmDialog
        isOpen={confirmingPermissions}
        title="İzin değişikliklerini onayla"
        message="Rol izinleri değiştiğinde ilgili kullanıcıların erişimleri güncellenir."
        confirmText="İzinleri Kaydet"
        cancelText="Vazgeç"
        variant="warning"
        loading={permissionsSaving}
        onConfirm={async () => {
          await handleSavePermissions();
          setConfirmingPermissions(false);
        }}
        onClose={() => setConfirmingPermissions(false)}
      />
      <ConfirmDialog
        isOpen={confirmingDiscard}
        title="Kaydedilmemiş izin değişiklikleri"
        message="Kaydedilmemiş izin değişiklikleri kaybolacak. Çekmeceyi kapatmak istiyor musunuz?"
        confirmText="Değişiklikleri At"
        cancelText="Düzenlemeye Devam Et"
        variant="warning"
        onConfirm={() => {
          setConfirmingDiscard(false);
          setPermissionRole(null);
        }}
        onClose={() => setConfirmingDiscard(false)}
      />
    </div>
  );
};

export default RoleManagementView;
