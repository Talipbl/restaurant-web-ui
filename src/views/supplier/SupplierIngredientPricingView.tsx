import { useLocalization } from '../../context/AbpContext';
import React, { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  Plus,
  Scale,
  Search,
  Truck,
  Package,
  Calendar,
  Clock,
  Trash2,
  Edit,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Layers,
  Filter,
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { type Column } from '../../components/common/DataTable';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Pagination from '../../components/common/Pagination';
import {
  supplierIngredientService,
  supplierService,
  ingredientService,
  type SupplierIngredientDto,
  type SupplierDto,
  type IngredientDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';
import SupplierIngredientFormDrawer from './components/SupplierIngredientFormDrawer';
import SupplierPriceComparisonDrawer from './components/SupplierPriceComparisonDrawer';

const PAGE_SIZE_DEFAULT = 20;

export const SupplierIngredientPricingView: React.FC = () => {
  const { l } = useLocalization();
  // List state
  const [items, setItems] = useState<SupplierIngredientDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Lookups for filters
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [selectedIngredientId, setSelectedIngredientId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_DEFAULT);

  // Form Drawer state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<SupplierIngredientDto | null>(null);

  // Comparison Drawer state
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [compareTarget, setCompareTarget] = useState<{
    id: string;
    name: string;
    unit: string;
  } | null>(null);

  // Delete Confirm Dialog state
  const [deletingItem, setDeletingItem] = useState<SupplierIngredientDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load lookups once
  useEffect(() => {
    const loadLookups = async () => {
      try {
        const [supRes, ingRes] = await Promise.all([
          supplierService.getList({ maxResultCount: 300 }),
          ingredientService.getList({ maxResultCount: 500 }),
        ]);
        setSuppliers(supRes.items || []);
        setIngredients(ingRes.items || []);
      } catch {
        // non-blocking
      }
    };
    loadLookups();
  }, []);

  // Fetch prices with filters
  const fetchPrices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isActive =
        statusFilter === 'active' ? true : statusFilter === 'passive' ? false : undefined;

      const res = await supplierIngredientService.getList({
        supplierId: selectedSupplierId || undefined,
        ingredientDefinitionId: selectedIngredientId || undefined,
        isActive,
        skipCount: (currentPage - 1) * pageSize,
        maxResultCount: pageSize,
      });

      let loadedItems = res.items || [];

      // If client-side search query is entered, filter by title/name/code
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        loadedItems = loadedItems.filter(
          (x) =>
            (x.supplierTitle && x.supplierTitle.toLowerCase().includes(q)) ||
            (x.ingredientName && x.ingredientName.toLowerCase().includes(q)) ||
            (x.ingredientCode && x.ingredientCode.toLowerCase().includes(q)) ||
            (x.supplierProductCode && x.supplierProductCode.toLowerCase().includes(q))
        );
      }

      setItems(loadedItems);
      setTotalCount(res.totalCount ?? loadedItems.length);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Fiyat listesi alınamadı.');
      setError(parsed.message);
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [selectedSupplierId, selectedIngredientId, statusFilter, searchQuery, currentPage, pageSize]);

  useEffect(() => {
    fetchPrices();
  }, [fetchPrices]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedSupplierId, selectedIngredientId, statusFilter]);

  // Metrics
  const activeCount = items.filter((x) => x.isActive).length;
  const uniqueSuppliersCount = new Set(items.map((x) => x.supplierId)).size;
  const uniqueIngredientsCount = new Set(items.map((x) => x.ingredientDefinitionId)).size;

  // Handlers
  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: SupplierIngredientDto) => {
    setFormMode('edit');
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const handleOpenCompare = (item: SupplierIngredientDto) => {
    setCompareTarget({
      id: item.ingredientDefinitionId,
      name: item.ingredientName || 'Malzeme',
      unit: item.baseUnitCode || item.purchaseUnitCode || 'birim',
    });
    setIsCompareOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await supplierIngredientService.delete(deletingItem.id);
      setToast({
        message: 'Fiyat tanımı başarıyla silindi.',
        type: 'success',
      });
      setDeletingItem(null);
      queryClient.invalidateQueries({ queryKey: ['supplier-ingredients'] });
      await fetchPrices();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Fiyat tanımı silinemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Table Columns
  const columns: Column<SupplierIngredientDto>[] = [
    {
      key: 'supplierTitle',
      title: 'Tedarikçi',
      sortable: true,
      render: (item) => (
        <div>
          <span className="font-bold text-slate-900 block text-sm">
            {item.supplierTitle || item.supplierId}
          </span>
          {item.supplierProductCode && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 mt-0.5 inline-block rounded bg-slate-100 text-slate-600 border border-slate-200">
              Kod: {item.supplierProductCode}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'ingredientName',
      title: 'Hammadde / Malzeme',
      sortable: true,
      render: (item) => (
        <div>
          <span className="font-semibold text-slate-900 block text-sm">
            {item.ingredientName || item.ingredientDefinitionId}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 rounded">
              Alış: {item.purchaseUnitCode}
            </span>
            {item.baseUnitCode && item.baseUnitCode !== item.purchaseUnitCode && (
              <span className="text-[10px] text-slate-400">
                (Ana: {item.baseUnitCode})
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'unitPrice',
      title: 'Birim Fiyat (KDV Hariç)',
      sortable: true,
      render: (item) => (
        <div>
          <span className="font-bold text-emerald-700 block text-sm">
            {(item.unitPrice ?? 0).toFixed(2)} {item.currency || 'TRY'}
          </span>
          <span className="text-[10px] text-slate-400 block">
            +%{item.taxRate} KDV / {item.purchaseUnitCode}
          </span>
        </div>
      ),
    },
    {
      key: 'validFrom',
      title: 'Geçerlilik Aralığı',
      render: (item) => (
        <div className="text-xs text-slate-600 space-y-0.5">
          <div className="flex items-center gap-1">
            <Calendar size={12} className="text-slate-400" />
            <span>{formatDate(item.validFrom)}</span>
          </div>
          <span className="text-[10px] text-slate-400 block pl-4">
            → {item.validTo ? formatDate(item.validTo) : 'Açık Uçlu'}
          </span>
        </div>
      ),
    },
    {
      key: 'minimumOrderQuantity',
      title: 'Min. Sipariş / Teslim',
      render: (item) => (
        <div className="text-xs text-slate-600 space-y-0.5">
          <span>
            {item.minimumOrderQuantity
              ? `${item.minimumOrderQuantity} ${item.purchaseUnitCode}`
              : '—'}
          </span>
          {item.leadTimeDays ? (
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <Clock size={11} />
              <span>{item.leadTimeDays} gün teslim</span>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'isActive',
      title: 'Durum',
      sortable: true,
      render: (item) => (
        <StatusBadge
          size="sm"
          status={item.isActive ? 'active' : 'passive'}
          label={item.isActive ? 'Aktif' : 'Pasif'}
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
        title={l('SupplierPriceList', 'Tedarikçi Fiyat Listesi')}
        description={l('SupplierPurchasePricesVatValidityAndComparison', 'Tedarikçi bazlı alış fiyatları, KDV, geçerlilik tarihleri ve malzeme karşılaştırmaları.')}
        icon={DollarSign}
        actions={
          <button
            type="button"
            id="create-price-btn"
            className="btn btn-primary"
            onClick={handleOpenCreate}
          >
            <Plus size={16} />
            <span>Yeni Fiyat Ekle</span>
          </button>
        }
      />

      {/* Stat Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalPriceDefinition', 'Toplam Fiyat Tanımı')}
          value={totalCount}
          icon={DollarSign}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Aktif Fiyatlar"
          value={activeCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('SupplierCount', 'Tedarikçi Sayısı')}
          value={uniqueSuppliersCount}
          icon={Truck}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title={l('PricedIngredient', 'Fiyatlı Malzeme')}
          value={uniqueIngredientsCount}
          icon={Package}
          iconColor="text-violet-600"
          iconBgClass="bg-violet-50"
        />
      </StatsGrid>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              id="price-search"
              placeholder={l('SearchBySupplierMaterialOrCode', 'Tedarikçi, malzeme veya kod ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
            />
          </div>

          {/* Supplier Filter */}
          <select
            id="supplier-filter"
            value={selectedSupplierId}
            onChange={(e) => setSelectedSupplierId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer"
          >
            <option value="">{l('AllSuppliersOption', 'Tüm Tedarikçiler')}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          {/* Ingredient Filter */}
          <select
            id="ingredient-filter"
            value={selectedIngredientId}
            onChange={(e) => setSelectedIngredientId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer"
          >
            <option value="">{l('AllMaterialsOption', 'Tüm Malzemeler')}</option>
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer"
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
              <span className="font-bold block">{l('DataUnavailable', 'Veri Alınamadı')}</span>
              <p className="text-rose-700 text-[11px]">{error}</p>
            </div>
          </div>
          <button type="button" className="btn btn-danger text-xs" onClick={fetchPrices}>
            <RefreshCw size={13} />
            <span>Tekrar Dene</span>
          </button>
        </div>
      )}

      {/* Data Table */}
      <DataTable
        data={items}
        columns={columns}
        keyExtractor={(item) => item.id}
        loading={loading}
        emptyText="Tanımlı tedarikçi fiyatı bulunamadı."
        emptySubtext="Yeni bir fiyat tanımlamak için 'Yeni Fiyat Ekle' butonunu kullanın."
        actions={(item) => (
          <div className="flex items-center gap-1">
            {/* Compare */}
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title={l('ComparePricesAction', 'Fiyatları Karşılaştır')}
              onClick={() => handleOpenCompare(item)}
            >
              <Scale size={15} />
            </button>

            {/* Edit */}
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title={l('Edit', 'Düzenle')}
              onClick={() => handleOpenEdit(item)}
            >
              <Edit size={15} />
            </button>

            {/* Delete */}
            <button
              type="button"
              className="btn btn-secondary btn-icon text-rose-600 hover:text-rose-700"
              title="Sil"
              onClick={() => setDeletingItem(item)}
            >
              <Trash2 size={15} />
            </button>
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

      {/* Form Drawer */}
      <SupplierIngredientFormDrawer
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        mode={formMode}
        item={editingItem}
        onSuccess={() => {
          setToast({
            message:
              formMode === 'create'
                ? 'Fiyat tanımı başarıyla oluşturuldu.'
                : 'Fiyat tanımı başarıyla güncellendi.',
            type: 'success',
          });
          fetchPrices();
        }}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Comparison Drawer */}
      {compareTarget && (
        <SupplierPriceComparisonDrawer
          isOpen={isCompareOpen}
          onClose={() => {
            setIsCompareOpen(false);
            setCompareTarget(null);
          }}
          ingredientId={compareTarget.id}
          ingredientName={compareTarget.name}
          baseUnitCode={compareTarget.unit}
          onAddPrice={() => {
            setIsCompareOpen(false);
            handleOpenCreate();
          }}
        />
      )}

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        title={l('DeletePriceDefinition', 'Fiyat Tanımını Sil')}
        message={
          <span>
            <strong>"{deletingItem?.supplierTitle || 'Tedarikçi'}"</strong> firmasına ait{' '}
            <strong>"{deletingItem?.ingredientName || 'Malzeme'}"</strong> fiyat tanımını silmek istediğinize
            emin misiniz? <span className="text-slate-500">{l('ActionCannotBeUndone', 'Bu işlem geri alınamaz.')}</span>
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingItem(null)}
      />
    </div>
  );
};

export default SupplierIngredientPricingView;
