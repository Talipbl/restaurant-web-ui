import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  AlertTriangle,
  Flame,
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Eye,
  ArrowRight,
  Package,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { Button } from '../../components/ui/button';
import { isBoxEnvironment } from '../../config/env';
import { TableActionButton } from '../../components/common/TableActionButton';
import {
  ingredientService,
  supplierService,
  type LowStockIngredientDto,
  type IngredientDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import FilterBar from '../../components/common/FilterBar';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import { parseApiError } from '../../utils/apiErrorHandler';
import IngredientDetailDrawer from './components/IngredientDetailDrawer';
import { AsyncSelect, type Option } from '../../components/common/Select';

export const LowStockRiskView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected, currentOuId, currentOu } = useRestaurant();
  const navigate = useNavigate();

  const [items, setItems] = useState<LowStockIngredientDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | 'critical' | 'high' | 'medium'>('all');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');

  // Detail Drawer State
  const [selectedIngredientForDetail, setSelectedIngredientForDetail] = useState<IngredientDto | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  const fetchLowStockData = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const res = await ingredientService.getLowStock({ maxResultCount: 500 });

      const rawItems = (res as any)?.items || (Array.isArray(res) ? res : []);

      // Calculate risk levels and deficit quantities if not provided
      const processed: LowStockIngredientDto[] = rawItems.map((item: any) => {
        const current = item.currentStock ?? 0;
        const reorder = item.reorderPoint ?? 0;
        const target = item.targetStockLevel ?? (reorder > 0 ? reorder * 2 : 0);

        let calculatedRisk: 'critical' | 'high' | 'medium' | 'low' = 'medium';
        if (current <= 0) {
          calculatedRisk = 'critical';
        } else if (current <= reorder * 0.5) {
          calculatedRisk = 'high';
        } else if (current <= reorder) {
          calculatedRisk = 'medium';
        } else {
          calculatedRisk = 'low';
        }

        const suggestedQty =
          item.suggestedOrderQuantity ??
          (target > current ? target - current : reorder > current ? reorder - current : 0);

        const cost = item.unitCost ?? 0;
        const deficitCost = suggestedQty * cost;

        return {
          ...item,
          riskLevel: item.riskLevel || calculatedRisk,
          suggestedOrderQuantity: suggestedQty,
          deficitCost: item.deficitCost ?? deficitCost,
        };
      });

      setItems(processed);
    } catch (err: any) {
      setItems([]);
      const parsed = parseApiError(err, 'Düşük stok listesi yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Branch context sensitivity: reload whenever currentOuId changes
  useEffect(() => {
    setItems([]);
    if (isBranchSelected) {
      fetchLowStockData();
    }
  }, [currentOuId, isBranchSelected]);

  const loadSupplierOptions = useCallback(async (query: string): Promise<Option[]> => {
    const filter = query.trim();
    if (filter.length < 2) return [];

    const response = await supplierService.getList({
      filter,
      isActive: true,
      maxResultCount: 50,
    });

    return (response.items || []).map((supplier) => ({
      value: supplier.id,
      label: supplier.code ? `${supplier.title} (${supplier.code})` : supplier.title,
    }));
  }, []);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Düşük Stok & Risk Yönetimi" />;
  }

  const handleOpenDetail = async (item: LowStockIngredientDto) => {
    try {
      const full = await ingredientService.get(item.id || item.ingredientId || '');
      setSelectedIngredientForDetail(full);
      setIsDetailDrawerOpen(true);
    } catch {
      // Fallback
      setSelectedIngredientForDetail({
        id: item.id || item.ingredientId || '',
        name: item.name,
        code: item.code,
        baseUnitCode: item.baseUnitCode,
        unitCost: item.unitCost || 0,
        currency: item.currency || 'TRY',
        currentStock: item.currentStock,
        reorderPoint: item.reorderPoint,
        targetStockLevel: item.targetStockLevel,
        isActive: true,
      });
      setIsDetailDrawerOpen(true);
    }
  };

  const handleNavigateToOrderSuggestions = () => {
    navigate({ to: '/order-suggestions' as any });
  };

  // Filtered List
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.code && item.code.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesRisk =
        riskFilter === 'all' || item.riskLevel === riskFilter;

      const matchesSupplier =
        !selectedSupplierId || item.preferredSupplierId === selectedSupplierId;

      return matchesSearch && matchesRisk && matchesSupplier;
    });
  }, [items, searchQuery, riskFilter, selectedSupplierId]);

  // Statistics
  const criticalItemsCount = items.filter((i) => i.riskLevel === 'critical' || i.currentStock <= 0).length;
  const highRiskItemsCount = items.filter((i) => i.riskLevel === 'high').length;
  const totalSuggestedQty = items.reduce((acc, c) => acc + (c.suggestedOrderQuantity || 0), 0);
  const totalEstimatedCost = items.reduce((acc, c) => acc + (c.deficitCost || 0), 0);

  const columns: Column<LowStockIngredientDto>[] = [
    {
      key: 'name',
      title: 'Malzeme / Hammadde',
      sortable: true,
      render: (i) => (
        <div className="cursor-pointer" onClick={() => handleOpenDetail(i)}>
          <span className="font-bold text-slate-900 hover:text-emerald-600 transition-colors block text-xs">
            {i.name}
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            {i.code && (
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold">
                {i.code}
              </span>
            )}
            {i.preferredSupplierName && (
              <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                {i.preferredSupplierName}
              </span>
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
        const isZero = (i.currentStock ?? 0) <= 0;
        return (
          <span
            className={`font-black text-xs ${isZero ? 'text-rose-600 font-black' : 'text-amber-700 font-extrabold'
              }`}
          >
            {i.currentStock} {i.baseUnitCode}
          </span>
        );
      },
    },
    {
      key: 'reorderPoint',
      title: 'Kritik Limit (Alt Limit)',
      sortable: true,
      render: (i) => (
        <span className="text-xs font-semibold text-slate-700">
          {i.reorderPoint} {i.baseUnitCode}
        </span>
      ),
    },
    {
      key: 'targetStockLevel',
      title: 'Hedef Stok',
      render: (i) => (
        <span className="text-xs text-slate-500 font-medium">
          {i.targetStockLevel !== undefined && i.targetStockLevel !== null
            ? `${i.targetStockLevel} ${i.baseUnitCode}`
            : '-'}
        </span>
      ),
    },
    {
      key: 'suggestedOrderQuantity',
      title: 'Önerilen Sipariş Miktarı',
      sortable: true,
      render: (i) => (
        <div>
          <span className="font-bold text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 block w-fit">
            +{i.suggestedOrderQuantity} {i.baseUnitCode}
          </span>
          {i.deficitCost ? (
            <span className="text-[10px] text-slate-400 block mt-0.5">
              ~₺{i.deficitCost.toFixed(2)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'riskLevel',
      title: 'Risk Seviyesi',
      sortable: true,
      render: (i) => {
        if (i.riskLevel === 'critical' || (i.currentStock ?? 0) <= 0) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs">
              <Flame size={12} className="text-rose-600" />
              Kritik / Tükenmiş
            </span>
          );
        }
        if (i.riskLevel === 'high') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-300 shadow-2xs">
              <AlertTriangle size={12} className="text-orange-600" />
              Yüksek Risk (&lt;%50)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
            <AlertTriangle size={12} className="text-amber-600" />
            Orta Risk
          </span>
        );
      },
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
        title={l('LowStockAndRiskManagement', 'Düşük Stok & Risk Yönetimi')}
        description={`${currentOu?.displayName || 'Mevcut Şube'} bağlamında kritik limitin altındaki malzemeler ve satın alma öneri hacmi.`}
        icon={AlertTriangle}
        actions={
          // Sipariş önerileri bulut otoritesindedir ve kutuda yayınlanmaz. Bu sayfa kutuda
          // ÇALIŞIYOR, dolayısıyla kısayol bırakılsaydı gizlenen bir sayfaya giden açık kapı
          // olarak kalırdı.
          isBoxEnvironment() ? undefined : (
          <button
            type="button"
            className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
            onClick={handleNavigateToOrderSuggestions}
          >
            <ShoppingCart size={18} />
            <span>{l('GoToPurchaseSuggestions', 'Satın Alma Önerilerine Geç')}</span>
            <ArrowRight size={16} />
          </button>
          )
        }
      />

      {/* İstatistik Kartları */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('CriticalOrDepletedItems', 'Kritik / Tükenmiş Kalemler')}
          value={criticalItemsCount}
          icon={Flame}
          iconColor="text-rose-600"
          iconBgClass="bg-rose-50"
        />
        <StatCard
          title={l('HighRiskItems', 'Yüksek Riskli Kalemler')}
          value={highRiskItemsCount}
          icon={AlertTriangle}
          iconColor="text-orange-600"
          iconBgClass="bg-orange-50"
        />
        <StatCard
          title={l('TotalRequirementItems', 'Toplam İhtiyaç Kalemi')}
          value={items.length}
          icon={Package}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
        <StatCard
          title={l('EstimatedProcurementBudget', 'Tahmini Tedarik Bütçesi')}
          value={`₺${totalEstimatedCost.toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          icon={DollarSign}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
      </StatsGrid>

      {/* Filtre Barı */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Malzeme adı veya stok kodu ara..."
        filters={[
          {
            key: 'riskLevel',
            label: 'Risk Seviyesi',
            value: riskFilter,
            options: [
              { label: 'Tüm Risk Seviyeleri', value: 'all' },
              { label: 'Kritik / Tükenmiş (Stok ≤ 0)', value: 'critical' },
              { label: 'Yüksek Risk (Limitin ≤ %50)', value: 'high' },
              { label: 'Orta Risk (Limit Altı)', value: 'medium' },
            ],
            onChange: (val) => setRiskFilter(val as any),
          },
        ]}
        onResetFilters={() => {
          setSearchQuery('');
          setRiskFilter('all');
          setSelectedSupplierId('');
        }}
        extraActions={
          <AsyncSelect
            value={selectedSupplierId}
            onChange={setSelectedSupplierId}
            loadOptions={loadSupplierOptions}
            placeholder={l('AllSuppliersOption', 'Tüm Tedarikçiler')}
            minQueryLength={2}
            minQueryMessage={l('SearchSupplierMinimumChars', 'Tedarikçi aramak için en az 2 karakter girin.')}
            isClearable
            className="w-72"
          />
        }
      />

      {/* Risk Tablosu */}
      <DataTable
        data={filteredItems}
        columns={columns}
        keyExtractor={(i) => i.id || i.ingredientId || i.name}
        loading={loading}
        emptyText="Bu şubede düşük stok yok."
        emptySubtext="Tüm hammadde stok seviyeleri belirlenen yeniden sipariş limitlerinin üzerindedir."
        emptyAction={
          <div className="flex items-center justify-center p-3 rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={32} />
          </div>
        }
        actions={(i) => (
          <div className="flex items-center gap-1.5">
            <TableActionButton
              actionType="view"
              onClick={() => handleOpenDetail(i)}
              title={l('MaterialDetail', 'Malzeme Detayı')}
            />
            {!isBoxEnvironment() && (
            <Button
              variant="soft-emerald"
              size="xs"
              leftIcon={<ShoppingCart size={13} />}
              onClick={handleNavigateToOrderSuggestions}
              title={l('GoToPurchaseSuggestion', 'Satın Alma Önerisine Geç')}
            >
              {l('OrderSuggestion', 'Sipariş Önerisi')}
            </Button>
            )}
          </div>
        )}
      />

      {/* Malzeme Detay Çekmecesi */}
      <IngredientDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        ingredient={selectedIngredientForDetail}
        ingredientId={selectedIngredientForDetail?.id}
        onEdit={() => {
          setIsDetailDrawerOpen(false);
          navigate({ to: '/ingredients' as any });
        }}
        onToggleStatus={async () => {
          await fetchLowStockData();
        }}
        onRefreshList={fetchLowStockData}
      />
    </div>
  );
};

export default LowStockRiskView;
