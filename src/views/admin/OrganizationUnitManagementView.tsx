import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Pencil, Plus, Trash2, Users } from "lucide-react";
import {
  organizationUnitService,
  type OrganizationUnitDto,
} from "../../api/services/shared/organizationUnitService";
import { usePermission } from "../../context/AbpContext";
import DataTable, { type Column } from "../../components/common/DataTable";
import Drawer from "../../components/common/Drawer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import FormField from "../../components/common/FormField";
import PageHeader from "../../components/common/PageHeader";
import Toast from "../../components/common/Toast";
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
// Main View
// ──────────────────────────────────────────────
export const OrganizationUnitManagementView: React.FC = () => {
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
          ? unitsById.get(unit.parentId)?.displayName || "Bilinmeyen birim"
          : "Kök birim",
      }))
      .sort(
        (left, right) =>
          left.code?.localeCompare(right.code || "") ||
          left.displayName.localeCompare(right.displayName, "tr"),
      );
  }, [units]);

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
      title: "Organizasyon Birimi",
      render: (unit) => (
        <div style={{ paddingLeft: `${unit.depth * 20}px` }}>
          <span className="font-semibold text-slate-800">
            {unit.depth > 0 && <span className="mr-2 text-slate-400">└</span>}
            {unit.displayName}
          </span>
        </div>
      ),
    },
    { key: "code", title: "Kod", render: (unit) => unit.code || "—" },
    { key: "parentName", title: "Üst Birim" },
    {
      key: "memberCount",
      title: "Üyeler",
      render: (unit) => unit.memberCount ?? 0,
    },
    {
      key: "childCount",
      title: "Alt Birim",
      render: (unit) => unit.childCount ?? 0,
    },
  ];

  const canCreate = isGranted("Shared.OrganizationUnits.Create");
  const canEdit = isGranted("Shared.OrganizationUnits.Edit");
  const canDelete = isGranted("Shared.OrganizationUnits.Delete");
  const canManageUsers = isGranted("Shared.OrganizationUnits.ManageUsers");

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
        description="Şube ve departman hiyerarşisini yönetin."
        icon={Building2}
        actions={
          canCreate && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreate}
            >
              <Plus size={16} />
              <span>Yeni Birim</span>
            </button>
          )
        }
      />
      <DataTable
        data={hierarchy}
        columns={columns}
        keyExtractor={(unit) => unit.id}
        loading={loading}
        error={error}
        onRetry={() => void fetchOrganizationUnits()}
        showSearchHeader
        searchFields={["displayName", "code", "parentName"]}
        emptyText="Organizasyon birimi bulunamadı."
        emptySubtext="Yeni birim oluşturmak için 'Yeni Birim' butonunu kullanın."
        actions={(unit) => (
          <div className="flex items-center gap-1">
            {canManageUsers && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title="Üyeleri yönet"
                onClick={() => setMembersUnit(unit)}
              >
                <Users size={15} />
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                title="Düzenle"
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
      <Drawer
        isOpen={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={editor?.unit ? "Birim Düzenle" : "Yeni Organizasyon Birimi"}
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
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          <FormField label="Birim adı" required>
            <input
              className="input w-full"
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
          <FormField label="Üst birim">
            <select
              className="input w-full"
              value={editor?.parentId || ""}
              onChange={(event) =>
                setEditor((current) =>
                  current
                    ? { ...current, parentId: event.target.value }
                    : current,
                )
              }
            >
              <option value="">Kök birim</option>
              {selectableParents.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {"— ".repeat(unit.depth)}
                  {unit.displayName}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      </Drawer>
      <OrganizationUnitMembersDrawer
        isOpen={Boolean(membersUnit)}
        organizationUnit={membersUnit}
        onClose={() => setMembersUnit(null)}
        onMembershipChanged={fetchOrganizationUnits}
      />
      <ConfirmDialog
        isOpen={Boolean(deletingUnit)}
        title="Organizasyon birimini sil"
        message={
          <span>
            <strong>{deletingUnit?.displayName}</strong> silinecek. Alt birim
            veya üye ilişkileri varsa sunucu işlemi reddeder.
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
