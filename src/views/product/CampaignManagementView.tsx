import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Tag,
  Percent,
  DollarSign,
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
  Package,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  campaignService,
  type CampaignDto,
} from '../../api/services/product/campaignService';
import {
  organizationUnitService,
  type OrganizationUnitLookupDto,
} from '../../api/services';
import CampaignFormDrawer, {
  DAYS_OF_WEEK,
  SALES_CHANNELS,
} from './components/CampaignFormDrawer';
import Toast from '../../components/common/Toast';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { CampaignDiscountType, MenuDaysOfWeek, SalesChannel } from '../../api/models/commerce';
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

export const CampaignManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted('Product.Products.Create');
  const canUpdate = isGranted('Product.Products.Update');
  const canDelete = isGranted('Product.Products.Delete');

  // Data States
  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [branches, setBranches] = useState<OrganizationUnitLookupDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [discountTypeFilter, setDiscountTypeFilter] = useState<'all' | CampaignDiscountType>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>('all');
  const [branchFilter, setBranchFilter] = useState<'all' | string>('all');

  // Drawer (Create & Edit) State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingCampaign, setEditingCampaign] = useState<CampaignDto | null>(null);

  // Delete Dialog States
  const [deletingCampaign, setDeletingCampaign] = useState<CampaignDto | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Toast Notification State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [campaignList, ouContext] = await Promise.all([
        campaignService.getList(),
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
      ]);
      setCampaigns(campaignList || []);
      setBranches(ouContext?.accessibleOrganizationUnits || []);
    } catch (err: any) {
      setError(parseApiError(err, 'Kampanyalar yüklenirken bir hata oluştu.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCampaigns();
  }, [fetchCampaigns]);

  // Handlers for Drawer & Actions
  const handleOpenCreate = () => {
    setEditingCampaign(null);
    setDrawerMode('create');
    setIsDrawerOpen(true);
  };

  const handleOpenEdit = (campaign: CampaignDto) => {
    setEditingCampaign(campaign);
    setDrawerMode('edit');
    setIsDrawerOpen(true);
  };

  const handleToggleActive = async (campaign: CampaignDto) => {
    try {
      if (campaign.isActive) {
        await campaignService.deactivate(campaign.id);
        setToast({ message: `"${campaign.name}" pasifleştirildi.`, type: 'success' });
      } else {
        await campaignService.activate(campaign.id);
        setToast({ message: `"${campaign.name}" aktifleştirildi.`, type: 'success' });
      }
      await fetchCampaigns();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Durum güncellenirken hata oluştu.');
      setToast({ message: parsed.message, type: 'error' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingCampaign) return;
    setDeleteLoading(true);
    try {
      await campaignService.delete(deletingCampaign.id);
      setToast({ message: `"${deletingCampaign.name}" silindi.`, type: 'success' });
      setDeletingCampaign(null);
      await fetchCampaigns();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Kampanya silinirken hata oluştu.');
      setToast({ message: parsed.message, type: 'error' });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSaveSuccess = (saved: CampaignDto) => {
    setIsDrawerOpen(false);
    setToast({
      message: drawerMode === 'create' ? `"${saved.name}" kampanyası oluşturuldu.` : `"${saved.name}" güncellendi.`,
      type: 'success',
    });
    void fetchCampaigns();
  };

  // Branch Name Resolver
  const resolveBranchNames = (branchIds?: string[]): string => {
    if (!branchIds || branchIds.length === 0) return 'Tüm Şubeler';
    return branchIds
      .map((id) => {
        const found = branches.find((b) => b.id === id);
        return found ? found.displayName || found.id : id;
      })
      .join(', ');
  };

  // Scope Formatter
  const formatScope = (c: CampaignDto): string => {
    const parts: string[] = [];
    if (c.categoryIds && c.categoryIds.length > 0) {
      parts.push(`${c.categoryIds.length} Kategori`);
    }
    if (c.menuIds && c.menuIds.length > 0) {
      parts.push(`${c.menuIds.length} Menü`);
    }
    if (c.productVariantIds && c.productVariantIds.length > 0) {
      parts.push(`${c.productVariantIds.length} Varyant`);
    }
    if (parts.length === 0) return 'Tüm Ürünler (Menü Geneli)';
    return parts.join(' • ');
  };

  // Filtered Campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.name && c.name.toLowerCase().includes(q);
        const matchCode = c.code && c.code.toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }

      // Status
      if (statusFilter === 'active' && !c.isActive) return false;
      if (statusFilter === 'passive' && c.isActive) return false;

      // Discount Type
      if (discountTypeFilter !== 'all' && c.discountType !== discountTypeFilter) return false;

      // Channel
      if (channelFilter !== 'all') {
        if (c.salesChannels && c.salesChannels.length > 0 && !c.salesChannels.includes(channelFilter)) {
          return false;
        }
      }

      // Branch
      if (branchFilter !== 'all') {
        if (c.organizationUnitIds && c.organizationUnitIds.length > 0 && !c.organizationUnitIds.includes(branchFilter)) {
          return false;
        }
      }

      return true;
    });
  }, [campaigns, searchQuery, statusFilter, discountTypeFilter, channelFilter, branchFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter((c) => c.isActive).length;
    const percentage = campaigns.filter((c) => c.discountType === CampaignDiscountType.Percentage).length;
    const fixedAmount = campaigns.filter((c) => c.discountType === CampaignDiscountType.FixedAmount).length;
    return { total, active, percentage, fixedAmount };
  }, [campaigns]);

  // Table Columns
  const columns: Column<CampaignDto>[] = [
    {
      key: 'name',
      title: 'Kampanya Adı & Kodu',
      sortable: true,
      render: (row) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <span>{row.name}</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 font-semibold">{row.code}</div>
        </div>
      ),
    },
    {
      key: 'discount',
      title: 'İndirim Tutarı / Oranı',
      render: (row) => (
        <div>
          {row.discountType === CampaignDiscountType.Percentage ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              <Percent size={12} />
              <span>%{row.discountValue} İndirim</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <DollarSign size={12} />
              <span>₺{Number(row.discountValue).toFixed(2)} İndirim</span>
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'timing',
      title: 'Zaman & Günler',
      render: (row) => {
        const hasDates = Boolean(row.validFrom || row.validTo);
        const hasTimes = Boolean(row.startTime && row.endTime);
        const isOvernight = row.startTime && row.endTime && row.startTime > row.endTime;

        return (
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-1.5 text-slate-700 font-medium">
              <Calendar size={13} className="text-slate-400 shrink-0" />
              <span>
                {hasDates
                  ? `${row.validFrom ? row.validFrom.split('T')[0] : 'Süresiz'} ➔ ${
                      row.validTo ? row.validTo.split('T')[0] : 'Süresiz'
                    }`
                  : 'Sürekli Geçerli'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock size={12} className="text-slate-400 shrink-0" />
              <span>
                {hasTimes ? `${row.startTime?.substring(0, 5)} - ${row.endTime?.substring(0, 5)}` : '24 Saat'}
              </span>
              {isOvernight && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                  <Moon size={9} />
                  <span>Gece</span>
                </span>
              )}
              <span>•</span>
              <span className="font-semibold text-slate-700">{formatDaysOfWeek(row.applicableDays)}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'org_channel',
      title: 'Şube & Kanal Kapsamı',
      render: (row) => (
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1 text-slate-700">
            <Building2 size={12} className="text-slate-400 shrink-0" />
            <span className="truncate max-w-[180px]" title={resolveBranchNames(row.organizationUnitIds)}>
              {resolveBranchNames(row.organizationUnitIds)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Radio size={11} className="text-slate-400 shrink-0" />
            <span className="truncate max-w-[180px]" title={formatSalesChannels(row.salesChannels)}>
              {formatSalesChannels(row.salesChannels)}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'scope',
      title: 'Ürün Kapsamı',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Package size={13} className="text-slate-400 shrink-0" />
          <span className="text-xs text-slate-700 font-medium truncate max-w-[180px]">
            {formatScope(row)}
          </span>
        </div>
      ),
    },
    {
      key: 'order',
      title: 'Sıra',
      sortable: true,
      render: (row) => <span className="text-xs font-mono text-slate-600 font-bold">{row.displayOrder}</span>,
    },
    {
      key: 'status',
      title: 'Durum',
      render: (row) => (
        <StatusBadge
          status={row.isActive ? 'active' : 'passive'}
          label={row.isActive ? 'Aktif' : 'Pasif'}
        />
      ),
    },
    {
      key: 'actions',
      title: 'İşlemler',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {/* Activate / Deactivate Toggle */}
          {canUpdate && (
            <button
              type="button"
              onClick={() => handleToggleActive(row)}
              title={row.isActive ? 'Pasifleştir' : 'Aktifleştir'}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                row.isActive
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                  : 'text-slate-400 bg-slate-50 hover:bg-slate-100 border-slate-200'
              }`}
            >
              <Power size={13} />
            </button>
          )}

          {/* Edit */}
          {canUpdate && (
            <button
              type="button"
              onClick={() => handleOpenEdit(row)}
              title={l('EditCampaign', 'Kampanyayı Düzenle')}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Edit size={13} />
            </button>
          )}

          {/* Delete */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeletingCampaign(row)}
              title={l('DeleteCampaign', 'Kampanyayı Sil')}
              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
        title={l('CampaignAndAutoDiscountManagement', 'Kampanya & Otomatik İndirim Yönetimi')}
        subtitle={l('AutoOrderLineDiscountsByTimeBranchChannelProduct', 'Zaman, şube, kanal, ürün ve kategori bazlı otomatik sipariş satırı indirimleri')}
        icon={Tag}
        actions={
          canCreate && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="btn btn-primary flex items-center gap-1.5"
            >
              <Plus size={16} />
              <span>Yeni Kampanya Ekle</span>
            </button>
          )
        }
      />

      {/* Statistics Cards */}
      <StatsGrid>
        <StatCard
          title="Toplam Kampanya"
          value={stats.total}
          icon={Tag}
          iconColor="text-slate-600"
          iconBgClass="bg-slate-100"
        />
        <StatCard
          title="Aktif Kampanyalar"
          value={stats.active}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('PercentageDiscounts', 'Yüzdelik İndirimler')}
          value={stats.percentage}
          icon={Percent}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
        <StatCard
          title={l('FixedAmountDiscounts', 'Sabit Tutar İndirimleri')}
          value={stats.fixedAmount}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
      </StatsGrid>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {/* Search Box */}
          <div className="relative md:col-span-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ad veya kod ile ara..."
              className="form-input text-xs pl-8.5 w-full"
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

          {/* Discount Type Filter */}
          <div>
            <select
              value={discountTypeFilter}
              onChange={(e) =>
                setDiscountTypeFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllDiscountTypes', 'Tüm İndirim Tipleri')}</option>
              <option value={CampaignDiscountType.Percentage}>{l('PercentageDiscount', 'Yüzdelik (%) İndirim')}</option>
              <option value={CampaignDiscountType.FixedAmount}>{l('FixedAmountDiscount', 'Sabit (₺) İndirim')}</option>
            </select>
          </div>

          {/* Channel Filter */}
          <div>
            <select
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as SalesChannel))
              }
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllSalesChannels', 'Tüm Satış Kanalları')}</option>
              {SALES_CHANNELS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>

          {/* Branch Filter */}
          <div>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="form-select text-xs w-full"
            >
              <option value="all">{l('AllBranchesOption', 'Tüm Şubeler')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.displayName || b.id}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Campaigns Data Table */}
      <DataTable
        columns={columns}
        data={filteredCampaigns}
        loading={loading}
        error={error}
        onRetry={fetchCampaigns}
        keyExtractor={(item) => item.id}
        emptyText="Kayıtlı kampanya bulunamadı"
        emptySubtext="Sipariş satırlarına otomatik indirim uygulamak için yeni bir kampanya tanımlayınız."
      />

      {/* Form Drawer (Create & Edit) */}
      <CampaignFormDrawer
        isOpen={isDrawerOpen}
        mode={drawerMode}
        campaign={editingCampaign}
        onClose={() => setIsDrawerOpen(false)}
        onSuccess={handleSaveSuccess}
        onError={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingCampaign)}
        title={l('DeleteCampaign', 'Kampanyayı Sil')}
        message={`"${deletingCampaign?.name}" kampanyasını silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.`}
        confirmLabel="Evet, Sil"
        cancelLabel="Vazgeç"
        variant="danger"
        isLoading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingCampaign(null)}
      />
    </div>
  );
};

export default CampaignManagementView;
