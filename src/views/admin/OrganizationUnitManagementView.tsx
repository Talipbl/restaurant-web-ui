import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building,
  Building2,
  FolderTree,
  GitBranch,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import {
  organizationUnitService,
  type OrganizationUnitDto,
} from "../../api/services/shared/organizationUnitService";
import { usePermission, useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from "../../components/common/DataTable";
import Drawer from "../../components/common/Drawer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
import Select from "../../components/common/Select";
import { StatsGrid, StatCard } from "../../components/common/StatsCard";
import { parseApiError } from "../../utils/apiErrorHandler";
import OrganizationUnitMembersDrawer from "./components/OrganizationUnitMembersDrawer";

interface HierarchicalOrganizationUnit extends OrganizationUnitDto {
  depth: number;
  parentName: string;
}

interface EditorState {
  unit?: OrganizationUnitDto;
  displayName: string;
  parentId: string;
}

type ToastState = { message: string; type: "success" | "error" } | null;

function isDescendant(
  candidateParentId: string,
  unitId: string,
  unitsById: Map<string, OrganizationUnitDto>,
): boolean {
  let current = unitsById.get(candidateParentId);
  const visited = new Set<string>();

  while (current && current.parentId && !visited.has(current.id)) {
    if (current.parentId === unitId) return true;
    visited.add(current.id);
    current = unitsById.get(current.parentId);
  }

  return false;
}

// ──────────────────────────────────────────────
// Main Organization Unit View
// ──────────────────────────────────────────────
export const OrganizationUnitManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  // List state
  const [units, setUnits] = useState<OrganizationUnitDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [toast, setToast] = useState<ToastState>(null);

  // Drawer state
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [membersUnit, setMembersUnit] = useState<OrganizationUnitDto | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  // Delete state
  const [deletingUnit, setDeletingUnit] = useState<OrganizationUnitDto | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Fetch ──────────────────────────────────
  const fetchOrganizationUnits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await organizationUnitService.getPage({
        maxResultCount: 1000,
      });
      setUnits(response.items || []);
    } catch (err: unknown) {
      setError(parseApiError(err, "Organizasyon birimleri yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrganizationUnits();
  }, [fetchOrganizationUnits]);

  // ── Hierarchy ──────────────────────────────
  const hierarchy = useMemo<HierarchicalOrganizationUnit[]>(() => {
    const unitsById = new Map(units.map((unit) => [unit.id, unit]));
    const getDepth = (
      unit: OrganizationUnitDto,
      visited = new Set<string>(),
    ): number => {
      if (!unit.parentId || visited.has(unit.id)) return 0;
      const parent = unitsById.get(unit.parentId);
      return parent ? getDepth(parent, new Set([...visited, unit.id])) + 1 : 0;
    };

    return units
      .map((unit) => ({
        ...unit,
        depth: getDepth(unit),
        parentName: unit.parentId
          ? unitsById.get(unit.parentId)?.displayName || "Bilinmeyen Birim"
          : "Kök Birim",
      }))
      .sort(
        (left, right) =>
          left.code?.localeCompare(right.code || "") ||
          left.displayName.localeCompare(right.displayName, "tr"),
      );
  }, [units]);

  // Derived stats
  const rootCount = useMemo(
    () => units.filter((u) => !u.parentId).length,
    [units],
  );
  const subCount = useMemo(
    () => units.filter((u) => u.parentId).length,
    [units],
  );

  const selectableParents = useMemo(() => {
    const editingUnit = editor?.unit;
    if (!editingUnit) return hierarchy;
    const unitsById = new Map(units.map((unit) => [unit.id, unit]));
    return hierarchy.filter(
      (unit) =>
        unit.id !== editingUnit.id &&
        !isDescendant(unit.id, editingUnit.id, unitsById),
    );
  }, [editor?.unit, hierarchy, units]);

  // ── Handlers ──────────────────────────────
  const handleOpenCreate = () => setEditor({ displayName: "", parentId: "" });

  const handleOpenEdit = (unit: OrganizationUnitDto) => {
    setEditor({
      unit,
      displayName: unit.displayName,
      parentId: unit.parentId || "",
    });
  };

  const handleSave = async () => {
    if (!editor?.displayName.trim()) {
      setToast({ message: "Birim adı zorunludur.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      if (editor.unit) {
        await organizationUnitService.update(editor.unit.id, {
          displayName: editor.displayName.trim(),
        });
        const newParentId = editor.parentId || null;
        if (newParentId !== (editor.unit.parentId || null)) {
          await organizationUnitService.move(editor.unit.id, { newParentId });
        }
      } else {
        await organizationUnitService.create({
          displayName: editor.displayName.trim(),
          parentId: editor.parentId || null,
        });
      }
      setEditor(null);
      setToast({ message: "Organizasyon birimi kaydedildi.", type: "success" });
      await fetchOrganizationUnits();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Organizasyon birimi kaydedilemedi.")
          .message,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUnit) return;
    setIsDeleting(true);
    try {
      await organizationUnitService.remove(deletingUnit.id);
      setDeletingUnit(null);
      setToast({ message: "Organizasyon birimi silindi.", type: "success" });
      await fetchOrganizationUnits();
    } catch (err: unknown) {
      setToast({
        message: parseApiError(err, "Organizasyon birimi silinemedi.").message,
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // ── Columns ───────────────────────────────
  const columns: Column<HierarchicalOrganizationUnit>[] = [
    {
      key: "displayName",
      title: "Birim Adı",
      render: (unit) => (
        <div
          className="flex items-center gap-2.5"
          style={{ paddingLeft: `${unit.depth * 20}px` }}
        >
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border shadow-2xs ${
              unit.depth === 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
          >
            {unit.depth === 0 ? <Building2 size={16} /> : <GitBranch size={15} />}
          </div>
          <div>
            <p className="font-bold text-slate-900">{unit.displayName}</p>
            {unit.code && (
              <p className="font-mono text-xs text-slate-400">Kod: {unit.code}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "parentName",
      title: "Üst Birim Hiyerarşisi",
      render: (unit) => (
        <span
          className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
            unit.parentId
              ? "border-slate-200 bg-slate-50 text-slate-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {unit.parentName}
        </span>
      ),
    },
  ];

  const canCreate = isGranted("Shared.OrganizationUnits.Create");
  const canUpdate = isGranted("Shared.OrganizationUnits.Edit");
  const canDelete = isGranted("Shared.OrganizationUnits.Delete");
  const canManageMembers = isGranted(
    "Shared.OrganizationUnits.ManageUsers",
  );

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
        title="Organizasyon Birimleri"
        description={l('ManageUserMembershipsVia', 'Şube, departman ve operasyonel birim hiyerarşisi ile kullanıcı üyeliklerini yönetin.')}
        icon={Building2}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-500/10"
        badgeBorderClass="border-emerald-500/20"
        actions={
          canCreate && (
            <button
              type="button"
              className="btn btn-primary shadow-2xs"
              onClick={handleOpenCreate}
            >
              <Plus size={16} />
              <span>Yeni Birim</span>
            </button>
          )
        }
      />

      {/* Summary Stats */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Birim"
          value={loading ? "…" : units.length}
          icon={Building2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('DefinedOrganizationUnits', 'Tanımlı organizasyon birimleri')}
        />
        <StatCard
          title={l('RootUnits', 'Kök Birimler')}
          value={loading ? "…" : rootCount}
          icon={Building}
          iconColor="text-blue-600"
          iconBgClass="bg-blue-50"
          subtext={l('HeadquartersAndParentUnits', 'Ana merkez ve üst birimler')}
        />
        <StatCard
          title={l('SubUnitsAndBranches', 'Alt Birim & Şubeler')}
          value={loading ? "…" : subCount}
          icon={GitBranch}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
          subtext={l('DepartmentsAffiliatedBran', 'Departman ve bağlı şubeler')}
        />
        <StatCard
          title={l('MembershipInfrastructure', 'Üyelik Altyapısı')}
          value="AbpOu"
          icon={FolderTree}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
          subtext={l('UnitBasedMemberAssignment', 'Birim bazlı üye ataması')}
        />
      </StatsGrid>

      {/* Data Table */}
      <DataTable
        data={hierarchy}
        columns={columns}
        keyExtractor={(unit) => unit.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchOrganizationUnits()}
        showSearchHeader
        searchFields={["displayName", "parentName", "code"]}
        emptyText="Tanımlı organizasyon birimi bulunamadı."
        actions={(unit) => (
          <div className="flex items-center gap-1">
            {canManageMembers && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title={l('ManageMembers', 'Üyeleri yönet')}
                onClick={() => setMembersUnit(unit)}
              >
                <Users size={15} />
              </button>
            )}
            {canUpdate && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title={l('Edit', 'Düzenle')}
                onClick={() => handleOpenEdit(unit)}
              >
                <Pencil size={15} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="btn btn-secondary btn-icon text-rose-600"
                title="Sil"
                onClick={() => setDeletingUnit(unit)}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      />

      {/* Create / Edit Drawer */}
      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={editor?.unit ? "Birim Düzenle" : "Yeni Birim Oluştur"}
        subtitle={
          editor?.unit
            ? `${editor.unit.displayName} biriminin adını ve üst birim hiyerarşisini güncelleyin`
            : "Sisteme yeni bir şube veya departman birimi ekleyin"
        }
        icon={Building2}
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
              {saving ? "Kaydedildiği…" : "Kaydet"}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <FormField label={l('UnitName', 'Birim Adı')} required>
            <input
              className="form-input w-full"
              placeholder={l('ExKadikoyBranchKitchen', 'Örn: Kadıköy Şubesi, Mutfak Departmanı')}
              value={editor?.displayName || ""}
              onChange={(event) =>
                setEditor((current) =>
                  current
                    ? { ...current, displayName: event.target.value }
                    : current,
                )
              }
            />
          </FormField>

          <FormField label={l('ParentUnit', 'Üst Birim')}>
            <Select
              value={editor?.parentId || ""}
              placeholder={l('NoneMakeRootUnit', '(Yok - Kök Birim Yap)')}
              options={[
                { value: "", label: "(Yok - Kök Birim Yap)" },
                ...selectableParents.map((parent) => ({
                  value: parent.id,
                  label: `${"— ".repeat(parent.depth)}${parent.displayName}`,
                })),
              ]}
              onChange={(val) =>
                setEditor((current) =>
                  current ? { ...current, parentId: val } : current,
                )
              }
            />
          </FormField>
        </div>
      </Drawer>

      {/* Members Drawer */}
      <OrganizationUnitMembersDrawer
        isOpen={Boolean(membersUnit)}
        organizationUnit={membersUnit}
        onClose={() => setMembersUnit(null)}
        onMembershipChanged={fetchOrganizationUnits}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={Boolean(deletingUnit)}
        title="Organizasyon Birimini Sil"
        message={
          <span>
            <strong>{deletingUnit?.displayName}</strong> birimini silmek
            istediğinize emin misiniz? Bu birime bağlı alt birimler varsa silme işlemi engellenecektir.
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingUnit(null)}
      />
    </div>
  );
};

export default OrganizationUnitManagementView;
