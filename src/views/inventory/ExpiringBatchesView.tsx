import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  AlertOctagon,
  AlertTriangle,
  Calendar,
  Layers,
  DollarSign,
  Eye,
  History,
  CheckCircle2,
  Package,
  CalendarDays,
  Flame,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  ingredientService,
  type ExpiringBatchDto,
  type IngredientDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import FilterBar from '../../components/common/FilterBar';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import Toast from '../../components/common/Toast';
import { parseApiError } from '../../utils/apiErrorHandler';
import IngredientDetailDrawer from './components/IngredientDetailDrawer';

const THRESHOLD_OPTIONS = [
  { label: '7 Gün', value: 7 },
  { label: '14 Gün', value: 14 },
  { label: '30 Gün (Varsayılan)', value: 30 },
  { label: '60 Gün', value: 60 },
  { label: '90 Gün', value: 90 },
];

export const ExpiringBatchesView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected, currentOuId, currentOu } = useRestaurant();
  const navigate = useNavigate();

  const [batches, setBatches] = useState<ExpiringBatchDto[]>([]);
  const [withinDays, setWithinDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expired' | 'critical' | 'warning'>('all');

  // Detail Drawer State
  const [selectedIngredientForDetail, setSelectedIngredientForDetail] = useState<IngredientDto | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  const fetchBatches = async (days: number) => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const res = await ingredientService.getExpiringBatches({ withinDays: days, maxResultCount: 500 });
      const rawItems = (res as any)?.items || (Array.isArray(res) ? res : []);

      const processed: ExpiringBatchDto[] = rawItems.map((b: any) => {
        // Calculate remaining days if not provided
        let rem = b.daysRemaining;
        if (rem === undefined || rem === null) {
          const exp = new Date(b.expirationDate).getTime();
          const now = new Date().setHours(0, 0, 0, 0);
          rem = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
        }

        let st: 'expired' | 'critical' | 'warning' | 'normal' = 'warning';
        let action = 'Öncelikli Reçete Sarfiyatı';

        if (rem < 0) {
          st = 'expired';
          action = 'İmha / Zayi Kaydı Oluştur';
        } else if (rem <= 3) {
          st = 'critical';
          action = 'Acil Tüketim / Menü Promosyonu';
        } else {
          st = 'warning';
          action = 'Öncelikli Kullanım';
        }

        const cost = b.unitCost ?? 0;
        const total = b.totalCost ?? (b.quantity * cost);

        return {
          ...b,
          daysRemaining: rem,
          status: b.status || st,
          suggestedAction: b.suggestedAction || action,
          totalCost: total,
        };
      });

      setBatches(processed);
    } catch (err: any) {
      setBatches([]);
      const parsed = parseApiError(err, 'Parti ve SKT listesi yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBatches([]);
    if (isBranchSelected) {
      fetchBatches(withinDays);
    }
  }, [currentOuId, isBranchSelected, withinDays]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="SKT & Parti Takibi" />;
  }

  const handleOpenDetail = async (batch: ExpiringBatchDto) => {
    try {
      const full = await ingredientService.get(batch.ingredientId);
      setSelectedIngredientForDetail(full);
      setIsDetailDrawerOpen(true);
    } catch {
      setSelectedIngredientForDetail({
        id: batch.ingredientId,
        name: batch.ingredientName,
        code: batch.ingredientCode,
        baseUnitCode: batch.baseUnitCode,
        unitCost: batch.unitCost || 0,
        currency: 'TRY',
        currentStock: batch.quantity,
        reorderPoint: 0,
        isActive: true,
      });
      setIsDetailDrawerOpen(true);
    }
  };

  const handleNavigateToTransactions = (batch: ExpiringBatchDto) => {
    navigate({
      to: '/inventory/transactions' as any,
      search: { ingredientId: batch.ingredientId } as any,
    });
  };

  // Filtered list
  const filteredBatches = useMemo(() => {
    return batches.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.ingredientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.batchNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.ingredientCode && item.ingredientCode.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesStatus = true;
      if (statusFilter === 'expired') {
        matchesStatus = item.daysRemaining < 0 || item.status === 'expired';
      } else if (statusFilter === 'critical') {
        matchesStatus = item.daysRemaining >= 0 && item.daysRemaining <= 3;
      } else if (statusFilter === 'warning') {
        matchesStatus = item.daysRemaining > 3;
      }

      return matchesSearch && matchesStatus;
    });
  }, [batches, searchQuery, statusFilter]);

  // Summary Metrics
  const expiredBatches = batches.filter((b) => b.daysRemaining < 0 || b.status === 'expired');
  const criticalBatches = batches.filter((b) => b.daysRemaining >= 0 && b.daysRemaining <= 3);
  const approachingBatches = batches.filter((b) => b.daysRemaining > 3);

  const expiredValue = expiredBatches.reduce((acc, c) => acc + (c.totalCost || 0), 0);
  const totalRiskValue = batches.reduce((acc, c) => acc + (c.totalCost || 0), 0);

  const columns: Column<ExpiringBatchDto>[] = [
    {
      key: 'ingredientName',
      title: 'Malzeme / Hammadde',
      sortable: true,
      render: (b) => (
        <div className="cursor-pointer" onClick={() => handleOpenDetail(b)}>
          <span className="font-bold text-slate-900 hover:text-emerald-600 transition-colors block text-xs">
            {b.ingredientName}
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            {b.ingredientCode && (
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold">
                {b.ingredientCode}
              </span>
            )}
            {b.supplierName && (
              <span className="text-[10px] text-slate-400 truncate max-w-[130px]">
                {b.supplierName}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'batchNumber',
      title: 'Parti / Lot No',
      sortable: true,
      render: (b) => (
        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
          {b.batchNumber}
        </span>
      ),
    },
    {
      key: 'expirationDate',
      title: 'Son Kullanma Tarihi (SKT)',
      sortable: true,
      render: (b) => (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Calendar size={13} className="text-slate-400" />
          <span>{new Date(b.expirationDate).toLocaleDateString('tr-TR')}</span>
        </div>
      ),
    },
    {
      key: 'daysRemaining',
      title: 'Kalan Süre / Durum',
      sortable: true,
      render: (b) => {
        const d = b.daysRemaining;
        if (d < 0) {
          return (
            <span className="text-xs font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 inline-block">
              {Math.abs(d)} gün önce doldu
            </span>
          );
        }
        if (d === 0) {
          return (
            <span className="text-xs font-black text-rose-700 bg-rose-100 px-2 py-0.5 rounded border border-rose-300 inline-block animate-pulse">
              Bugün doluyor!
            </span>
          );
        }
        if (d <= 3) {
          return (
            <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 inline-block">
              {d} gün kaldı
            </span>
          );
        }
        return (
          <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
            {d} gün kaldı
          </span>
        );
      },
    },
    {
      key: 'quantity',
      title: 'Eldeki Miktar',
      sortable: true,
      render: (b) => (
        <span className="font-extrabold text-xs text-slate-900">
          {b.quantity} {b.baseUnitCode}
        </span>
      ),
    },
    {
      key: 'status',
      title: 'Durum Rozeti',
      sortable: true,
      render: (b) => {
        const d = b.daysRemaining;
        if (d < 0) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 shadow-2xs">
              <AlertOctagon size={12} className="text-rose-600" />
              Süresi Geçmiş
            </span>
          );
        }
        if (d <= 3) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-300 shadow-2xs">
              <Flame size={12} className="text-orange-600" />
              Acil Tüketim (≤3 Gün)
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
            <AlertTriangle size={12} className="text-amber-600" />
            Yaklaşan SKT
          </span>
        );
      },
    },
    {
      key: 'suggestedAction',
      title: 'Aksiyon Önerisi',
      render: (b) => {
        const d = b.daysRemaining;
        return (
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-lg border inline-block ${
              d < 0
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : d <= 3
                ? 'bg-orange-50 text-orange-700 border-orange-200'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {b.suggestedAction}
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
        title="Parti & SKT Takip Ekranı"
        description={`${currentOu?.displayName || 'Mevcut Şube'} bağlamında son kullanma tarihi yaklaşan veya geçmiş parti stokları.`}
        icon={CalendarDays}
        actions={
          <div className="flex items-center gap-2 bg-slate-100/90 p-1.5 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-xs font-semibold text-slate-600 px-2 flex items-center gap-1">
              <Clock size={14} className="text-emerald-600" />
              <span>Uyarı Eşiği:</span>
            </span>
            {THRESHOLD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setWithinDays(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  withinDays === opt.value
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Bilgilendirme Notu */}
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Bu ekran gıda güvenliği ve envanter denetimi için uyarı amaçlıdır. Parti tüketimi ve stok çıkışları reçete ve defter hareketleri üzerinden yürütülür.
          </span>
        </div>
      </div>

      {/* İstatistik Özet Kartları */}
      <StatsGrid columns={4}>
        <StatCard
          title="Süresi Geçmiş Partiler"
          value={expiredBatches.length}
          icon={AlertOctagon}
          iconColor="text-rose-600"
          iconBgClass="bg-rose-50"
        />
        <StatCard
          title="Acil / Kritik (≤3 Gün)"
          value={criticalBatches.length}
          icon={Flame}
          iconColor="text-orange-600"
          iconBgClass="bg-orange-50"
        />
        <StatCard
          title="Yaklaşan SKT Partileri"
          value={approachingBatches.length}
          icon={AlertTriangle}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
        <StatCard
          title="Toplam Riskli Stok Değeri"
          value={`₺${totalRiskValue.toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          icon={DollarSign}
          iconColor="text-indigo-600"
          iconBgClass="bg-indigo-50"
        />
      </StatsGrid>

      {/* Filtre Barı */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Malzeme adı veya parti no ara..."
        filters={[
          {
            key: 'status',
            label: 'Durum Filtresi',
            value: statusFilter,
            options: [
              { label: 'Tüm Durumlar', value: 'all' },
              { label: 'Yalnızca Süresi Geçenler (🔴)', value: 'expired' },
              { label: 'Acil Tüketim (≤3 Gün) (🟠)', value: 'critical' },
              { label: 'Yaklaşan SKT (🟡)', value: 'warning' },
            ],
            onChange: (val) => setStatusFilter(val as any),
          },
        ]}
        onResetFilters={() => {
          setSearchQuery('');
          setStatusFilter('all');
        }}
      />

      {/* Veri Tablosu */}
      <DataTable
        data={filteredBatches}
        columns={columns}
        keyExtractor={(b) => b.id || b.batchNumber}
        loading={loading}
        emptyText="SKT uyarısı bulunmuyor."
        emptySubtext={`Seçilen ${withinDays} günlük eşik dahilinde süresi geçmiş veya yaklaşan stok partisi bulunmamaktadır.`}
        emptyAction={
          <div className="flex items-center justify-center p-3 rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={32} />
          </div>
        }
        actions={(b) => (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => handleOpenDetail(b)}
              title="Malzeme Detayı"
            >
              <Eye size={15} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => handleNavigateToTransactions(b)}
              title="Stok Hareket Defterine Git"
            >
              <History size={15} />
            </button>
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
          await fetchBatches(withinDays);
        }}
        onRefreshList={() => fetchBatches(withinDays)}
      />
    </div>
  );
};

export default ExpiringBatchesView;
