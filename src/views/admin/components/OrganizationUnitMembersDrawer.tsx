import { useLocalization } from '../../../context/AbpContext';
import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, UserCheck, Users } from "lucide-react";
import {
  organizationUnitService,
  type OrganizationUnitDto,
  type OrganizationUnitUserDto,
  type UserLookupDto,
} from "../../../api/services/shared/organizationUnitService";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Drawer from "../../../components/common/Drawer";
import Toast from "../../../components/common/Toast";
import Select from "../../../components/common/Select";
import SearchInput from "../../../components/common/SearchInput";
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
  const { l } = useLocalization();
  const [members, setMembers] = useState<OrganizationUnitUserDto[]>([]);
  const [availableUsers, setAvailableUsers] = useState<UserLookupDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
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
          maxResultCount: 200,
        }),
        organizationUnitService.getAvailableUsers({
          organizationUnitId: organizationUnit.id,
          maxResultCount: 200,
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

  const filteredMembers = members.filter((user) => {
    if (!memberSearch.trim()) return true;
    const query = memberSearch.toLowerCase();
    const name = getMemberName(user).toLowerCase();
    const email = (user.email || "").toLowerCase();
    const userName = (user.userName || "").toLowerCase();
    return name.includes(query) || email.includes(query) || userName.includes(query);
  });

  const availableUserOptions = availableUsers.map((user) => ({
    value: user.id,
    label: `${getMemberName(user)}${user.email ? ` (${user.email})` : ""}`,
  }));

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
        title={l('UnitMemberManagement', 'Birim Üye Yönetimi')}
        subtitle={`${organizationUnit?.displayName || ""} birimine kullanıcı atayın veya mevcut üyeleri yönetin`}
        icon={Users}
        widthClass="max-w-xl"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
            >
              Kapat
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Add user card */}
          <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <label
              htmlFor="organization-unit-user"
              className="mb-2 block text-xs font-bold uppercase tracking-wider text-emerald-800"
            >
              Yeni Kullanıcı Ata
            </label>
            <div className="flex items-center gap-2">
              <Select
                value={selectedUserId}
                options={availableUserOptions}
                placeholder={l('SelectAssignableUser', 'Atanabilir kullanıcı seçin…')}
                disabled={loading || adding}
                onChange={setSelectedUserId}
                className="flex-1 min-w-0"
              />
              <button
                type="button"
                className="btn btn-primary shrink-0 shadow-2xs"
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

          {/* Member list section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserCheck size={16} className="text-emerald-600" />
                <span>{l('AssignedUnitMembers', 'Atanmış Birim Üyeleri')}</span>
              </h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                {members.length} Üye
              </span>
            </div>

            {members.length > 5 && (
              <SearchInput
                value={memberSearch}
                onChange={setMemberSearch}
                placeholder={l('SearchMembers', 'Üyelerde ara…')}
              />
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                <Loader2 size={18} className="mr-2 animate-spin text-emerald-600" />
                Üyeler yükleniyor…
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                {memberSearch
                  ? "Arama kriterine uygun üye bulunamadı."
                  : "Bu organizasyon birimine henüz kullanıcı atanmamış."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-2xs">
                {filteredMembers.map((user) => {
                  const fullName = getMemberName(user);
                  const initial = (fullName.charAt(0) || "U").toUpperCase();
                  return (
                    <div
                      key={user.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 shadow-2xs">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {user.email || `@${user.userName}`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-icon text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                        title={l('RemoveFromUnit', 'Birimden çıkar')}
                        onClick={() => setRemovingUser(user)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(removingUser)}
        title={l('RemoveUserUnit', 'Kullanıcıyı Birimden Çıkar')}
        message={
          <span>
            <strong>{removingUser && getMemberName(removingUser)}</strong> isimli
            kullanıcıyı <strong>{organizationUnit?.displayName}</strong> biriminden
            çıkarmak istediğinize emin misiniz?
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
