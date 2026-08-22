import { useLocalization } from '../../context/AbpContext';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeftRight,
  Plus,
  Truck,
  PackageCheck,
  RotateCcw,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingDown,
  Building2,
  Clock,
  Layers,
  CheckCircle2,
  XCircle,
  FileText,
  Send,
  Eye,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  stockTransferService,
  ingredientService,
  organizationUnitService,
  STOCK_TRANSFER_STATUS,
  STOCK_TRANSFER_STATUS_CONFIG,
  type StockTransferDto,
  type IngredientDto,
  type OrganizationUnitLookupDto,
} from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import StatsCard from '../../components/common/StatsCard';
import Toast from '../../components/common/Toast';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import CreateStockTransferDrawer from './components/CreateStockTransferDrawer';
import StockTransferDetailDrawer from './components/StockTransferDetailDrawer';
import ReceiveStockTransferDrawer from './components/ReceiveStockTransferDrawer';
import { parseApiError } from '../../utils/apiErrorHandler';

type DirectionFilter = 'all' | 'incoming' | 'outgoing';
type StatusFilter = 'all' | 'draft' | 'sent' | 'received' | 'cancelled';

const STATUS_FILTER_TABS: { id: StatusFilter; label: string; status: number | null }[] = [
  { id: 'all', label: 'Tümü', status: null },
  { id: 'draft', label: 'Taslak', status: STOCK_TRANSFER_STATUS.Draft },
  { id: 'sent', label: 'Yolda (Gönderildi)', status: STOCK_TRANSFER_STATUS.Sent },
  { id: 'received', label: 'Teslim Alındı', status: STOCK_TRANSFER_STATUS.Received },
  { id: 'cancelled', label: 'İptal', status: STOCK_TRANSFER_STATUS.Cancelled },
];

export const StockTransferView: React.FC = () => {
  const { l } = useLocalization();
  const { currentOuId, currentOu, isBranchSelected } = useRestaurant();
  const currentOuName = currentOu?.displayName || '';

  // Data State
  const [transfers, setTransfers] = useState<StockTransferDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [availableOus, setAvailableOus] = useState<OrganizationUnitLookupDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters & Tabs
  const [directionTab, setDirectionTab] = useState<DirectionFilter>('all');
  const [statusTab, setStatusTab] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawers
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);
  const [receiveTransfer, setReceiveTransfer] = useState<StockTransferDto | null>(null);

  // Quick Send Confirmation State
  const [quickSendTransfer, setQuickSendTransfer] = useState<StockTransferDto | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch initial lookups & transfers
  const loadData = useCallback(async () => {
    if (!isBranchSelected || !currentOuId) return;

    setLoading(true);
    try {
      const [transferRes, ingRes, ouRes] = await Promise.all([
        stockTransferService.getList({}),
        ingredientService.getList({ maxResultCount: 1000 }).catch(() => ({ items: [] })),
        organizationUnitService.getAll().catch(() => []),
      ]);

      const transferItems = Array.isArray(transferRes)
        ? transferRes
        : (transferRes as any)?.items || [];

      const ingItems = Array.isArray(ingRes)
        ? ingRes
        : (ingRes as any)?.items || [];

      const ouItems = Array.isArray(ouRes)
        ? ouRes
        : (ouRes as any)?.items || (ouRes as any)?.accessibleOrganizationUnits || [];

      setTransfers(transferItems);
      setIngredients(ingItems);
      setAvailableOus(ouItems);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok transferleri yüklenirken hata oluştu.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [isBranchSelected, currentOuId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Branch context requirement guard
  if (!isBranchSelected) {
    return (
      <BranchRequiredNotice
        title={l('BranchContextRequired', 'Şube Bağlamı Gerekli')}
        description={l('SubelerArasiStokTransferl2', 'Şubeler arası stok transferlerini görüntülemek ve yönetmek için lütfen üst menüden bir şube seçiniz.')}
      />
    );
  }

  // Derived state: transfers for currently active branch
  const branchTransfers = useMemo(() => {
    return transfers.filter((t) => {
      const targetId = t.destinationOrganizationUnitId || t.targetOrganizationUnitId;
      return t.sourceOrganizationUnitId === currentOuId || targetId === currentOuId;
    });
  }, [transfers, currentOuId]);

  // Tab & Search filtered list
  const filteredTransfers = useMemo(() => {
    return branchTransfers.filter((t) => {
      const targetId = t.destinationOrganizationUnitId || t.targetOrganizationUnitId;

      // Direction filter
      if (directionTab === 'incoming' && targetId !== currentOuId) {
        return false;
      }
      if (directionTab === 'outgoing' && t.sourceOrganizationUnitId !== currentOuId) {
        return false;
      }

      // Status filter
      if (statusTab !== 'all') {
        const tabObj = STATUS_FILTER_TABS.find((s) => s.id === statusTab);
        if (tabObj && tabObj.status !== null && t.status !== tabObj.status) {
          return false;
        }
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesNo = (t.transferNumber || '').toLowerCase().includes(q);
        const matchesSource = (t.sourceOrganizationUnitName || '').toLowerCase().includes(q);
        const targetName = t.destinationOrganizationUnitName || t.targetOrganizationUnitName || '';
        const matchesTarget = targetName.toLowerCase().includes(q);
        const matchesLine = (t.lines || []).some((l) =>
          (l.ingredientName || '').toLowerCase().includes(q)
        );
        return matchesNo || matchesSource || matchesTarget || matchesLine;
      }

      return true;
    });
  }, [branchTransfers, directionTab, statusTab, searchQuery, currentOuId]);

  // Summary Metrics
  const totalBranchTransfersCount = branchTransfers.length;

  const incomingInTransitCount = branchTransfers.filter((t) => {
    const targetId = t.destinationOrganizationUnitId || t.targetOrganizationUnitId;
    return targetId === currentOuId && t.status === STOCK_TRANSFER_STATUS.Sent;
  }).length;

  const outgoingInTransitCount = branchTransfers.filter(
    (t) => t.sourceOrganizationUnitId === currentOuId && t.status === STOCK_TRANSFER_STATUS.Sent
  ).length;

  const totalReceivedCount = branchTransfers.filter(
    (t) => t.status === STOCK_TRANSFER_STATUS.Received
  ).length;

  const totalLossAmountSum = branchTransfers.reduce(
    (acc, t) => acc + (t.totalLossAmount || 0),
    0
  );

  // Quick Send Action Handler
  const handleExecuteQuickSend = async () => {
    if (!quickSendTransfer) return;

    setActionLoading(true);
    try {
      const updated = await stockTransferService.send(quickSendTransfer.id);
      setTransfers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setQuickSendTransfer(null);
      setToast({
        message: `Transfer "${updated.transferNumber}" gönderildi ve stoktan düşüldü.`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer gönderilemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setQuickSendTransfer(null);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
              <ArrowLeftRight size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{l('InterBranchStockTransfers', 'Şubeler Arası Stok Transferleri')}</span>
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Kaynak şube çıkışı, yoldaki sevkiyatlar, hedef şube teslimatı ve zayiat takibi.
              </p>
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="btn btn-secondary text-xs"
            title="Yenile"
          >
            <RotateCcw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Yenile</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateDrawerOpen(true)}
            className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
          >
            <Plus size={16} />
            <span>{l('CreateNewTransfer', 'Yeni Transfer Oluştur')}</span>
          </button>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatsCard
          title="Toplam Transfer"
          value={totalBranchTransfersCount}
          subtext={`Şubeniz ile ilişkili`}
          icon={Layers}
          iconColor="text-slate-700"
          iconBgClass="bg-slate-100"
        />

        <StatsCard
          title="Gelen Sevkiyat (Yolda)"
          value={incomingInTransitCount}
          subtext="Teslim bekleyen"
          icon={ArrowDownLeft}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />

        <StatsCard
          title="Giden Sevkiyat (Yolda)"
          value={outgoingInTransitCount}
          subtext={l('ExpectedToArrive', 'Ulaşması beklenen')}
          icon={ArrowUpRight}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />

        <StatsCard
          title="Tamamlanan"
          value={totalReceivedCount}
          subtext={l('ReceivedLower', 'Teslim alındı')}
          icon={CheckCircle2}
          iconColor="text-teal-600"
          iconBgClass="bg-teal-50"
        />

        <StatsCard
          title={l('TotalLossAmount', 'Toplam Kayıp Tutarı')}
          value={`₺${totalLossAmountSum.toFixed(2)}`}
          subtext={l('DeliveryWaste', 'Teslim zayiatı')}
          icon={TrendingDown}
          iconColor="text-amber-600"
          iconBgClass="bg-amber-50"
        />
      </div>

      {/* Direction & Status Filter Tabs Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
        {/* Direction Segment Tabs */}
        <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-slate-100">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-xl">
            <button
              type="button"
              onClick={() => setDirectionTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                directionTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tüm Transferler ({totalBranchTransfersCount})
            </button>
            <button
              type="button"
              onClick={() => setDirectionTab('incoming')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                directionTab === 'incoming'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              <ArrowDownLeft size={14} />
              <span>
                Gelen Transferler (
                {
                  branchTransfers.filter((t) => {
                    const targetId = t.destinationOrganizationUnitId || t.targetOrganizationUnitId;
                    return targetId === currentOuId;
                  }).length
                }
                )
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDirectionTab('outgoing')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                directionTab === 'outgoing'
                  ? 'bg-white text-sky-800 shadow-xs'
                  : 'text-slate-600 hover:text-sky-700'
              }`}
            >
              <ArrowUpRight size={14} />
              <span>
                Giden Transferler (
                {branchTransfers.filter((t) => t.sourceOrganizationUnitId === currentOuId).length})
              </span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={l('SearchByTransferNoBranchOrMaterial', 'Transfer no, şube, malzeme ara...')}
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50/50"
            />
          </div>
        </div>

        {/* Status Filter Badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
            Durum:
          </span>
          {STATUS_FILTER_TABS.map((tab) => {
            const count =
              tab.status === null
                ? branchTransfers.length
                : branchTransfers.filter((t) => t.status === tab.status).length;

            const isActive = statusTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transfers Data Table */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
            <p className="text-sm font-medium">{l('LoadingStockTransfers', 'Stok transferleri yükleniyor...')}</p>
          </div>
        ) : filteredTransfers.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <ArrowLeftRight size={24} />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{l('TransferRecordNotFound', 'Transfer Kaydı Bulunamadı')}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Seçilen filtrelere veya arama kriterlerine uygun stok transferi kaydı mevcut değil.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">Transfer No</th>
                  <th className="px-4 py-3">{l('Direction', 'Yön')}</th>
                  <th className="px-4 py-3">{l('RouteSourceToTarget', 'Güzergah (Kaynak → Hedef)')}</th>
                  <th className="px-4 py-3">Kalem</th>
                  <th className="px-4 py-3">Tarih</th>
                  <th className="px-4 py-3 text-center">Durum</th>
                  <th className="px-4 py-3 text-center">{l('TotalLoss', 'Toplam Kayıp')}</th>
                  <th className="px-4 py-3 text-right">Aksiyonlar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransfers.map((transfer) => {
                  const statusCfg = STOCK_TRANSFER_STATUS_CONFIG[transfer.status];
                  const targetId = transfer.destinationOrganizationUnitId || transfer.targetOrganizationUnitId;
                  const targetName = transfer.destinationOrganizationUnitName || transfer.targetOrganizationUnitName;
                  const isIncoming = targetId === currentOuId;
                  const isOutgoing = transfer.sourceOrganizationUnitId === currentOuId;
                  const lineCount = transfer.lines?.length || 0;

                  return (
                    <tr
                      key={transfer.id}
                      onClick={() => setSelectedTransferId(transfer.id)}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      {/* Transfer No */}
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        <span className="font-mono text-emerald-700 hover:underline">
                          {transfer.transferNumber || transfer.id.substring(0, 8)}
                        </span>
                      </td>

                      {/* Direction Badge */}
                      <td className="px-4 py-3.5">
                        {isIncoming ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <ArrowDownLeft size={12} />
                            <span>Gelen</span>
                          </span>
                        ) : isOutgoing ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                            <ArrowUpRight size={12} />
                            <span>Giden</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>

                      {/* Route */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-semibold text-slate-900 truncate max-w-[130px]">
                            {transfer.sourceOrganizationUnitName}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="font-semibold text-slate-900 truncate max-w-[130px]">
                            {targetName}
                          </span>
                        </div>
                      </td>

                      {/* Line Count */}
                      <td className="px-4 py-3.5 font-semibold text-slate-700">
                        {lineCount} Malzeme
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3.5">
                        <span className="text-slate-800 font-semibold block">
                          {new Date(transfer.creationTime).toLocaleDateString('tr-TR')}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {transfer.sentTime
                            ? `Gönderildi: ${new Date(transfer.sentTime).toLocaleDateString('tr-TR')}`
                            : 'Taslak'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center">
                        {statusCfg && (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusCfg.bgClass} ${statusCfg.textClass} ${statusCfg.borderClass}`}
                          >
                            {statusCfg.label}
                          </span>
                        )}
                      </td>

                      {/* Total Loss */}
                      <td className="px-4 py-3.5 text-center">
                        {transfer.status === STOCK_TRANSFER_STATUS.Received &&
                        (transfer.totalLossAmount || 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <TrendingDown size={11} />
                            ₺{(transfer.totalLossAmount || 0).toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td
                        className="px-4 py-3.5 text-right space-x-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Quick Action: Send (Source Branch & Draft) */}
                        {transfer.status === STOCK_TRANSFER_STATUS.Draft && isOutgoing && (
                          <button
                            type="button"
                            onClick={() => setQuickSendTransfer(transfer)}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors inline-flex items-center gap-1 font-bold text-[11px]"
                            title={l('SendTransferDeductStock', 'Transferi Gönder (Stoğu Düş)')}
                          >
                            <Send size={13} />
                            <span className="hidden sm:inline">{l('Send', 'Gönder')}</span>
                          </button>
                        )}

                        {/* Quick Action: Receive (Target Branch & Sent) */}
                        {transfer.status === STOCK_TRANSFER_STATUS.Sent && isIncoming && (
                          <button
                            type="button"
                            onClick={() => setReceiveTransfer(transfer)}
                            className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors inline-flex items-center gap-1 font-bold text-[11px] shadow-xs"
                            title="Transferi Teslim Al"
                          >
                            <PackageCheck size={13} />
                            <span className="hidden sm:inline">Teslim Al</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedTransferId(transfer.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors inline-flex items-center gap-1 text-[11px] font-medium"
                          title={l('ViewDetailAction', 'Detay Görüntüle')}
                        >
                          <Eye size={14} />
                          <span className="hidden sm:inline">Detay</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Transfer Drawer */}
      <CreateStockTransferDrawer
        isOpen={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        sourceOuId={currentOuId || ''}
        sourceOuName={currentOuName}
        availableOus={availableOus}
        ingredients={ingredients}
        onSuccess={(created) => {
          setTransfers((prev) => [created, ...prev]);
          setSelectedTransferId(created.id);
          setToast({
            message: `Transfer "${created.transferNumber}" taslağı oluşturuldu.`,
            type: 'success',
          });
        }}
      />

      {/* Transfer Detail Drawer */}
      <StockTransferDetailDrawer
        isOpen={Boolean(selectedTransferId)}
        onClose={() => setSelectedTransferId(null)}
        transferId={selectedTransferId}
        currentBranchId={currentOuId || ''}
        onTransferUpdated={(updated) => {
          setTransfers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        }}
        onTransferDeleted={(deletedId) => {
          setTransfers((prev) => prev.filter((t) => t.id !== deletedId));
          setToast({ message: 'Taslak transfer silindi.', type: 'success' });
        }}
      />

      {/* Receive Modal Drawer */}
      {receiveTransfer && (
        <ReceiveStockTransferDrawer
          isOpen={Boolean(receiveTransfer)}
          onClose={() => setReceiveTransfer(null)}
          transfer={receiveTransfer}
          onSuccess={(updated) => {
            setTransfers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            setReceiveTransfer(null);
            setToast({ message: 'Transfer başarıyla teslim alındı.', type: 'success' });
          }}
        />
      )}

      {/* Quick Send Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(quickSendTransfer)}
        title={l('SendTransfer', 'Transferi Gönder')}
        message={
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              <strong>{quickSendTransfer?.transferNumber}</strong> nolu transfer başlatılacak ve malzemeler kaynak şube stoğundan düşülecektir.
            </p>
            <p className="font-bold text-slate-700">{l('DoYouConfirm', 'Onaylıyor musunuz?')}</p>
          </div>
        }
        confirmText="Evet, Gönder"
        cancelText="Vazgeç"
        variant="info"
        loading={actionLoading}
        onConfirm={handleExecuteQuickSend}
        onClose={() => setQuickSendTransfer(null)}
      />
    </div>
  );
};

export default StockTransferView;
