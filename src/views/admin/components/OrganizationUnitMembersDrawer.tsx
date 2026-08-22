import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Users } from "lucide-react";
import {
  organizationUnitService,
  type OrganizationUnitDto,
  type OrganizationUnitUserDto,
  type UserLookupDto,
} from "../../../api/services/shared/organizationUnitService";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Drawer from "../../../components/common/Drawer";
import Toast from "../../../components/common/Toast";
import { parseApiError } from "../../../utils/apiErrorHandler";

interface OrganizationUnitMembersDrawerProps {
  isOpen: boolean;
  organizationUnit: OrganizationUnitDto | null;
  onClose: () => void;
  onMembershipChanged: () => Promise<void>;
}

type ToastState = { message: string; type: "success" | "error" } | null;

// ──────────────────────────────────────────────
// Organization Unit Membership Drawer
// ──────────────────────────────────────────────
export const OrganizationUnitMembersDrawer: React.FC<
  OrganizationUnitMembersDrawerProps
> = ({ isOpen, organizationUnit, onClose, onMembershipChanged }) => {
  const [members, setMembers] = useState<OrganizationUnitUserDto[]>([]);
  const [availableUsers, setAvailableUsers] = useState<UserLookupDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingUser, setRemovingUser] =
    useState<OrganizationUnitUserDto | null>(null);
  const [removing, setRemoving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  // ── Fetch ──────────────────────────────────
  const fetchMembership = useCallback(async () => {
    if (!organizationUnit) return;
    setLoading(true);
    try {
      const [membersResponse, availableUsersResponse] = await Promise.all([
        organizationUnitService.getUsers(organizationUnit.id, {
          maxResultCount: 100,
        }),
        organizationUnitService.getAvailableUsers({
          organizationUnitId: organizationUnit.id,
          maxResultCount: 100,
        }),
      ]);
      setMembers(membersResponse.items || []);
      setAvailableUsers(availableUsersResponse.items || []);
      setSelectedUserId("");
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Organizasyon birimi üyeleri yüklenemedi.")
          .message,
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [organizationUnit]);

  useEffect(() => {
    if (isOpen) void fetchMembership();
  }, [fetchMembership, isOpen]);

  // ── Handlers ──────────────────────────────
  const handleAddUser = async () => {
    if (!organizationUnit || !selectedUserId) return;
    setAdding(true);
    try {
      await organizationUnitService.addUser(
        organizationUnit.id,
        selectedUserId,
      );
      setToast({
        message: "Kullanıcı organizasyon birimine eklendi.",
        type: "success",
      });
      await Promise.all([fetchMembership(), onMembershipChanged()]);
    } catch (err: unknown) {
      setToast({
        message: parseApiError(
          err,
          "Kullanıcı organizasyon birimine eklenemedi.",
        ).message,
        type: "error",
      });
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!organizationUnit || !removingUser) return;
    setRemoving(true);
    try {
      await organizationUnitService.removeUser(
        organizationUnit.id,
        removingUser.id,
      );
      setRemovingUser(null);
      setToast({
        message: "Kullanıcı organizasyon biriminden çıkarıldı.",
        type: "success",
      });
      await Promise.all([fetchMembership(), onMembershipChanged()]);
    } catch (err: unknown) {
      setToast({
        message: parseApiError(
          err,
          "Kullanıcı organizasyon biriminden çıkarılamadı.",
        ).message,
        type: "error",
      });
    } finally {
      setRemoving(false);
    }
  };

  const getMemberName = (user: OrganizationUnitUserDto | UserLookupDto) =>
    [user.name, user.surname].filter(Boolean).join(" ") || user.userName;

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title="Üye Yönetimi"
        subtitle={organizationUnit?.displayName}
        icon={Users}
        widthClass="max-w-xl"
      >
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label
              htmlFor="organization-unit-user"
              className="mb-2 block text-sm font-semibold text-slate-800"
            >
              Kullanıcı ekle
            </label>
            <div className="flex gap-2">
              <select
                id="organization-unit-user"
                className="input min-w-0 flex-1"
                value={selectedUserId}
                disabled={loading || adding}
                onChange={(event) => setSelectedUserId(event.target.value)}
              >
                <option value="">Kullanıcı seçin</option>
                {availableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {getMemberName(user)} {user.email ? `(${user.email})` : ""}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!selectedUserId || loading || adding}
                onClick={() => void handleAddUser()}
              >
                {adding ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Plus size={16} />
                )}
                <span>Ekle</span>
              </button>
            </div>
          </section>
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Atanmış kullanıcılar
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                {members.length} kullanıcı
              </span>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                <Loader2 size={18} className="mr-2 animate-spin" />
                Üyeler yükleniyor…
              </div>
            ) : members.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                Bu organizasyon birimine henüz kullanıcı atanmamış.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {members.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {getMemberName(user)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.email || user.userName}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon text-rose-600"
                      title="Kullanıcıyı çıkar"
                      onClick={() => setRemovingUser(user)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </Drawer>
      <ConfirmDialog
        isOpen={Boolean(removingUser)}
        title="Kullanıcıyı çıkar"
        message={
          <span>
            <strong>{removingUser && getMemberName(removingUser)}</strong> bu
            organizasyon biriminden çıkarılacak.
          </span>
        }
        confirmText="Evet, Çıkar"
        cancelText="Vazgeç"
        variant="danger"
        loading={removing}
        onConfirm={handleConfirmRemove}
        onClose={() => setRemovingUser(null)}
      />
    </>
  );
};

export default OrganizationUnitMembersDrawer;
