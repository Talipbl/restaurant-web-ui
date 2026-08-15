import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight,
  Truck,
  PackageCheck,
  XCircle,
  Clock,
  CheckCircle2,
  Building2,
  Calendar,
  FileText,
  AlertCircle,
  Loader2,
  Trash2,
  Send,
  AlertTriangle,
  TrendingDown,
  Check,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Toast from '../../../components/common/Toast';
import ReceiveStockTransferDrawer from './ReceiveStockTransferDrawer';
import {
  stockTransferService,
  STOCK_TRANSFER_STATUS,
  STOCK_TRANSFER_STATUS_CONFIG,
  type StockTransferDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import queryClient from '../../../api/queryClient';

interface StockTransferDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transferId: string | null;
  currentBranchId: string;
  onTransferUpdated: (updated: StockTransferDto) => void;
  onTransferDeleted?: (id: string) => void;
}

const TIMELINE_STEPS = [
  { status: STOCK_TRANSFER_STATUS.Draft, label: 'Taslak' },
  { status: STOCK_TRANSFER_STATUS.Sent, label: 'Yolda (Gönderildi)' },
  { status: STOCK_TRANSFER_STATUS.Received, label: 'Teslim Alındı' },
];

export const StockTransferDetailDrawer: React.FC<StockTransferDetailDrawerProps> = ({
  isOpen,
  onClose,
  transferId,
  currentBranchId,
  onTransferUpdated,
  onTransferDeleted,
}) => {
  const [transfer, setTransfer] = useState<StockTransferDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Modals & Confirmations
  const [isReceiveDrawerOpen, setIsReceiveDrawerOpen] = useState(false);
  const [isSendConfirmOpen, setIsSendConfirmOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  // Load Transfer Details
  const loadTransfer = useCallback(async () => {
    if (!transferId) return;

    setLoading(true);
    try {
      const data = await stockTransferService.get(transferId);
      setTransfer(data);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer detayları yüklenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [transferId]);

  useEffect(() => {
    if (isOpen && transferId) {
      loadTransfer();
    } else {
      setTransfer(null);
    }
  }, [isOpen, transferId, loadTransfer]);

  if (!isOpen || !transferId) return null;

  const isDraft = transfer?.status === STOCK_TRANSFER_STATUS.Draft;
  const isSent = transfer?.status === STOCK_TRANSFER_STATUS.Sent;
  const isReceived = transfer?.status === STOCK_TRANSFER_STATUS.Received;
  const isCancelled = transfer?.status === STOCK_TRANSFER_STATUS.Cancelled;

  const isSourceBranch = currentBranchId ? transfer?.sourceOrganizationUnitId === currentBranchId : true;
  const isTargetBranch = currentBranchId
    ? (transfer?.targetOrganizationUnitId === currentBranchId || (transfer as any)?.destinationOrganizationUnitId === currentBranchId)
    : true;

  const statusConfig = transfer ? STOCK_TRANSFER_STATUS_CONFIG[transfer.status] : null;

  // Total loss calculations
  const totalLossSummary = (transfer?.lines || []).reduce(
    (acc, l) => {
      const sent = Number(l.sentQuantity ?? l.quantity ?? 0);
      const rec = l.receivedQuantity != null ? Number(l.receivedQuantity) : sent;
      const lost = Math.max(0, sent - rec);
      const lossAmt = lost * (l.unitCost || 0);

      return {
        lostQty: acc.lostQty + lost,
        lossAmount: acc.lossAmount + lossAmt,
      };
    },
    { lostQty: 0, lossAmount: 0 }
  );

  // Send Transfer Execution (Source Branch)
  const handleExecuteSend = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      const updated = await stockTransferService.send(transfer.id);
      setTransfer(updated);
      onTransferUpdated(updated);
      setIsSendConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
      queryClient.invalidateQueries({ queryKey: ['stock-transactions'] });
      setToast({ message: 'Transfer başarıyla gönderildi ve yola çıktı.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer gönderilemedi. Kaynak stok seviyesini kontrol ediniz.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Cancel Transfer Execution (Target Branch or Source in Draft)
  const handleExecuteCancel = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      const updated = await stockTransferService.cancel(transfer.id);
      setTransfer(updated);
      onTransferUpdated(updated);
      setIsCancelConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
      setToast({ message: 'Transfer iptal edildi.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer iptal edilemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Draft Transfer Execution
  const handleExecuteDelete = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      await stockTransferService.delete(transfer.id);
      onTransferDeleted?.(transfer.id);
      setIsDeleteConfirmOpen(false);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Taslak transfer silinemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-between gap-3 w-full flex-wrap">
      <div className="flex items-center gap-2">
        {isDraft && isSourceBranch && (
          <button
            type="button"
            onClick={() => setIsDeleteConfirmOpen(true)}
            disabled={actionLoading}
            className="btn btn-danger text-xs"
          >
            <Trash2 size={14} />
            <span>Taslağı Sil</span>
          </button>
        )}

        {isSent && isTargetBranch && (
          <button
            type="button"
            onClick={() => setIsCancelConfirmOpen(true)}
            disabled={actionLoading}
            className="btn btn-secondary text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            <XCircle size={14} />
            <span>Transferi Reddet / İptal Et</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={actionLoading}
          className="btn btn-secondary text-xs"
        >
          Kapat
        </button>

        {/* Source Branch Action: Send Transfer */}
        {isDraft && isSourceBranch && (
          <button
            type="button"
            onClick={() => setIsSendConfirmOpen(true)}
            disabled={actionLoading || (transfer?.lines?.length || 0) === 0}
            className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
          >
            <Send size={14} />
            <span>Transferi Gönder (Stoğu Düş)</span>
          </button>
        )}

        {/* Target Branch Action: Receive Transfer */}
        {isSent && isTargetBranch && (
          <button
            type="button"
            onClick={() => setIsReceiveDrawerOpen(true)}
            disabled={actionLoading}
            className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
          >
            <PackageCheck size={15} />
            <span>Transferi Teslim Al</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={transfer?.transferNumber || 'Stok Transfer Detayı'}
        subtitle={`Kaynak: ${transfer?.sourceOrganizationUnitName} → Hedef: ${transfer?.targetOrganizationUnitName || (transfer as any)?.destinationOrganizationUnitName}`}
        icon={ArrowLeftRight}
        placement="right"
        widthClass="max-w-3xl"
        footer={footer}
      >
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium">Transfer bilgileri yükleniyor...</p>
          </div>
        ) : !transfer ? (
          <div className="p-8 text-center text-slate-500">Transfer kaydı bulunamadı.</div>
        ) : (
          <div className="space-y-6">
            {/* Toast */}
            {toast && (
              <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
            )}

            {/* 1. Status Stepper / Timeline */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Transfer Yaşam Döngüsü
                </span>
                {statusConfig && (
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusConfig.bgClass} ${statusConfig.textClass} ${statusConfig.borderClass}`}
                  >
                    {statusConfig.label}
                  </span>
                )}
              </div>

              {isCancelled ? (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Bu transfer iptal edilmiştir. Tüm işlemler salt-okunurdur.</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const isPassed = transfer.status >= step.status;
                    const isCurrent = transfer.status === step.status;

                    return (
                      <div key={step.status} className="relative flex flex-col items-center text-center">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isCurrent
                              ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-xs'
                              : isPassed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                        >
                          {isPassed ? <Check size={13} strokeWidth={3} /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] mt-1.5 font-semibold ${isCurrent
                              ? 'text-emerald-800 font-bold'
                              : isPassed
                                ? 'text-slate-800'
                                : 'text-slate-400'
                            }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Target Branch Call to Action Banner (When Status is Sent & Current branch is Target) */}
            {isSent && isTargetBranch && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <PackageCheck size={20} />
                  </div>
                  <div>
                    <span className="font-bold block text-sm">Transfer Şubenize Ulaştı</span>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Fiili teslim alınan miktarları girerek teslimatı onaylayabilir veya iptal edebilirsiniz.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsReceiveDrawerOpen(true)}
                  className="btn btn-primary bg-emerald-600 hover:bg-emerald-500 shrink-0 text-xs shadow-sm"
                >
                  <PackageCheck size={15} />
                  <span>Teslim Al</span>
                </button>
              </div>
            )}

            {/* 2. Branch & Date Information */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Sevkiyat Bilgileri
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Çıkış Şubesi (Kaynak):</span>
                  <strong className="text-slate-900 font-bold block truncate mt-0.5">
                    {transfer.sourceOrganizationUnitName}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Varış Şubesi (Hedef):</span>
                  <strong className="text-emerald-700 font-bold block truncate mt-0.5">
                    {transfer.targetOrganizationUnitName || (transfer as any)?.destinationOrganizationUnitName}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Oluşturulma:</span>
                  <strong className="text-slate-800 font-semibold block mt-0.5">
                    {new Date(transfer.creationTime).toLocaleDateString('tr-TR')}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Gönderim / Teslim:</span>
                  <strong className="text-slate-800 font-semibold block mt-0.5">
                    {transfer.receivedTime
                      ? new Date(transfer.receivedTime).toLocaleDateString('tr-TR')
                      : transfer.sentTime
                        ? new Date(transfer.sentTime).toLocaleDateString('tr-TR')
                        : 'Henüz Gönderilmedi'}
                  </strong>
                </div>

                {transfer.notes && (
                  <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block text-[11px]">Notlar:</span>
                    <p className="text-slate-700 text-xs mt-0.5 italic">{transfer.notes}</p>
                  </div>
                )}
              </div>
            </div>

            {/* 3. Transfer Lines Table */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Transfer Edilen Kalemler ({transfer.lines?.length || 0})
              </span>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">Malzeme</th>
                      <th className="px-3 py-2.5 text-right">Gönderilen</th>
                      {isReceived && (
                        <>
                          <th className="px-3 py-2.5 text-right">Teslim Alınan</th>
                          <th className="px-3 py-2.5 text-right">Kayıp / Zayiat</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transfer.lines?.map((l, idx) => {
                      const sent = Number(l.sentQuantity ?? l.quantity ?? 0);
                      const rec = l.receivedQuantity != null ? Number(l.receivedQuantity) : sent;
                      const lost = Math.max(0, sent - rec);

                      return (
                        <tr key={l.ingredientId || idx} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-slate-900 block">{l.ingredientName}</span>
                            {l.ingredientCode && (
                              <span className="font-mono text-[10px] text-slate-400 block">
                                {l.ingredientCode}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                            {sent} {l.unitCode}
                          </td>
                          {isReceived && (
                            <>
                              <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                                {rec} {l.unitCode}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {lost > 0 ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    -{lost} {l.unitCode}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-emerald-700 font-semibold">
                                    Kayıp Yok
                                  </span>
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. Loss Summary Card (When Received with Loss) */}
            {isReceived && totalLossSummary.lostQty > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs space-y-2">
                <div className="flex items-center gap-2 text-amber-900">
                  <TrendingDown size={16} />
                  <span className="font-bold uppercase tracking-wider text-[11px]">
                    Transfer Zayiat / Kayıp Özeti
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-700 pt-1">
                  <span>Toplam Eksik / Kayıp Miktar:</span>
                  <strong className="text-amber-800 font-bold">
                    {totalLossSummary.lostQty.toFixed(2)} Birim
                  </strong>
                </div>
                {totalLossSummary.lossAmount > 0 && (
                  <div className="flex items-center justify-between text-slate-700">
                    <span>Tahmini Kayıp Maliyeti:</span>
                    <strong className="text-rose-700 font-black">
                      ₺{totalLossSummary.lossAmount.toFixed(2)}
                    </strong>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Receive Modal Drawer */}
      {transfer && (
        <ReceiveStockTransferDrawer
          isOpen={isReceiveDrawerOpen}
          onClose={() => setIsReceiveDrawerOpen(false)}
          transfer={transfer}
          onSuccess={(updated) => {
            setTransfer(updated);
            onTransferUpdated(updated);
            queryClient.invalidateQueries({ queryKey: ['stock-transfers'] });
            setToast({ message: 'Transfer başarıyla teslim alındı ve stoğa eklendi.', type: 'success' });
          }}
        />
      )}

      {/* Send Confirm Dialog (Source Branch) */}
      <ConfirmDialog
        isOpen={isSendConfirmOpen}
        title="Transferi Gönder ve Stoğu Düş"
        message={
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              <strong>{transfer?.transferNumber}</strong> nolu transfer başlatılacaktır. Seçilen{' '}
              <strong>{transfer?.lines?.length || 0}</strong> malzeme kaynak şube stoklarından anında düşülecektir.
            </p>
            <p className="font-bold text-slate-700">
              Kaynak şubede yeterli stok bulunduğunu teyit ettiniz mi?
            </p>
          </div>
        }
        confirmText="Evet, Transferi Gönder"
        cancelText="Vazgeç"
        variant="info"
        loading={actionLoading}
        onConfirm={handleExecuteSend}
        onClose={() => setIsSendConfirmOpen(false)}
      />

      {/* Cancel Confirm Dialog (Target Branch) */}
      <ConfirmDialog
        isOpen={isCancelConfirmOpen}
        title="Transferi İptal Et"
        message="Bu stok transferi varış şubesi tarafından iptal edilecektir. Kaynak şubeye iade/telafi işlemi gerektirebilir. Emin misiniz?"
        confirmText="Evet, İptal Et"
        cancelText="Vazgeç"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleExecuteCancel}
        onClose={() => setIsCancelConfirmOpen(false)}
      />

      {/* Delete Draft Confirm Dialog */}
      <ConfirmDialog
        isOpen={isDeleteConfirmOpen}
        title="Taslağı Sil"
        message="Bu taslak transfer talebi silinecektir. Onaylıyor musunuz?"
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleExecuteDelete}
        onClose={() => setIsDeleteConfirmOpen(false)}
      />
    </>
  );
};

export default StockTransferDetailDrawer;
