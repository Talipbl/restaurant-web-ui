import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Edit,
  Trash2,
  Power,
  Search,
  Filter,
  Layers,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  Building2,
  Radio,
  Sparkles,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  menuService,
  type MenuDto,
} from '../../api/services/product/menuService';
import {
  organizationUnitService,
  type OrganizationUnitLookupDto,
} from '../../api/services';
import MenuFormDrawer, {
  DAYS_OF_WEEK,
  SALES_CHANNELS,
} from './components/MenuFormDrawer';
import Toast from '../../components/common/Toast';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { MenuDaysOfWeek, SalesChannel } from '../../api/models/commerce';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

export function formatDaysOfWeek(mask: number): string {
  if (!mask || mask === 0) return 'Hiçbir gün';
  if (mask === MenuDaysOfWeek.All || mask === 127) return 'Her gün';
  const selected = DAYS_OF_WEEK.filter((d) => (mask & d.bit) === d.bit);
  if (selected.length === 5 && !(mask & MenuDaysOfWeek.Saturday) && !(mask & MenuDaysOfWeek.Sunday)) {
    return 'Hafta içi';
  }
  if (selected.length === 2 && (mask & MenuDaysOfWeek.Saturday) && (mask & MenuDaysOfWeek.Sunday)) {
    return 'Hafta sonu';
  }
  return selected.map((d) => d.short).join(', ');
}

export function formatSalesChannels(channels?: SalesChannel[]): string {
  if (!channels || channels.length === 0) return 'Tüm Kanallar';
  return channels
    .map((c) => {
      const match = SALES_CHANNELS.find((sc) => sc.id === c);
      return match ? match.label : `Kanal ${c}`;
    })
    .join(', ');
}

export const MenuManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted('Product.Products.Create');
  const canUpdate = isGranted('Product.Products.Update');
  const canDelete = isGranted('Product.Products.Delete');

  // Data States
  const [menus, setMenus] = useState<MenuDto[]>([]);
  const [branches, setBranches] = useState<OrganizationUnitLookupDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>('all');
  const [branchFilter, setBranchFilter] = useState<'all' | string>('all');

  // Drawer (Create & Edit) State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingMenu, setEditingMenu] = useState<MenuDto | null>(null);

  // Delete Dialog States
  const [deletingMenu, setDeletingMenu] = useState<MenuDto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Toast Notification State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchMenus = async () => {
    setLoading(true);
    setError(null);
    try {
      const [menuList, ouCtx] = await Promise.all([
        menuService.getList(),
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
      ]);
      setMenus(menuList || []);
      setBranches(ouCtx.accessibleOrganizationUnits || []);
    } catch (err: any) {
      setMenus([]);
      const parsed = parseApiError(err, 'Menü listesi sunucudan alınamadı.');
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
    fetchMenus();
  }, []);

  // Filtered List
  const filteredMenus = useMemo(() => {
    return menus.filter((m) => {
      // Search
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = (m.name || '').toLowerCase().includes(query);
        const matchesCode = (m.code || '').toLowerCase().includes(query);
        if (!matchesName && !matchesCode) return false;
      }

      // Status
      if (statusFilter === 'active' && !m.isActive) return false;
      if (statusFilter === 'passive' && m.isActive) return false;

      // Sales Channel
      if (channelFilter !== 'all') {
        const hasChannel = (m.salesChannels || []).length === 0 || (m.salesChannels || []).includes(channelFilter);
        if (!hasChannel) return false;
      }

      // Branch
      if (branchFilter !== 'all') {
        const hasBranch = (m.organizationUnitIds || []).length === 0 || (m.organizationUnitIds || []).includes(branchFilter);
        if (!hasBranch) return false;
      }

      return true;
    });
  }, [menus, searchQuery, statusFilter, channelFilter, branchFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = menus.length;
    const active = menus.filter((m) => m.isActive).length;
    const overnight = menus.filter(
      (m) => m.startTime && m.endTime && m.startTime.substring(0, 5) > m.endTime.substring(0, 5)
    ).length;
    const totalVariants = menus.reduce((acc, m) => acc + (m.items?.length || 0), 0);
    return { total, active, overnight, totalVariants };
  }, [menus]);

  // Actions
  const handleOpenCreateDrawer = () => {
    setDrawerMode('create');
    setEditingMenu(null);
    setIsDrawerOpen(true);
  };

  const handleOpenEditDrawer = (menuItem: MenuDto) => {
    setDrawerMode('edit');
    setEditingMenu(menuItem);
    setIsDrawerOpen(true);
  };

  const handleFormSuccess = (savedMenu: MenuDto) => {
    const actionText = drawerMode === 'edit' ? 'güncellendi' : 'oluşturuldu';
    setToast({
      message: `"${savedMenu.name}" menüsü başarıyla ${actionText}.`,
      type: 'success',
    });
    setIsDrawerOpen(false);
    fetchMenus();
  };

  const handleToggleActive = async (menuItem: MenuDto) => {
    try {
      const nextActive = !menuItem.isActive;
      if (nextActive) {
        await menuService.activate(menuItem.id);
      } else {
        await menuService.deactivate(menuItem.id);
      }
      setToast({
        message: `"${menuItem.name}" menüsü ${nextActive ? 'aktifleştirildi' : 'pasifleştirildi'}.`,
        type: 'success',
      });
      fetchMenus();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Menü durumu güncellenemedi.');
      setToast({
        message: parsed.message,
        type: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingMenu) return;
    setDeleteLoading(true);
    try {
      await menuService.delete(deletingMenu.id);
      setToast({
        message: `"${deletingMenu.name}" menüsü başarıyla silindi.`,
        type: 'success',
      });
      setDeletingMenu(null);
      fetchMenus();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Menü silinemedi.');
      setToast({
        message: parsed.message,
        type: 'error',
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // Table Columns
  const columns: Column<MenuDto>[] = [
    {
      key: 'name',
      header: 'Menü Adı & Kodu',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 text-xs">{row.name}</span>
          <span className="text-[11px] font-mono text-slate-500 font-semibold">{row.code}</span>
        </div>
      ),
    },
    {
      key: 'timeRange',
      header: 'Saat Aralığı',
      sortable: false,
      render: (row) => {
        if (!row.startTime && !row.endTime) {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
              <Clock size={11} />
              <span>{l('AllDay24h', 'Tüm Gün (24s)')}</span>
            </span>
          );
        }
        const s = row.startTime ? row.startTime.substring(0, 5) : '00:00';
        const e = row.endTime ? row.endTime.substring(0, 5) : '00:00';
        const isOvernight = s > e;

        if (isOvernight) {
          return (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
              <Moon size={12} className="text-purple-600" />
              <span>{s} - {e} (Gece Menüsü)</span>
            </div>
          );
        }

        return (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Sun size={12} className="text-emerald-600" />
            <span>{s} - {e}</span>
          </div>
        );
      },
    },
    {
      key: 'applicableDays',
      header: 'Geçerli Günler',
      sortable: false,
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700">
          {formatDaysOfWeek(row.applicableDays)}
        </span>
      ),
    },
    {
      key: 'organizationUnitIds',
      header: 'Şube Kapsamı',
      sortable: false,
      render: (row) => {
        const count = (row.organizationUnitIds || []).length;
        if (count === 0) {
          return (
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Tüm Şubeler
            </span>
          );
        }
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            {count} Şube
          </span>
        );
      },
    },
    {
      key: 'salesChannels',
      header: 'Satış Kanalları',
      sortable: false,
      render: (row) => {
        const count = (row.salesChannels || []).length;
        if (count === 0) {
          return (
            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
              Tüm Kanallar
            </span>
          );
        }
        return (
          <span className="text-xs font-medium text-slate-700">
            {formatSalesChannels(row.salesChannels)}
          </span>
        );
      },
    },
    {
      key: 'items',
      header: 'Varyant Sayısı',
      sortable: false,
      render: (row) => {
        const count = row.items?.length || 0;
        return (
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
            {count} Varyant
          </span>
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
              onClick={() => setDeletingMenu(row)}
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
        title={l('MenuManagementLabel', 'Menü Yönetimi')}
        description={l('ConfigureMenusByTimeDayBranchAndChannel', 'Satışa sunulacak ürün varyantlarını saat aralığı, haftalık günler, şube ve satış kanalına göre menülerle yapılandırın.')}
        icon={Calendar}
        actions={
          canCreate && (
            <button
              type="button"
              onClick={handleOpenCreateDrawer}
              className="btn btn-primary text-xs flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>{l('AddNewMenu', 'Yeni Menü Ekle')}</span>
            </button>
          )
        }
      />

      {/* Statistics Cards */}
      <StatsGrid>
        <StatCard
          title={l('TotalMenus', 'Toplam Menü')}
          value={stats.total}
          icon={Calendar}
          color="indigo"
          description={l('AllDefinedTimeAndBranchMenus', 'Tanımlı tüm zaman/şube menüleri')}
        />
        <StatCard
          title={l('ActiveMenus', 'Aktif Menüler')}
          value={stats.active}
          icon={CheckCircle2}
          color="emerald"
          description="POS ve kanallarda aktif olanlar"
        />
        <StatCard
          title={l('NightMenus', 'Gece Menüleri')}
          value={stats.overnight}
          icon={Moon}
          color="purple"
          description={l('OvernightRangesSpanningNextDay', 'Ertesi güne sarkan gece aralıkları')}
        />
        <StatCard
          title={l('TotalVariantScope', 'Toplam Varyant Kapsamı')}
          value={stats.totalVariants}
          icon={Sparkles}
          color="sky"
          description={l('VariantsLinkedToMenus', 'Menülere bağlanmış ürün varyantları')}
        />
      </StatsGrid>

      {/* Filters Bar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={l('SearchByMenuNameOrCode', 'Menü adı veya kodu ara...')}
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

          {/* Sales Channel Filter */}
          <div>
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as SalesChannel))
              }
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllSalesChannels', 'Tüm Satış Kanalları')}</option>
              <option value={SalesChannel.InStore}>Salon (Masa)</option>
              <option value={SalesChannel.Phone}>Gel-Al / Telefon</option>
              <option value={SalesChannel.OnlinePlatform}>Online Platform</option>
            </select>
          </div>

          {/* Branch Filter */}
          <div>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="form-select text-xs w-full"
            >
              <option value="all">Tüm Şubeler ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.displayName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={filteredMenus}
        loading={loading}
        emptyMessage="Herhangi bir menü kaydı bulunamadı."
        keyExtractor={(item) => item.id}
      />

      {/* Create / Edit Drawer */}
      <MenuFormDrawer
        isOpen={isDrawerOpen}
        menu={editingMenu}
        mode={drawerMode}
        onClose={() => setIsDrawerOpen(false)}
        onSuccess={handleFormSuccess}
        onError={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingMenu)}
        onClose={() => setDeletingMenu(null)}
        onConfirm={handleConfirmDelete}
        title={l('DeleteMenu', 'Menüyü Sil')}
        message={`"${deletingMenu?.name}" menüsünü silmek istediğinize emin misiniz?`}
        confirmText={deleteLoading ? 'Siliniyor...' : 'Evet, Sil'}
        cancelText="Vazgeç"
        variant="danger"
      />
    </div>
  );
};

export default MenuManagementView;
