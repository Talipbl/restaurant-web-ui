import React, { useState, useEffect, useMemo } from 'react';
import {
  Grid,
  Plus,
  Edit,
  Trash2,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Power,
  Search,
  Filter,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  modifierGroupService,
  type ModifierGroupDto,
} from '../../api/services/product/modifierGroupService';
import ModifierGroupFormDrawer from './components/ModifierGroupFormDrawer';
import Toast from '../../components/common/Toast';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { ModifierSelectionType } from '../../api/models/commerce';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export const ModifierGroupManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted('Product.Products.Create');
  const canUpdate = isGranted('Product.Products.Update');
  const canDelete = isGranted('Product.Products.Delete');

  // Data States
  const [modifierGroups, setModifierGroups] = useState<ModifierGroupDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'single' | 'multi'>('all');

  // Drawer (Create & Edit) State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingGroup, setEditingGroup] = useState<ModifierGroupDto | null>(null);

  // Delete Dialog States
  const [deletingGroup, setDeletingGroup] = useState<ModifierGroupDto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Toast Notification State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchModifierGroups = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await modifierGroupService.getList();
      setModifierGroups(data || []);
    } catch (err: any) {
      setModifierGroups([]);
      const parsed = parseApiError(err, 'Modifier grupları sunucudan alınamadı.');
      setError(parsed);
      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModifierGroups();
  }, []);

  // Filtered List
  const filteredGroups = useMemo(() => {
    return modifierGroups.filter((g) => {
      // Search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = (g.name || '').toLowerCase().includes(query);
        const matchesCode = (g.code || '').toLowerCase().includes(query);
        const matchesOption = (g.options || []).some((opt) =>
          (opt.name || '').toLowerCase().includes(query)
        );
        if (!matchesName && !matchesCode && !matchesOption) return false;
      }

      // Status
      if (statusFilter === 'active' && !g.isActive) return false;
      if (statusFilter === 'passive' && g.isActive) return false;

      // Selection Type
      if (typeFilter === 'single' && g.selectionType !== ModifierSelectionType.Single) return false;
      if (typeFilter === 'multi' && g.selectionType !== ModifierSelectionType.Multi) return false;

      return true;
    });
  }, [modifierGroups, searchQuery, statusFilter, typeFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = modifierGroups.length;
    const active = modifierGroups.filter((g) => g.isActive).length;
    const required = modifierGroups.filter((g) => g.isRequired).length;
    const totalOptions = modifierGroups.reduce((acc, g) => acc + (g.options?.length || 0), 0);
    return { total, active, required, totalOptions };
  }, [modifierGroups]);

  // Actions
  const handleOpenCreateDrawer = () => {
    setDrawerMode('create');
    setEditingGroup(null);
    setIsDrawerOpen(true);
  };

  const handleOpenEditDrawer = (group: ModifierGroupDto) => {
    setDrawerMode('edit');
    setEditingGroup(group);
    setIsDrawerOpen(true);
  };

  const handleFormSuccess = (savedGroup: ModifierGroupDto) => {
    const actionText = drawerMode === 'edit' ? 'güncellendi' : 'oluşturuldu';
    setToast({
      message: `"${savedGroup.name}" modifier grubu başarıyla ${actionText}.`,
      type: 'success',
    });
    setIsDrawerOpen(false);
    fetchModifierGroups();
  };

  const handleToggleActive = async (group: ModifierGroupDto) => {
    try {
      const nextActive = !group.isActive;
      if (nextActive) {
        await modifierGroupService.activate(group.id);
      } else {
        await modifierGroupService.deactivate(group.id);
      }
      setToast({
        message: `"${group.name}" grubu ${nextActive ? 'aktifleştirildi' : 'pasifleştirildi'}.`,
        type: 'success',
      });
      fetchModifierGroups();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Modifier grup durumu güncellenemedi.');
      setToast({
        message: parsed.message,
        type: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingGroup) return;
    setDeleteLoading(true);
    try {
      await modifierGroupService.delete(deletingGroup.id);
      setToast({
        message: `"${deletingGroup.name}" modifier grubu başarıyla silindi.`,
        type: 'success',
      });
      setDeletingGroup(null);
      fetchModifierGroups();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Modifier grubu silinemedi.');
      setToast({
        message: parsed.message,
        type: 'error',
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // Table Columns
  const columns: Column<ModifierGroupDto>[] = [
    {
      key: 'name',
      header: 'Grup Adı & Kodu',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 text-xs">{row.name}</span>
          <span className="text-[11px] font-mono text-slate-500 font-semibold">{row.code}</span>
        </div>
      ),
    },
    {
      key: 'selectionType',
      header: 'Seçim Tipi',
      sortable: true,
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${
            row.selectionType === ModifierSelectionType.Single
              ? 'bg-sky-50 text-sky-700 border-sky-200'
              : 'bg-purple-50 text-purple-700 border-purple-200'
          }`}
        >
          {row.selectionType === ModifierSelectionType.Single ? 'Tekli Seçim (1)' : 'Çoklu Seçim (2)'}
        </span>
      ),
    },
    {
      key: 'isRequired',
      header: 'Zorunluluk',
      sortable: true,
      render: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${
            row.isRequired
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          {row.isRequired ? 'Zorunlu' : 'İsteğe Bağlı'}
        </span>
      ),
    },
    {
      key: 'options',
      header: 'Seçenek Sayısı',
      sortable: false,
      render: (row) => {
        const count = row.options?.length || 0;
        return (
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
              {count} Seçenek
            </span>
            {count > 0 && (
              <span className="text-[11px] text-slate-400 max-w-[150px] truncate hidden md:inline-block" title={row.options.map((o) => o.name).join(', ')}>
                ({row.options.map((o) => o.name).join(', ')})
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'displayOrder',
      header: 'Sıra',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-medium text-slate-600">
          {row.displayOrder ?? 0}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'Durum',
      sortable: true,
      render: (row) => (
        <StatusBadge
          status={row.isActive ? 'active' : 'passive'}
          activeText="Aktif"
          passiveText="Pasif"
        />
      ),
    },
    {
      key: 'actions',
      header: 'İşlemler',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {canUpdate && (
            <button
              type="button"
              onClick={() => handleToggleActive(row)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                row.isActive
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                  : 'text-slate-500 bg-slate-100 border-slate-200 hover:bg-slate-200'
              }`}
              title={row.isActive ? 'Pasifleştir' : 'Aktifleştir'}
            >
              <Power size={13} />
            </button>
          )}

          {canUpdate && (
            <button
              type="button"
              onClick={() => handleOpenEditDrawer(row)}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-all border border-slate-200 cursor-pointer"
              title={l('Edit', 'Düzenle')}
            >
              <Edit size={13} />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeletingGroup(row)}
              className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-all border border-rose-200 cursor-pointer"
              title="Sil"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Page Header */}
      <PageHeader
        title={l('ModifierGroupsAndOptions', 'Modifier Grupları & Seçenekleri')}
        description={l('ManageModifierGroupsForProducts', 'POS sipariş ekranında ürünler için sunulacak ek malzeme, boyut, sos ve pişme tercihi gibi özelleştirme gruplarını yönetin.')}
        icon={Layers}
        actions={
          canCreate && (
            <button
              type="button"
              onClick={handleOpenCreateDrawer}
              className="btn btn-primary text-xs flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Yeni Modifier Grubu Ekle</span>
            </button>
          )
        }
      />

      {/* Statistics Cards */}
      <StatsGrid>
        <StatCard
          title="Toplam Modifier Grubu"
          value={stats.total}
          icon={Layers}
          color="indigo"
          description={l('AllModifierGroupsInSystem', 'Sistemdeki tüm özelleştirme grupları')}
        />
        <StatCard
          title="Aktif Gruplar"
          value={stats.active}
          icon={CheckCircle2}
          color="emerald"
          description={l('AvailableInPosMenus', 'POS menülerinde kullanılabilir')}
        />
        <StatCard
          title={l('RequiredSelectionGroups', 'Zorunlu Seçim Grupları')}
          value={stats.required}
          icon={AlertCircle}
          color="amber"
          description={l('RequiredInOrder', 'Siparişte seçilmesi zorunlu')}
        />
        <StatCard
          title={l('TotalOptionCount', 'Toplam Seçenek Sayısı')}
          value={stats.totalOptions}
          icon={Sparkles}
          color="sky"
          description={l('AllDefinedModifierOptions', 'Tanımlı tüm modifier opsiyonları')}
        />
      </StatsGrid>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={l('SearchByGroupNameCodeOrOption', 'Grup adı, kodu veya seçenek ara...')}
              className="form-input text-xs w-full pl-8"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllStatusesOption', 'Tüm Durumlar')}</option>
              <option value="active">{l('ActiveOnly', 'Yalnızca Aktif')}</option>
              <option value="passive">{l('InactiveOnly', 'Yalnızca Pasif')}</option>
            </select>
          </div>

          {/* Selection Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllSelectionTypes', 'Tüm Seçim Tipleri')}</option>
              <option value="single">{l('SingleSelect', 'Tekli Seçim (Single)')}</option>
              <option value="multi">{l('MultiSelect', 'Çoklu Seçim (Multi)')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={filteredGroups}
        loading={loading}
        emptyMessage="Herhangi bir modifier grubu bulunamadı."
        keyExtractor={(item) => item.id}
      />

      {/* Create / Edit Drawer */}
      <ModifierGroupFormDrawer
        isOpen={isDrawerOpen}
        group={editingGroup}
        mode={drawerMode}
        onClose={() => setIsDrawerOpen(false)}
        onSuccess={handleFormSuccess}
        onError={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingGroup)}
        onClose={() => setDeletingGroup(null)}
        onConfirm={handleConfirmDelete}
        title="Modifier Grubunu Sil"
        message={`"${deletingGroup?.name}" modifier grubunu silmek istediğinize emin misiniz? Bu işlem gruba bağlı tüm seçenekleri de silecektir.`}
        confirmText={deleteLoading ? 'Siliniyor...' : 'Evet, Sil'}
        cancelText="Vazgeç"
        variant="danger"
      />
    </div>
  );
};

export default ModifierGroupManagementView;
