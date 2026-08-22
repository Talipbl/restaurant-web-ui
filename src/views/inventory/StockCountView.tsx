import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  Eye,
  Plus,
  Loader2,
  Layers,
  Package,
  Calendar,
  ShieldAlert,
  Clock,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { useAbp, useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import {
  stockCountService,
  StockCountStatus,
  StockCountType,
  type StockCountDto,
} from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import NewStockCountDrawer from './components/NewStockCountDrawer';
import StockCountDetailDrawer from './components/StockCountDetailDrawer';
import StockCountApprovalModal from './components/StockCountApprovalModal';
import { parseApiError } from '../../utils/apiErrorHandler';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export const StockCountView: React.FC = () => {
  const { l } = useLocalization();
  const { config, isGranted } = useAbp();
  const { isBranchSelected, currentOu } = useRestaurant();
  const branchDisplayName = currentOu?.displayName || 'Mevcut Şube';

  const [counts, setCounts] = useState<StockCountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

  // Drawers & Modals
  const [isNewDrawerOpen, setIsNewDrawerOpen] = useState(false);
  const [selectedCountIdForDetail, setSelectedCountIdForDetail] = useState<string | null>(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [selectedCountForApproval, setSelectedCountForApproval] = useState<StockCountDto | null>(null);
  const [selectedCountForStart, setSelectedCountForStart] = useState<StockCountDto | null>(null);
  const [starting, setStarting] = useState(false);
  const [startWarnings, setStartWarnings] = useState<{ inTransitTransferCount: number; pendingGoodsReceiptCount: number } | null>(null);

  // The configuration is unavailable only during initial load/tests. The API remains authoritative.
  const allowed = (permission: string) => !config || isGranted(permission);
  const canCreate = allowed('Inventory.StockCounts.Create');
  const canStart = allowed('Inventory.StockCounts.Start');
  const canApprove = allowed('Inventory.StockCounts.Approve');

  const fetchCounts = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const cntRes = await stockCountService.getList();
      setCounts(cntRes.items || []);
    } catch (err: any) {
      setCounts([]);
      const parsed = parseApiError(err, 'Sayım kayıtları yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchCounts();
    }
  }, [isBranchSelected]);

  // Check for an existing open count in the branch.
  const activeDraftCount = useMemo(() => {
    return counts.find(
      (c) =>
        c.status === StockCountStatus.Draft ||
        c.status === StockCountStatus.Counting ||
        String(c.status) === '1' ||
        String(c.status) === '2' ||
        c.status === 'Draft' ||
        c.status === 'Counting'
    );
  }, [counts]);

  const handleStartNewCountClick = () => {
    if (activeDraftCount) {
      setToast({
        message: `Bu şubede zaten devam eden açık bir sayım (${activeDraftCount.countNumber}) bulunmaktadır. Yeni bir sayım başlatmadan önce mevcut sayımı tamamlayınız veya iptal ediniz.`,
        type: 'warning',
      });
      setSelectedCountIdForDetail(activeDraftCount.id);
      setIsDetailDrawerOpen(true);
      return;
    }
    setIsNewDrawerOpen(true);
  };

  const handleOpenDetail = (countId: string) => {
    setSelectedCountIdForDetail(countId);
    setIsDetailDrawerOpen(true);
  };

  const handleOpenApproveModal = async (count: StockCountDto) => {
    try {
      // Ensure latest lines are loaded
      const fullCount = await stockCountService.get(count.id);
      setSelectedCountForApproval(fullCount);
    } catch {
      setSelectedCountForApproval(count);
    }
  };

  const handleStartCount = async () => {
    if (!selectedCountForStart) return;
    setStarting(true);
    try {
      const startedCount = await stockCountService.start(selectedCountForStart.id);
      setStartWarnings({
        inTransitTransferCount: startedCount.inTransitTransferCount ?? 0,
        pendingGoodsReceiptCount: startedCount.pendingGoodsReceiptCount ?? 0,
      });
      setSelectedCountForStart(null);
      await fetchCounts();
      setSelectedCountIdForDetail(startedCount.id);
      setIsDetailDrawerOpen(true);
      setToast({
        message: `${startedCount.countNumber} sayımı başlatıldı.${startedCount.countType === StockCountType.Full || String(startedCount.countType) === '1' ? ' Şube stok etkili işlemlere donduruldu.' : ''}`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sayım başlatılamadı.');
      const openOrderCount = err?.response?.data?.error?.data?.openOrderCount ?? err?.data?.OpenOrderCount;
      setToast({
        message: `${parsed.title}: ${parsed.message}${openOrderCount ? ` Açık adisyon sayısı: ${openOrderCount}.` : ''}`,
        type: 'error',
      });
    } finally {
      setStarting(false);
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Stok Sayımı" />;
  }

  const columns: Column<StockCountDto>[] = [
    {
      key: 'countNumber',
      title: 'Sayım Belge No',
      sortable: true,
      render: (c) => (
        <div className="cursor-pointer" onClick={() => handleOpenDetail(c.id)}>
          <span className="font-mono text-xs font-bold text-slate-900 hover:text-emerald-600 transition-colors block">
            {c.countNumber}
          </span>
          <span className="text-[10px] text-slate-400">
            {new Date(c.creationTime || c.countDate || Date.now()).toLocaleDateString('tr-TR')}
          </span>
        </div>
      ),
    },
    {
      key: 'branch',
      title: 'Şube',
      render: (c) => (
        <span className="text-xs font-medium text-slate-700">
          {c.organizationUnitName || branchDisplayName}
        </span>
      ),
    },
    {
      key: 'countType',
      title: 'Sayım Türü',
      render: (c) => {
        const isFull =
          c.countType === StockCountType.Full ||
          c.countType === 'Full' ||
          String(c.countType) === '1';
        return (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              isFull
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-indigo-50 text-indigo-800 border-indigo-200'
            }`}
          >
            {isFull ? <Layers size={12} /> : <Package size={12} />}
            <span>{isFull ? 'Tam Sayım' : 'Kısmi Sayım'}</span>
          </span>
        );
      },
    },
    {
      key: 'status',
      title: 'Durum',
      render: (c) => {
        const isDraft = c.status === StockCountStatus.Draft || String(c.status) === '1' || c.status === 'Draft';
        const isCounting = c.status === StockCountStatus.Counting || String(c.status) === '2' || c.status === 'Counting';
        const isApproved =
          c.status === StockCountStatus.Approved ||
          String(c.status) === '3' ||
          c.status === 'Approved';

        return (
          <StatusBadge
            status={isDraft || isCounting ? 'warning' : isApproved ? 'active' : 'passive'}
            label={isDraft ? 'Taslak' : isCounting ? 'Sayımda' : isApproved ? 'Onaylandı (Eşitlendi)' : 'İptal Edildi'}
          />
        );
      },
    },
    {
      key: 'lines',
      title: 'Kalem & Fark Özeti',
      render: (c) => {
        const lines = c.lines || c.items || [];
        const systemStockVisible = lines.some((line) => (line.theoreticalQuantity ?? line.systemQuantity) !== null && (line.theoreticalQuantity ?? line.systemQuantity) !== undefined);
        const discrepantCount = lines.filter((l) => {
          return l.differenceQuantity !== undefined && l.differenceQuantity !== null && Math.abs(l.differenceQuantity) > 0.0001;
        }).length;

        return (
          <div className="text-xs">
            <span className="font-semibold text-slate-900 block">
              {lines.length} Hammadde
            </span>
            {!systemStockVisible && lines.length > 0 ? (
              <span className="text-[11px] text-indigo-600">{l('BlindCount', 'Kör sayım')}</span>
            ) : discrepantCount > 0 ? (
              <span className="text-[11px] font-bold text-amber-700">
                {discrepantCount} Kalemde Fark Var
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">Sapma Yok</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'dates',
      title: 'Başlangıç / Bitiş',
      render: (c) => (
        <div className="text-xs text-slate-600">
          <div>
            <span className="text-slate-400 text-[10px] block">{l('StartLabel', 'Başlangıç:')}</span>
            <span>{new Date(c.startDate || c.creationTime || Date.now()).toLocaleDateString('tr-TR')}</span>
          </div>
          {c.completionDate && (
            <div className="mt-0.5">
              <span className="text-slate-400 text-[10px] block">{l('End', 'Bitiş:')}</span>
              <span>{new Date(c.completionDate).toLocaleDateString('tr-TR')}</span>
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type === 'warning' ? 'error' : toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Page Header */}
      <PageHeader
        title={l('PhysicalStockCountManagement', 'Fiziki Stok Sayım Yönetimi')}
        description={`${branchDisplayName} envanter sayım belgeleri, satır bazında fiili miktar girişi ve stok eşitleme onayı.`}
        icon={ClipboardList}
        actions={
          <button
            type="button"
            className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
            onClick={handleStartNewCountClick}
            disabled={!canCreate}
          >
            <Plus size={18} />
            <span>{l('NewCountDraft', 'Yeni Sayım Taslağı')}</span>
          </button>
        }
      />

      {/* Açık Sayım Bildirimi (Varsa) */}
      {activeDraftCount && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-300 text-amber-950 text-xs flex items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <span className="font-bold text-slate-900 block text-xs">
                Devam Eden Açık Sayım: <strong>{activeDraftCount.countNumber}</strong>
              </span>
              <p className="text-slate-600 text-[11px] mt-0.5">
                {activeDraftCount.status === StockCountStatus.Draft || String(activeDraftCount.status) === '1'
                  ? 'Taslağı başlatarak sayım satırlarını oluşturun veya iptal edin.'
                  : 'Sayım devam ediyor. Satır girişlerini tamamlayıp onaylayabilir veya iptal edebilirsiniz.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="px-3.5 py-2 rounded-xl font-bold text-xs bg-amber-600 text-white hover:bg-amber-500 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
            onClick={() => handleOpenDetail(activeDraftCount.id)}
          >
            <span>{l('ContinueCount', 'Sayıma Devam Et')}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Tablo */}
      <DataTable
        data={counts}
        columns={columns}
        keyExtractor={(c) => c.id}
        loading={loading}
        emptyText="Henüz stok sayım kaydı bulunmuyor."
        emptySubtext="Yeni bir sayım başlatarak envanterinizi fiziksel olarak doğrulayabilirsiniz."
        actions={(c) => {
          const isDraft = c.status === StockCountStatus.Draft || String(c.status) === '1' || c.status === 'Draft';
          const isCounting = c.status === StockCountStatus.Counting || String(c.status) === '2' || c.status === 'Counting';

          return (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenDetail(c.id)}
                title={isDraft || isCounting ? 'Sayımı Aç' : 'Sayımı İncele'}
              >
                <Eye size={15} />
              </button>

              {isDraft && canStart && (
                <button
                  type="button"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
                  onClick={() => setSelectedCountForStart(c)}
                  title={l('StartCount', 'Sayımı Başlat')}
                >
                  <Clock size={14} />
                  <span>{l('Begin', 'Başlat')}</span>
                </button>
              )}

              {isCounting && canApprove && (
                <button
                  type="button"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
                  onClick={() => handleOpenApproveModal(c)}
                  title={l('DifferenceSummaryAndApproval', 'Fark Özeti ve Onay')}
                >
                  <CheckCircle2 size={14} />
                  <span>Onayla</span>
                </button>
              )}
            </div>
          );
        }}
      />

      {/* Yeni Sayım Başlatma Çekmecesi */}
      <NewStockCountDrawer
        isOpen={isNewDrawerOpen}
        onClose={() => setIsNewDrawerOpen(false)}
        onSuccess={(newCount) => {
          fetchCounts();
          setSelectedCountIdForDetail(newCount.id);
          setIsDetailDrawerOpen(true);
        }}
      />

      {/* Sayım Detayı ve Satır Giriş Çekmecesi */}
      <StockCountDetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => {
          setIsDetailDrawerOpen(false);
          setSelectedCountIdForDetail(null);
        }}
        countId={selectedCountIdForDetail}
        onCountUpdated={fetchCounts}
        startWarnings={startWarnings}
      />

      {/* Fark Özeti ve Onay Modalı */}
      {selectedCountForApproval && (
        <StockCountApprovalModal
          isOpen={Boolean(selectedCountForApproval)}
          onClose={() => setSelectedCountForApproval(null)}
          count={selectedCountForApproval}
          onApproved={() => {
            fetchCounts();
            setToast({
              message: `${selectedCountForApproval.countNumber} numaralı sayım başarıyla onaylandı ve stok seviyeleri eşitlendi.`,
              type: 'success',
            });
          }}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(selectedCountForStart)}
        title={l('StartCount', 'Sayımı Başlat')}
        message={selectedCountForStart?.countType === StockCountType.Full || String(selectedCountForStart?.countType) === '1'
          ? 'Tam sayım başlatıldığında teorik stok sabitlenir ve şubenin stok etkili işlemleri sayım bitene kadar dondurulur. Açık adisyon varsa başlatma engellenir. Devam etmek istiyor musunuz?'
          : 'Kısmi sayımı başlatmak teorik stokları sabitler. Şube operasyonları dondurulmaz. Devam etmek istiyor musunuz?'}
        confirmText="Sayımı Başlat"
        cancelText="Vazgeç"
        variant="warning"
        loading={starting}
        onConfirm={handleStartCount}
        onClose={() => !starting && setSelectedCountForStart(null)}
      />
    </div>
  );
};

export default StockCountView;
