import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  MoreVertical,
  Power,
  DollarSign,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { usePermission , useLocalization} from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { supplierService, type SupplierDto } from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Pagination from '../../components/common/Pagination';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';
import SupplierDetailDrawer from './components/SupplierDetailDrawer';
import SupplierFormDrawer from './components/SupplierFormDrawer';

const PAGE_SIZE_DEFAULT = 20;

// ──────────────────────────────────────────────
// Three-dot Dropdown Menu
// ──────────────────────────────────────────────
interface SupplierMenuProps {
  supplier: SupplierDto;
  onToggleStatus: (s: SupplierDto) => void;
  onDelete: (s: SupplierDto) => void;
  isGranted: (p: string) => boolean;
}

const SupplierActionsMenu: React.FC<SupplierMenuProps> = ({
  supplier,
  onToggleStatus,
  onDelete,
  isGranted,
}) => {
  const { l } = useLocalization();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const canUpdate = isGranted('Inventory.Suppliers.Update');
  const canDelete = isGranted('Inventory.Suppliers.Delete');

  if (!canUpdate && !canDelete) return null;

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        id={`supplier-menu-btn-${supplier.id}`}
        className="btn btn-secondary btn-icon"
        title="Daha Fazla"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <MoreVertical size={15} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-40 bg-white border border-slate-200 rounded-xl shadow-xl py-1 min-w-[180px] animate-in fade-in zoom-in-95 duration-100">
          {canUpdate && (
            <button
              type="button"
              id={`supplier-toggle-${supplier.id}`}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-left hover:bg-slate-50 transition-colors cursor-pointer"
              onClick={() => {
                setOpen(false);
                onToggleStatus(supplier);
              }}
            >
              <Power
                size={14}
                className={supplier.isActive ? 'text-amber-500' : 'text-emerald-500'}
              />
              <span className={supplier.isActive ? 'text-amber-700' : 'text-emerald-700'}>
                {supplier.isActive ? 'Pasife Al' : 'Aktifleştir'}
              </span>
            </button>
          )}

          {canUpdate && canDelete && (
            <div className="my-1 border-t border-slate-100" />
          )}

          {canDelete && (
            <button
              type="button"
              id={`supplier-delete-${supplier.id}`}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-left text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              onClick={() => {
                setOpen(false);
                onDelete(supplier);
              }}
            >
              <Trash2 size={14} />
              <span>{l('DeleteSupplier', 'Tedarikçiyi Sil')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ──────────────────────────────────────────────
// Main View
// ──────────────────────────────────────────────
export const SupplierManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  // List state
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_DEFAULT);

  // Detail drawer
  const [detailSupplier, setDetailSupplier] = useState<SupplierDto | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Form drawer
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [formSupplier, setFormSupplier] = useState<SupplierDto | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Delete confirm
  const [deletingSupplier, setDeletingSupplier] = useState<SupplierDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Fetch ──────────────────────────────────
  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isActive =
        statusFilter === 'active' ? true : statusFilter === 'passive' ? false : undefined;

      const res = await supplierService.getList({
        filter: searchQuery.trim() || undefined,
        isActive,
        sorting: 'title asc',
        skipCount: (currentPage - 1) * pageSize,
        maxResultCount: pageSize,
      });

      setSuppliers(res.items || []);
      setTotalCount(res.totalCount ?? (res.items?.length ?? 0));
    } catch (err: any) {
      const parsed = parseApiError(err, 'Tedarikçi listesi alınamadı.');
      setError(parsed);
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, currentPage, pageSize]);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  // ── Summary metrics ────────────────────────
  const activeCount = suppliers.filter((s) => s.isActive).length;
  const passiveCount = suppliers.filter((s) => !s.isActive).length;
  const withPricingCount = suppliers.filter(
    (s) => s.pricedIngredientCount && s.pricedIngredientCount > 0
  ).length;

  // ── Handlers ──────────────────────────────
  const handleOpenDetail = (s: SupplierDto) => {
    setDetailSupplier(s);
    setIsDetailOpen(true);
  };

  const handleOpenCreate = () => {
    setFormMode('create');
    setFormSupplier(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (s: SupplierDto) => {
    setFormMode('edit');
    setFormSupplier(s);
    setIsFormOpen(true);
  };

  const handleFormSuccess = async (result: SupplierDto, mode: 'create' | 'edit') => {
    setToast({
      message:
        mode === 'create'
          ? `"${result.title}" başarıyla oluşturuldu.`
          : `"${result.title}" başarıyla güncellendi.`,
      type: 'success',
    });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['supplier-lookup'] });
    await fetchSuppliers();
  };

  const handleToggleStatus = async (s: SupplierDto) => {
    try {
      if (s.isActive) {
        await supplierService.deactivate(s.id);
        setToast({ message: `"${s.title}" pasif duruma alındı.`, type: 'success' });
      } else {
        await supplierService.activate(s.id);
        setToast({ message: `"${s.title}" aktif duruma getirildi.`, type: 'success' });
      }
      queryClient.invalidateQueries({ queryKey: ['supplier-lookup'] });
      await fetchSuppliers();
    } catch (err: any) {
      const parsed = parseApiError(err);
      setToast({ message: parsed.message, type: 'error' });
    }
  };

  const handleDeleteRequest = (s: SupplierDto) => {
    setDeletingSupplier(s);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSupplier) return;
    setIsDeleting(true);
    try {
      await supplierService.delete(deletingSupplier.id);
      setToast({
        message: `"${deletingSupplier.title}" başarıyla silindi.`,
        type: 'success',
      });
      setDeletingSupplier(null);
      queryClient.invalidateQueries({ queryKey: ['supplier-lookup'] });
      await fetchSuppliers();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Tedarikçi silinemedi.');
      // Check if delete was blocked by related records
      if (
        parsed.code === 'Supplier:HasRelatedRecords' ||
        parsed.code === 'App:Supplier:CannotDelete' ||
        parsed.title === 'Tedarikçi Silinemez' ||
        parsed.statusCode === 400 ||
        parsed.statusCode === 409
      ) {
        setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
        setDeletingSupplier(null);
      } else {
        setToast({ message: parsed.message, type: 'error' });
        setDeletingSupplier(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  // ── Columns ───────────────────────────────
  const columns: Column<SupplierDto>[] = [
    {
      key: 'title',
      title: 'Firma Ünvanı',
      sortable: true,
      render: (s) => (
        <div
          className="cursor-pointer group"
          onClick={() => handleOpenDetail(s)}
        >
          <span className="font-bold text-slate-900 group-hover:text-emerald-600 transition-colors block text-sm">
            {s.title}
          </span>
          {s.code && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 mt-0.5 inline-block rounded bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
              {s.code}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'identityNumber',
      title: 'VKN / TCKN',
      render: (s) => {
        return (
          <div>
            <span className="font-mono text-xs text-slate-800 font-semibold">{s.identityNumber}</span>
            {s.taxOffice && (
              <span className="text-[11px] text-slate-400 block truncate max-w-[140px]">
                {s.taxOffice}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'contactPerson',
      title: 'Yetkili & İletişim',
      render: (s) => (
        <div className="text-xs space-y-0.5">
          {s.contactPerson && (
            <span className="font-semibold text-slate-800 block">{s.contactPerson}</span>
          )}
          {s.phoneNumber && (
            <a
              href={`tel:${s.phoneNumber}`}
              className="font-mono text-slate-500 hover:text-emerald-600 transition-colors block"
              onClick={(e) => e.stopPropagation()}
            >
              {s.phoneNumber}
            </a>
          )}
          {!s.contactPerson && !s.phoneNumber && (
            <span className="text-slate-400 italic">—</span>
          )}
        </div>
      ),
    },
    {
      key: 'pricedIngredientCount',
      title: 'Fiyat Listesi',
      render: (s) => {
        const count = s.pricedIngredientCount ?? 0;
        if (count === 0)
          return <span className="text-slate-400 text-xs">{l('Undefined', 'Tanımsız')}</span>;
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
            <DollarSign size={11} />
            {count} malzeme
          </span>
        );
      },
    },
    {
      key: 'isActive',
      title: 'Durum',
      sortable: true,
      render: (s) => (
        <StatusBadge
          status={s.isActive ? 'active' : 'passive'}
          label={s.isActive ? 'Aktif' : 'Pasif'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Page Header */}
      <PageHeader
        title={l('SupplierManagement', 'Tedarikçi Yönetimi')}
        description={l('ContractedSupplierFirmsDesc', 'Anlaşmalı tedarikçi firmalar, VKN/TCKN bilgileri ve malzeme fiyat listeleri.')}
        icon={Truck}
        actions={
          isGranted('Inventory.Suppliers.Create') && (
            <button
              type="button"
              id="create-supplier-btn"
              className="btn btn-primary"
              onClick={handleOpenCreate}
            >
              <Plus size={16} />
              <span>{l('NewSupplier', 'Yeni Tedarikçi')}</span>
            </button>
          )
        }
      />

      {/* Stat Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalSuppliers', 'Toplam Tedarikçi')}
          value={totalCount}
          icon={Truck}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title={l('ActiveSuppliers', 'Aktif Tedarikçiler')}
          value={activeCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('InactiveSuppliers', 'Pasif Tedarikçiler')}
          value={passiveCount}
          icon={XCircle}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title="Fiyat Listeli Firmalar"
          value={withPricingCount}
          icon={DollarSign}
          iconColor="text-violet-600"
          iconBgClass="bg-violet-50"
        />
      </StatsGrid>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Search */}
          <div className="relative sm:col-span-2">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              id="supplier-search"
              placeholder={l('SearchByCompanyTitleCodeOrTaxId', 'Firma ünvanı, kod veya VKN/TCKN ile ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
            />
          </div>

          {/* Status Filter */}
          <select
            id="supplier-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer appearance-none"
          >
            <option value="all">{l('AllStatusesOption', 'Tüm Durumlar')}</option>
            <option value="active">{l('ActiveOnly', 'Yalnızca Aktif')}</option>
            <option value="passive">{l('InactiveOnly', 'Yalnızca Pasif')}</option>
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <span className="font-bold block">{error.title}</span>
              <p className="text-rose-700 text-[11px]">{error.message}</p>
            </div>
          </div>
          <button type="button" className="btn btn-danger text-xs" onClick={fetchSuppliers}>
            <RefreshCw size={13} />
            <span>Tekrar Dene</span>
          </button>
        </div>
      )}

      {/* Data Table */}
      <DataTable
        data={suppliers}
        columns={columns}
        keyExtractor={(s) => s.id}
        loading={loading}
        emptyText="Henüz tedarikçi kaydı bulunmuyor."
        emptySubtext="Yeni bir tedarikçi oluşturmak için 'Yeni Tedarikçi' butonunu kullanın."
        actions={(s) => (
          <div className="flex items-center gap-1">
            {/* Detail */}
            <button
              type="button"
              id={`supplier-detail-${s.id}`}
              className="btn btn-secondary btn-icon"
              title={l('ViewDetails', 'Detayları Görüntüle')}
              onClick={() => handleOpenDetail(s)}
            >
              <Eye size={15} />
            </button>

            {/* Edit */}
            {isGranted('Inventory.Suppliers.Update') && (
              <button
                type="button"
                id={`supplier-edit-${s.id}`}
                className="btn btn-secondary btn-icon"
                title={l('Edit', 'Düzenle')}
                onClick={() => handleOpenEdit(s)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
            )}

            {/* Three-dot menu */}
            <SupplierActionsMenu
              supplier={s}
              onToggleStatus={handleToggleStatus}
              onDelete={handleDeleteRequest}
              isGranted={isGranted}
            />
          </div>
        )}
      />

      {/* Pagination */}
      {totalCount > pageSize && (
        <Pagination
          currentPage={currentPage}
          totalCount={totalCount}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(ps) => {
            setPageSize(ps);
            setCurrentPage(1);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
        />
      )}

      {/* Detail Drawer */}
      <SupplierDetailDrawer
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setDetailSupplier(null);
        }}
        supplier={detailSupplier}
        onEdit={(s) => {
          setIsDetailOpen(false);
          handleOpenEdit(s);
        }}
        onToggleStatus={handleToggleStatus}
        onRefreshList={fetchSuppliers}
      />

      {/* Create/Edit Form Drawer */}
      <SupplierFormDrawer
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        mode={formMode}
        supplier={formSupplier}
        onSuccess={handleFormSuccess}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingSupplier)}
        title={l('DeleteSupplier', 'Tedarikçiyi Sil')}
        message={
          <span>
            <strong>"{deletingSupplier?.title}"</strong> tedarikçisini silmek istediğinize emin
            misiniz?{' '}
            <span className="text-slate-500">{l('ActionCannotBeUndone', 'Bu işlem geri alınamaz.')}</span>
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingSupplier(null)}
      />
    </div>
  );
};

export default SupplierManagementView;
