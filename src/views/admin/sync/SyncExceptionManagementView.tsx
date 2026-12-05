import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  RefreshCw,
  AlertOctagon,
  Clock,
  CheckCircle2,
  AlertTriangle,
  GitCommit,
  Building2,
  Eye,
  Check,
  Filter,
  Layers,
  Search,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import DataTable, { type Column } from '../../../components/common/DataTable';
import PageHeader from '../../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../../components/common/StatsCard';
import FilterBar from '../../../components/common/FilterBar';
import Toast from '../../../components/common/Toast';
import EmptyState from '../../../components/common/EmptyState';
import ForbiddenView from '../../common/ForbiddenView';
import {
  syncExceptionService,
  type SyncExceptionDto,
  type ResolveSyncExceptionInput,
} from '../../../api/services/sync/syncExceptionService';
import { organizationUnitService, type OrganizationUnitDto } from '../../../api/services/shared/organizationUnitService';
import SyncExceptionDetailDrawer from './components/SyncExceptionDetailDrawer';
import { parseApiError } from '../../../utils/apiErrorHandler';

export const SyncExceptionManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  // Yetki Kontrolü
  const canManage = isGranted('Sync.Exceptions.Manage');

  const [exceptions, setExceptions] = useState<SyncExceptionDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<OrganizationUnitDto[]>([]);

  // Filtreler
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedErrorCode, setSelectedErrorCode] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('pending'); // 'pending' | 'resolved' | 'all'
  const [selectedMinAge, setSelectedMinAge] = useState<string>(''); // '' | '2' | '12' | '24'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Çekmece & Bildirimler
  const [selectedException, setSelectedException] = useState<SyncExceptionDto | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Şubeleri Yükle
  useEffect(() => {
    organizationUnitService
      .getAll()
      .then((res) => setBranches(res || []))
      .catch(() => setBranches([]));
  }, []);

  // İstisnaları Yükle
  const fetchExceptions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await syncExceptionService.getList({
        branchId: selectedBranchId || undefined,
        errorCode: selectedErrorCode || undefined,
        resolved: selectedStatus === 'all' ? undefined : selectedStatus === 'resolved',
        minAgeHours: selectedMinAge ? Number(selectedMinAge) : undefined,
        skipCount: (currentPage - 1) * pageSize,
        maxResultCount: pageSize,
      });

      let items = res.items || [];
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        items = items.filter(
          (x) =>
            x.aggregateId.toLowerCase().includes(q) ||
            x.commandId.toLowerCase().includes(q) ||
            x.errorCode.toLowerCase().includes(q) ||
            (x.branchName && x.branchName.toLowerCase().includes(q))
        );
      }

      setExceptions(items);
      setTotalCount(res.totalCount ?? items.length);
    } catch (err) {
      setToast({
        message: parseApiError(err, l('FailedToLoadExceptions', 'Senkron istisnaları yüklenemedi.')).message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId, selectedErrorCode, selectedStatus, selectedMinAge, currentPage, pageSize, searchQuery, l]);

  useEffect(() => {
    if (canManage) {
      void fetchExceptions();
    }
  }, [fetchExceptions, canManage]);

  // Sayfa ve filtre sıfırlama
  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBranchId('');
    setSelectedErrorCode('');
    setSelectedStatus('pending');
    setSelectedMinAge('');
    setCurrentPage(1);
  };

  // İncele Çekmecesini Aç
  const handleOpenDetail = (item: SyncExceptionDto) => {
    setSelectedException(item);
    setIsDrawerOpen(true);
  };

  // Çözümleme Aksiyonu
  const handleResolve = async (id: string, input: ResolveSyncExceptionInput) => {
    try {
      const updated = await syncExceptionService.resolve(id, input);
      setToast({
        message: l('ExceptionResolvedSuccessfully', 'İstisna başarıyla çözümlendi ve replay zinciri tetiklendi.'),
        type: 'success',
      });
      setSelectedException(updated);
      void fetchExceptions();
    } catch (err: any) {
      setToast({
        message: err?.message || l('ResolveFailed', 'İstisna çözümlenirken bir hata oluştu.'),
        type: 'error',
      });
      throw err;
    }
  };

  // İstatistik Hesaplamaları
  const stats = useMemo(() => {
    const pending = exceptions.filter((x) => !x.resolved);
    const resolved = exceptions.filter((x) => x.resolved);
    const criticalAging = pending.filter((x) => {
      const diffHours = (Date.now() - new Date(x.firstAttemptAt).getTime()) / (3600 * 1000);
      return diffHours >= 12;
    });
    const blockedTotal = pending.reduce((acc, curr) => acc + (curr.blockedChainCount || 0), 0);

    return {
      pendingCount: pending.length,
      resolvedCount: resolved.length,
      criticalAgingCount: criticalAging.length,
      blockedTotal,
    };
  }, [exceptions]);

  // Yetki Yoksa Forbidden Ekranı
  if (!canManage) {
    return <ForbiddenView />;
  }

  // Yaşlanma saatini hesaplama
  const getAgeInHours = (isoDate: string): number => {
    return Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / (3600 * 1000)));
  };

  const columns: Column<SyncExceptionDto>[] = [
    {
      key: 'branch',
      title: l('Branch', 'Şube'),
      render: (item) => (
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-800 text-xs">{item.branchName || item.organizationUnitId}</span>
        </div>
      ),
    },
    {
      key: 'aggregateId',
      title: l('AggregateRef', 'İlgili Kayıt'),
      render: (item) => (
        <div>
          <span className="font-mono text-xs font-semibold text-slate-900 block">{item.aggregateId}</span>
          <span className="text-[11px] text-slate-400 font-mono">cmd: {item.commandId.slice(0, 10)}...</span>
        </div>
      ),
    },
    {
      key: 'errorCode',
      title: l('ErrorType', 'Hata Türü'),
      render: (item) => {
        let label = item.errorCode;
        let colorClass = 'bg-slate-100 text-slate-700 border-slate-200';

        if (item.errorCode.includes('CatalogMismatch')) {
          label = l('CatalogMismatchLabel', 'Katalog / Fiyat Sapması');
          colorClass = 'bg-amber-50 text-amber-800 border-amber-200';
        } else if (item.errorCode.includes('ProductDeleted') || item.errorCode.includes('Inactive')) {
          label = l('ProductDeletedLabel', 'Silinmiş / Pasif Ürün');
          colorClass = 'bg-orange-50 text-orange-800 border-orange-200';
        } else if (item.errorCode.includes('Lease') || item.errorCode.includes('Conflict')) {
          label = l('LeaseLostLabel', 'Sahiplik Kirası İhlali');
          colorClass = 'bg-purple-50 text-purple-800 border-purple-200';
        } else if (item.errorCode.includes('Rejected')) {
          label = l('ValidationRejectedLabel', 'Doğrulama / Invariant Reddi');
          colorClass = 'bg-rose-50 text-rose-800 border-rose-200';
        }

        return (
          <div className="space-y-1">
            <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${colorClass}`}>
              {label}
            </span>
            <span className="block font-mono text-[10px] text-slate-400">{item.errorCode}</span>
          </div>
        );
      },
    },
    {
      key: 'aging',
      title: l('Aging', 'Yaşlanma / Süre'),
      render: (item) => {
        const hours = getAgeInHours(item.firstAttemptAt);
        const isCritical = hours >= 12 && !item.resolved;
        const isWarning = hours >= 2 && hours < 12 && !item.resolved;

        return (
          <div>
            <div className="flex items-center gap-1.5">
              <Clock
                className={`size-3.5 ${
                  isCritical ? 'text-rose-600' : isWarning ? 'text-amber-500' : 'text-slate-400'
                }`}
              />
              <span
                className={`text-xs font-semibold ${
                  isCritical ? 'text-rose-600' : isWarning ? 'text-amber-600' : 'text-slate-700'
                }`}
              >
                {hours} {l('HoursShort', 'saat')}
              </span>
              {isCritical && (
                <span className="px-1.5 py-0.2 bg-rose-100 text-rose-700 font-bold text-[10px] rounded animate-pulse">
                  {l('CriticalBadge', 'KRİTİK')}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              {item.attemptCount} {l('AttemptsShort', 'deneme')}
            </span>
          </div>
        );
      },
    },
    {
      key: 'blockedChain',
      title: l('BlockedChain', 'Bloklu Zincir'),
      render: (item) => {
        if (item.blockedChainCount === 0) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <GitCommit className="size-3" />
            {item.blockedChainCount} {l('CommandsWaitingShort', 'komut bekliyor')}
          </span>
        );
      },
    },
    {
      key: 'status',
      title: l('Status', 'Durum'),
      render: (item) => {
        if (item.resolved) {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Check className="size-3" />
              {l('Resolved', 'Çözümlendi')}
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="size-3" />
            {l('Pending', 'Bekliyor')}
          </span>
        );
      },
    },
    {
      key: 'actions',
      title: '',
      render: (item) => (
        <button
          type="button"
          onClick={() => handleOpenDetail(item)}
          className="btn btn-secondary btn-sm flex items-center gap-1 shadow-2xs"
          data-testid={`inspect-btn-${item.id}`}
        >
          <Eye className="size-3.5" />
          <span>{item.resolved ? l('ViewDetails', 'Detay') : l('InspectAndResolve', 'İncele & Çöz')}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Sayfa Başlığı */}
      <PageHeader
        title={l('SyncExceptionsTitle', 'Senkron İstisna Kuyruğu ve Çözümleme')}
        description={l(
          'SyncExceptionsDescription',
          'Şubelerden buluta aktarımda otomatik çözülemeyen çakışma ve hataları yönetici kararıyla çözün.'
        )}
        icon={RefreshCw}
        iconColor="text-amber-600"
        badgeBgClass="bg-amber-500/10"
        badgeBorderClass="border-amber-500/20"
      />

      {/* İstatistikler */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('PendingExceptions', 'Bekleyen İstisnalar')}
          value={loading ? '…' : stats.pendingCount}
          icon={AlertOctagon}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
          subtext={l('RequiresManualIntervention', 'İnceleme ve karar bekliyor')}
        />
        <StatCard
          title={l('CriticalAgingTitle', 'Kritik Yaşlanmış (>12s)')}
          value={loading ? '…' : stats.criticalAgingCount}
          icon={Clock}
          iconColor="text-rose-600"
          iconBgClass="bg-rose-50"
          subtext={l('CriticalAgingSubtext', 'Uzun süredir bekleyen işlemler')}
        />
        <StatCard
          title={l('BlockedCommandsTotal', 'Bloklanan Komutlar')}
          value={loading ? '…' : stats.blockedTotal}
          icon={GitCommit}
          iconColor="text-purple-600"
          iconBgClass="bg-purple-50"
          subtext={l('BlockedCommandsSubtext', 'Zincirde bekletilen ardışık komut')}
        />
        <StatCard
          title={l('ResolvedTotal', 'Çözümlenenler')}
          value={loading ? '…' : stats.resolvedCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
          subtext={l('ResolvedSubtext', 'Başarıyla replay edilen kayıtlar')}
        />
      </StatsGrid>

      {/* Filtre Barı */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={l('SearchSyncExceptionsPlaceholder', 'Sipariş No, Komut ID veya Hata Kodu ile ara...')}
        dropdownFilters={[
          {
            key: 'branch',
            label: l('AllBranches', 'Tüm Şubeler'),
            value: selectedBranchId,
            options: [
              { value: '', label: l('AllBranches', 'Tüm Şubeler') },
              ...branches.map((b) => ({ value: b.id, label: b.displayName })),
            ],
            onChange: setSelectedBranchId,
          },
          {
            key: 'status',
            label: l('Status', 'Durum'),
            value: selectedStatus,
            options: [
              { value: 'pending', label: l('OnlyPending', 'Yalnızca Bekleyenler') },
              { value: 'resolved', label: l('OnlyResolved', 'Çözümlenenler') },
              { value: 'all', label: l('AllRecords', 'Tüm Kayıtlar') },
            ],
            onChange: setSelectedStatus,
          },
          {
            key: 'minAge',
            label: l('AgingFilter', 'Yaşlanma'),
            value: selectedMinAge,
            options: [
              { value: '', label: l('AllAges', 'Tüm Süreler') },
              { value: '2', label: l('OlderThan2Hours', '> 2 Saat') },
              { value: '12', label: l('OlderThan12Hours', '> 12 Saat (Kritik)') },
              { value: '24', label: l('OlderThan24Hours', '> 24 Saat') },
            ],
            onChange: setSelectedMinAge,
          },
        ]}
        onResetFilters={handleResetFilters}
      />

      {/* Liste Tablosu veya Boş Durum */}
      {exceptions.length === 0 && !loading ? (
        <EmptyState
          icon={CheckCircle2}
          title={l('NoSyncExceptionsTitle', 'Bekleyen Senkron İstisnası Yok')}
          description={l(
            'NoSyncExceptionsDescription',
            'Tüm şubelerdeki sipariş ve işlemler bulut ile eksiksiz senkronize durumda. Kuyrukta müdahale gerektiren bir kayıt bulunmuyor.'
          )}
        />
      ) : (
        <DataTable
          data={exceptions}
          columns={columns}
          keyExtractor={(x) => x.id}
          loading={loading}
          emptyText={l('NoSyncExceptionsFound', 'Filtrelere uygun istisna kaydı bulunamadı.')}
        />
      )}

      {/* Detay ve Çözümleme Çekmecesi */}
      <SyncExceptionDetailDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        exception={selectedException}
        onResolve={handleResolve}
      />
    </div>
  );
};

export default SyncExceptionManagementView;
