import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Square,
  CheckSquare,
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
import StatusBadge from "../../components/common/StatusBadge";
import SearchInput from "../../components/common/SearchInput";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { parseApiError } from "../../utils/apiErrorHandler";
import { usePermission, useLocalization } from '../../context/AbpContext';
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
  const { l } = useLocalization();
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

  // Derived stats
  const defaultCount = useMemo(
    () => roles.filter((r) => r.isDefault).length,
    [roles],
  );
  const publicCount = useMemo(
    () => roles.filter((r) => r.isPublic).length,
    [roles],
  );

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
      title: "Rol Adı",
      render: (role) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-2xs">
            <KeyRound size={17} />
          </div>
          <div>
            <p className="font-bold text-slate-900">{role.name}</p>
            <p className="text-xs text-slate-500">
              ID: {role.id.substring(0, 8)}…
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "isDefault",
      title: "Varsayılan Atama",
      render: (role) => (
        <StatusBadge
          label={role.isDefault ? "Varsayılan" : "Özel Rol"}
          status={role.isDefault ? "active" : "info"}
        />
      ),
    },
    {
      key: "isPublic",
      title: "Erişim Tipi",
      render: (role) => (
        <StatusBadge
          label={role.isPublic ? "Genel" : "Gizli"}
          status={role.isPublic ? "active" : "passive"}
        />
      ),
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
        title={l('RolePermissionManagement', 'Rol ve İzin Yönetimi')}
        description={l('CreateRolesAndManagePermissionMatrix', 'Sistem rollerini oluşturun ve her rol için yetki izin matrisini yönetin.')}
        icon={KeyRound}
        iconColor="text-indigo-600"
        badgeBgClass="bg-indigo-500/10"
        badgeBorderClass="border-indigo-500/20"
        actions={
          canCreate && (
            <button
              type="button"
              className="btn btn-primary shadow-2xs"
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

      {/* Summary Stats */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Rol"
          value={loading ? "…" : roles.length}
          icon={KeyRound}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext={l('DefinedSecurityRoles', 'Tanımlı güvenlik rolleri')}
        />
        <StatCard
          title={l('DefaultRoles', 'Varsayılan Roller')}
          value={loading ? "…" : defaultCount}
          icon={ShieldCheck}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('AutoAssignedToNewMembers', 'Yeni üyelere otomatik atanan')}
        />
        <StatCard
          title="Genel Roller"
          value={loading ? "…" : publicCount}
          icon={Shield}
          iconColor="text-blue-600"
          iconBgClass="bg-blue-50"
          subtext={l('OpenSystemWide', 'Sistem genelinde açık')}
        />
        <StatCard
          title={l('PermissionMatrix', 'İzin Matrisi')}
          value="ABP Permissions"
          icon={ShieldCheck}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
          subtext={l('GranularAuthorization', 'Granüler yetkilendirme')}
        />
      </StatsGrid>

      {/* Table */}
      <DataTable
        data={roles}
        columns={columns}
        keyExtractor={(role) => role.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchRoles()}
        showSearchHeader
        searchFields={["name"]}
        emptyText="Tanımlı rol bulunamadı."
        actions={(role) => (
          <div className="flex items-center gap-1">
            {canUpdate && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title={l('ManagePermissionMatrix', 'İzin matrisini yönet')}
                onClick={() => void fetchPermissions(role)}
              >
                <ShieldCheck size={15} />
              </button>
            )}
            {canUpdate && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title={l('Edit', 'Düzenle')}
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

      {/* Create / Edit Role Drawer */}
      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={editor?.role ? "Rolü Düzenle" : "Yeni Rol Oluştur"}
        subtitle={
          editor?.role
            ? `${editor.role.name} rolünün temel ayarlarını değiştirin`
            : "Sisteme yeni bir güvenlik rolü ekleyin"
        }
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
          <FormField label={l('RoleName', 'Rol adı')} required>
            <input
              className="form-input w-full"
              placeholder={l('ExampleRoleNames', 'Örn: Garson, KasaSorumlusu, DepoMuduru')}
              value={editor?.name || ""}
              onChange={(event) =>
                setEditor((current) =>
                  current ? { ...current, name: event.target.value } : current,
                )
              }
            />
          </FormField>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                checked={editor?.isDefault || false}
                onChange={(event) =>
                  setEditor((current) =>
                    current
                      ? { ...current, isDefault: event.target.checked }
                      : current,
                  )
                }
              />
              <div>
                <p className="text-sm font-bold text-slate-800">
                  Varsayılan Rol
                </p>
                <p className="text-xs text-slate-500">
                  Yeni oluşturulan kullanıcılara bu rol otomatik olarak atanır.
                </p>
              </div>
            </label>

            <div className="border-t border-slate-200 pt-3">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                  checked={editor?.isPublic || false}
                  onChange={(event) =>
                    setEditor((current) =>
                      current
                        ? { ...current, isPublic: event.target.checked }
                        : current,
                    )
                  }
                />
                <div>
                  <p className="text-sm font-bold text-slate-800">Genel Rol</p>
                  <p className="text-xs text-slate-500">
                    Rolün sistem genelinde ve istemcilerde görünür kalmasını
                    sağlar.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </Drawer>

      {/* Permission Matrix Drawer */}
      <Drawer
        isOpen={Boolean(permissionRole)}
        onClose={handleClosePermissions}
        title={l('RolePermissionMatrix', 'Rol İzin Matrisi')}
        subtitle={`${permissionRole?.name || ""} rolüne ait izinleri yapılandırın`}
        icon={ShieldCheck}
        widthClass="max-w-3xl"
        footer={
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-500">
              {hasUnsavedPermissionChanges ? (
                <span className="text-amber-600">
                  ● Kaydedilmemiş değişiklikler var
                </span>
              ) : (
                <span className="text-emerald-600">
                  ✓ Tüm değişiklikler kaydedildi
                </span>
              )}
            </div>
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
                disabled={permissionsSaving || !hasUnsavedPermissionChanges}
                onClick={() => setConfirmingPermissions(true)}
              >
                {permissionsSaving ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}
              </button>
            </div>
          </div>
        }
      >
        {permissionsLoading ? (
          <div className="py-12 text-center text-slate-500">
            İzin matrisi yükleniyor…
          </div>
        ) : (
          <div className="space-y-4">
            {/* Standard SearchInput Component */}
            <SearchInput
              value={permissionQuery}
              onChange={setPermissionQuery}
              placeholder={l('SearchPermissionsPlaceholder', 'İzinlerde ara (örn: Users, Create, Order)...')}
            />

            {/* Groups */}
            <div className="space-y-3">
              {filteredPermissionGroups.map((group) => {
                const grantedCount = group.permissions.filter(
                  (p) => p.isGranted,
                ).length;
                const totalCount = group.permissions.length;
                const isAllGranted =
                  totalCount > 0 && grantedCount === totalCount;
                const percent = Math.round(
                  (grantedCount / (totalCount || 1)) * 100,
                );

                return (
                  <div
                    key={group.name}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                  >
                    <div className="flex items-center justify-between bg-slate-50/80 px-4 py-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="text-slate-600 hover:text-slate-900"
                          onClick={() => handleToggleGroup(group.name)}
                          title={l('SelectOrClearWholeGroup', 'Tüm grubu seç / kaldır')}
                        >
                          {isAllGranted ? (
                            <CheckSquare
                              size={18}
                              className="text-indigo-600"
                            />
                          ) : (
                            <Square size={18} className="text-slate-400" />
                          )}
                        </button>
                        <span className="font-bold text-slate-800 text-sm">
                          {group.displayName || group.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-500">
                          {grantedCount} / {totalCount} aktif (%{percent})
                        </span>
                      </div>
                    </div>

                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {group.permissions.map((perm) => (
                        <label
                          key={perm.name}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                            perm.isGranted
                              ? "border-indigo-200 bg-indigo-50/50 font-semibold text-indigo-950"
                              : "border-slate-100 bg-white text-slate-600 hover:border-slate-200"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                            checked={perm.isGranted}
                            onChange={() =>
                              handlePermissionToggle(group.name, perm.name)
                            }
                          />
                          <span className="leading-tight">
                            {perm.displayName || perm.name}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Drawer>

      {/* Delete Role Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deletingRole)}
        title={l('DeleteRole', 'Rolü Sil')}
        message={
          <span>
            <strong>{deletingRole?.name}</strong> rolünü silmek istediğinize
            emin misiniz?
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleDeleteRole}
        onClose={() => setDeletingRole(null)}
      />

      {/* Save Permissions Confirm */}
      <ConfirmDialog
        isOpen={confirmingPermissions}
        title={l('SavePermissionChanges', 'İzin Değişikliklerini Kaydet')}
        message={
          <span>
            <strong>{permissionRole?.name}</strong> rolü için yapılan izin
            değişikliklerini sunucuya kaydetmek üzeresiniz. Devam edilsin mi?
          </span>
        }
        confirmText="Kaydet"
        cancelText="Vazgeç"
        variant="info"
        loading={permissionsSaving}
        onConfirm={async () => {
          setConfirmingPermissions(false);
          await handleSavePermissions();
        }}
        onClose={() => setConfirmingPermissions(false)}
      />

      {/* Discard Permissions Confirm */}
      <ConfirmDialog
        isOpen={confirmingDiscard}
        title={l('UnsavedChanges', 'Kaydedilmemiş Değişiklikler')}
        message="Yaptığınız izin değişiklikleri kaydedilmedi. Kapatmak istediğinize emin misiniz?"
        confirmText="Kapat ve Çık"
        cancelText="Geri Dön"
        variant="danger"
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
