import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Package,
  Plus,
  Edit,
  Trash2,
  Scale,
  Power,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Eye,
  Building2,
  Search,
  RotateCcw,
  Layers,
  ArrowUpDown,
  Filter,
  ShoppingCart,
  ChefHat,
  TrendingDown,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  ingredientService,
  supplierService,
  type IngredientDto,
  type SupplierDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import IngredientDetailDrawer from './components/IngredientDetailDrawer';
import IngredientRecipeDependencyModal from './components/IngredientRecipeDependencyModal';
import { parseApiError } from '../../utils/apiErrorHandler';

export const IngredientManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();

  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Server-side filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all');
  const [stockLevelFilter, setStockLevelFilter] = useState<'all' | 'low'>('all');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [sorting, setSorting] = useState<string>('name');

  // Detail Drawer state
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [selectedIngredientForDetail, setSelectedIngredientForDetail] = useState<IngredientDto | null>(null);

  // Delete & Dependency Modals
  const [deletingIngredient, setDeletingIngredient] = useState<IngredientDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dependencyIngredient, setDependencyIngredient] = useState<IngredientDto | null>(null);

  const fetchIngredients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const activeParam =
        statusFilter === 'active' ? true : statusFilter === 'passive' ? false : undefined;
      const lowStockParam = stockLevelFilter === 'low' ? true : undefined;

      const [res, suppRes] = await Promise.all([
        ingredientService.getList({
          filter: searchQuery.trim() || undefined,
          isActive: activeParam,
          isBelowReorderPoint: lowStockParam,
          supplierId: selectedSupplierId || undefined,
          sorting: sorting || 'name',
          skipCount: 0,
          maxResultCount: 250,
        }),
        supplierService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] })),
      ]);

      setIngredients(res.items || []);
      setTotalCount(res.totalCount ?? res.items?.length ?? 0);
      setSuppliers(suppRes.items || []);
    } catch (err: any) {
      setIngredients([]);
      const parsed = parseApiError(err, 'Hammadde listesi sunucudan alınamadı.');
      setError(parsed);
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, stockLevelFilter, selectedSupplierId, sorting]);

  useEffect(() => {
    fetchIngredients();
  }, [fetchIngredients]);

  // Handlers
  const handleOpenAdd = () => {
    navigate({ to: '/ingredients/new' });
  };

  const handleOpenEdit = (ing: IngredientDto) => {
    navigate({
      to: `/ingredients/${ing.id}/edit` as any,
    });
  };

  const handleOpenDetail = (ing: IngredientDto) => {
    setSelectedIngredientForDetail(ing);
    setIsDetailDrawerOpen(true);
  };

  const handleToggleStatus = async (ing: IngredientDto) => {
    try {
      if (ing.isActive) {
        await ingredientService.deactivate(ing.id);
        setToast({ message: `"${ing.name}" pasif duruma alındı.`, type: 'success' });
      } else {
        await ingredientService.activate(ing.id);
        setToast({ message: `"${ing.name}" aktif duruma getirildi.`, type: 'success' });
      }
      await fetchIngredients();
    } catch (err: any) {
      const parsed = parseApiError(err);
      setToast({ message: parsed.message, type: 'error' });
    }
  };

  const handleDeleteRequest = (ing: IngredientDto) => {
    setDeletingIngredient(ing);
  };

  const handleConfirmDelete = async () => {
    if (!deletingIngredient) return;
    setIsDeleting(true);
    try {
      await ingredientService.deleteIngredient(deletingIngredient.id);
      setToast({ message: `"${deletingIngredient.name}" başarıyla silindi.`, type: 'success' });
      setDeletingIngredient(null);
      await fetchIngredients();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Hammadde silinirken bir hata oluştu.');
      const msg = parsed.message.toLowerCase();

      if (
        msg.includes('reçete') ||
        msg.includes('recipe') ||
        msg.includes('kullanılmaktadır') ||
        parsed.statusCode === 409
      ) {
        const itemToWarn = deletingIngredient;
        setDeletingIngredient(null);
        setDependencyIngredient(itemToWarn);
      } else {
        setToast({ message: parsed.message, type: 'error' });
        setDeletingIngredient(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  // Summary Metrics
  const lowStockCount = useMemo(
    () => ingredients.filter((i) => i.isBelowReorderPoint || i.currentStock <= i.reorderPoint).length,
    [ingredients]
  );
  const sufficientStockCount = Math.max(0, totalCount - lowStockCount);
  const totalInventoryValue = useMemo(
    () => ingredients.reduce((acc, curr) => acc + (curr.currentStock || 0) * (curr.unitCost || 0), 0),
    [ingredients]
  );

  const columns: Column<IngredientDto>[] = [
    {
      key: 'name',
      title: 'Malzeme & Kod',
      sortable: true,
      render: (i) => (
        <div className="cursor-pointer" onClick={() => handleOpenDetail(i)}>
          <span className="font-bold text-slate-900 hover:text-emerald-600 transition-colors block">
            {i.name}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            {i.code && (
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                {i.code}
              </span>
            )}
            {i.description && (
              <span className="text-[11px] text-slate-400 truncate max-w-xs">{i.description}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'currentStock',
      title: 'Mevcut Stok',
      sortable: true,
      render: (i) => {
        const isLow = Boolean(i.isBelowReorderPoint) || i.currentStock <= i.reorderPoint;
        return (
          <div className="flex items-center gap-1.5">
            <span className={`font-extrabold text-sm ${isLow ? 'text-rose-600' : 'text-slate-900'}`}>
              {i.currentStock} {i.baseUnitCode}
            </span>
            {isLow && (
              <span
                className="w-2 h-2 rounded-full bg-rose-500 shrink-0 animate-pulse"
                title={l('BelowCriticalLimit', 'Kritik Limit Altında')}
              />
            )}
          </div>
        );
      },
    },
    {
      key: 'reorderPoint',
      title: 'Kritik / Hedef Stok',
      sortable: true,
      render: (i) => (
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-800">{i.reorderPoint}</span>
          <span className="text-slate-400"> / </span>
          <span>{i.targetStockLevel ?? '-'} {i.baseUnitCode}</span>
        </div>
      ),
    },
    {
      key: 'unitCost',
      title: 'Birim Maliyet',
      sortable: true,
      render: (i) => (
        <span className="font-bold text-slate-900 text-xs">
          ₺{(i.unitCost ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'totalValue',
      title: 'Stok Değeri',
      render: (i) => {
        const value = (i.currentStock || 0) * (i.unitCost || 0);
        return (
          <span className="font-extrabold text-slate-900 text-xs">
            ₺{value.toFixed(2)}
          </span>
        );
      },
    },
    {
      key: 'unitConversions',
      title: 'Birimler',
      render: (i) => {
        const convCount = i.unitConversions?.length || 0;
        return (
          <div className="flex items-center gap-1.5" onClick={() => handleOpenDetail(i)}>
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              {i.baseUnitCode}
            </span>
            {convCount > 0 && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer hover:bg-emerald-100 transition-colors"
                title={`${convCount} alternatif birim tanımlı`}
              >
                +{convCount} dönüşüm
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'isActive',
      title: 'Durum',
      sortable: true,
      render: (i) => (
        <StatusBadge
          status={i.isActive ? 'active' : 'passive'}
          label={i.isActive ? 'Aktif' : 'Pasif'}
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
        title={l('Ingredients', 'Hammadde & Malzeme Yönetimi', 'Inventory')}
        description={l('BranchInventoryUnitCostsAndConversions', 'Şube envanteri, birim maliyetler, stok değerleri ve tenant-geneli birim dönüşümleri.')}
        icon={Package}
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenAdd}
          >
            <Plus size={16} />
            <span>Yeni Hammadde Ekle</span>
          </button>
        }
      />

      {/* Summary Stat Cards */}
      <StatsGrid columns={4}>
        <StatCard
          title="Toplam Hammadde"
          value={totalCount}
          subtext={l('RegisteredActiveIngredient', 'Kayıtlı aktif hammadde')}
          icon={Package}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title={l('CriticalStockWarning', 'Kritik Stok Uyarısı')}
          value={lowStockCount}
          subtext={l('BelowReorderPoint', 'Yeniden sipariş altında')}
          icon={TrendingDown}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title="Yeterli Seviyede"
          value={sufficientStockCount}
          subtext={l('SafeStockLevel', 'Güvenli stok seviyesi')}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title={l('TotalInventoryValue', 'Toplam Envanter Değeri')}
          value={`₺${totalInventoryValue.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtext="Mevcut stok x maliyet"
          icon={DollarSign}
          iconColor="text-purple-600"
          iconBgClass="bg-purple-50"
        />
      </StatsGrid>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* 1. Search */}
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={l('SearchByIngredientNameOrCode', 'Hammadde adı veya kodu ile ara...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {/* 2. Status Filter */}
          <select
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="all">{l('AllStatusesActiveInactive', 'Tüm Durumlar (Aktif & Pasif)')}</option>
            <option value="active">{l('ActiveMaterialsOnly', 'Yalnızca Aktif Malzemeler')}</option>
            <option value="passive">{l('InactiveMaterialsOnly', 'Yalnızca Pasif Malzemeler')}</option>
          </select>

          {/* 3. Stock Level Filter */}
          <select
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            value={stockLevelFilter}
            onChange={(e) => setStockLevelFilter(e.target.value as any)}
          >
            <option value="all">{l('AllStockLevels', 'Tüm Stok Seviyeleri')}</option>
            <option value="low">{l('CriticalStockBelowReorderPoint', 'Kritik Stok (Yeniden Sipariş Noktası Altı)')}</option>
          </select>

          {/* 4. Supplier Filter */}
          <select
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
            value={selectedSupplierId}
            onChange={(e) => setSelectedSupplierId(e.target.value)}
          >
            <option value="">{l('AllSuppliersOption', 'Tüm Tedarikçiler')}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error Retry Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <span className="font-bold block">{error.title}</span>
              <p className="text-rose-700 text-[11px] font-normal">{error.message}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-danger text-xs"
            onClick={fetchIngredients}
          >
            <RefreshCw size={13} />
            <span>Tekrar Dene</span>
          </button>
        </div>
      )}

      {/* Data Table */}
      <DataTable
        data={ingredients}
        columns={columns}
        keyExtractor={(i) => i.id}
        loading={loading}
        emptyText="Henüz hammadde kaydı bulunmuyor."
        emptySubtext="Yeni bir hammadde tanımlayarak envanter ve reçete yönetimini başlatabilirsiniz."
        actions={(i) => (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title={l('DetailAndUnitConversions', 'Detay & Birim Dönüşümleri')}
              onClick={() => handleOpenDetail(i)}
            >
              <Eye size={15} />
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title={l('EditMaterial', 'Malzemeyi Düzenle')}
              onClick={() => handleOpenEdit(i)}
            >
              <Edit size={15} />
            </button>

            <button
              type="button"
              className={`btn btn-icon ${i.isActive ? 'btn-secondary text-amber-600 hover:text-amber-700' : 'btn-secondary text-emerald-600 hover:text-emerald-700'
                }`}
              title={i.isActive ? 'Pasife Al' : 'Aktifleştir'}
              onClick={() => handleToggleStatus(i)}
            >
              <Power size={15} />
            </button>

            <button
              type="button"
              className="btn btn-danger btn-icon"
              title="Hammaddeyi Sil"
              onClick={() => handleDeleteRequest(i)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      />

      {/* Salt-Okunur Detay & Birim Dönüşümleri Çekmecesi */}
      <IngredientDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => {
          setIsDetailDrawerOpen(false);
          setSelectedIngredientForDetail(null);
        }}
        ingredient={selectedIngredientForDetail}
        onEdit={(ing) => {
          setIsDetailDrawerOpen(false);
          handleOpenEdit(ing);
        }}
        onToggleStatus={handleToggleStatus}
        onRefreshList={fetchIngredients}
      />

      {/* Silme Onay Diyaloğu */}
      <ConfirmDialog
        isOpen={Boolean(deletingIngredient)}
        title="Hammaddeyi Sil"
        message={`"${deletingIngredient?.name}" hammadde kaydını silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`}
        confirmText="Hammaddeyi Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingIngredient(null)}
      />

      {/* Reçete Bağımlılık Uyarısı */}
      <IngredientRecipeDependencyModal
        isOpen={Boolean(dependencyIngredient)}
        onClose={() => setDependencyIngredient(null)}
        ingredient={dependencyIngredient}
        onDeactivate={handleToggleStatus}
      />
    </div>
  );
};

export default IngredientManagementView;
