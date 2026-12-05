import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeftRight,
  PackageCheck,
  XCircle,
  AlertCircle,
  Loader2,
  Trash2,
  Send,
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

import { useLocalization } from '../../../context/AbpContext';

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
  const { l } = useLocalization();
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
      setToast(null);
    }
  }, [isOpen, transferId, loadTransfer]);

  // Role Checks
  const isDraft = transfer?.status === STOCK_TRANSFER_STATUS.Draft;
  const isSent = transfer?.status === STOCK_TRANSFER_STATUS.Sent;
  const isReceived = transfer?.status === STOCK_TRANSFER_STATUS.Received;
  const isCancelled = transfer?.status === STOCK_TRANSFER_STATUS.Cancelled;

  const targetOuId = transfer?.destinationOrganizationUnitId || transfer?.targetOrganizationUnitId;
  const targetOuName = transfer?.destinationOrganizationUnitName || transfer?.targetOrganizationUnitName;

  const isSourceBranch = currentBranchId ? transfer?.sourceOrganizationUnitId === currentBranchId : true;
  const isTargetBranch = currentBranchId ? targetOuId === currentBranchId : true;

  const statusConfig = transfer ? STOCK_TRANSFER_STATUS_CONFIG[transfer.status] : null;

  // Handle Send / Ship Action (Source Branch)
  const handleExecuteSend = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      const updated = await stockTransferService.send(transfer.id);
      setTransfer(updated);
      onTransferUpdated(updated);
      setIsSendConfirmOpen(false);
      setToast({
        message: 'Transfer başarıyla gönderildi ve kaynak stoktan düşüldü.',
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer gönderilemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setIsSendConfirmOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Cancel Action (Target Branch or Draft)
  const handleExecuteCancel = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      const updated = await stockTransferService.cancel(transfer.id);
      setTransfer(updated);
      onTransferUpdated(updated);
      setIsCancelConfirmOpen(false);
      setToast({ message: 'Transfer iptal edildi.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Transfer iptal edilemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setIsCancelConfirmOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Delete Draft (Source Branch)
  const handleExecuteDelete = async () => {
    if (!transfer) return;

    setActionLoading(true);
    try {
      await stockTransferService.delete(transfer.id);
      setIsDeleteConfirmOpen(false);
      if (onTransferDeleted) {
        onTransferDeleted(transfer.id);
      }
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
            <span>{l('DeleteDraft', 'Taslağı Sil')}</span>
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
            <span>{l('RejectOrCancelTransfer', 'Transferi Reddet / İptal Et')}</span>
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
            <span>{l('SendTransferDeductStock', 'Transferi Gönder (Stoğu Düş)')}</span>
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
        subtitle={`Kaynak: ${transfer?.sourceOrganizationUnitName} → Hedef: ${targetOuName}`}
        icon={ArrowLeftRight}
        placement="right"
        widthClass="max-w-3xl"
        footer={footer}
      >
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium">{l('LoadingTransferInfo', 'Transfer bilgileri yükleniyor...')}</p>
          </div>
        ) : !transfer ? (
          <div className="p-8 text-center text-slate-500">{l('TransferRecordNotFound', 'Transfer kaydı bulunamadı.')}</div>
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
                  <span>{l('TransferCancelledReadOnly', 'Bu transfer iptal edilmiştir. Tüm işlemler salt-okunurdur.')}</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const isPassed = transfer.status >= step.status;
                    const isCurrent = transfer.status === step.status;

                    return (
                      <div key={step.status} className="relative flex flex-col items-center text-center">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                            isCurrent
                              ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-xs'
                              : isPassed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {isPassed ? <Check size={13} strokeWidth={3} /> : idx + 1}
                        </div>
                        <span
                          className={`text-[11px] mt-1.5 font-semibold ${
                            isCurrent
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
                    <span className="font-bold block text-sm">{l('TransferArrivedAtYourBranch', 'Transfer Şubenize Ulaştı')}</span>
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
                  <span className="text-slate-400 block text-[11px]">{l('SourceBranchOrigin', 'Çıkış Şubesi (Kaynak):')}</span>
                  <strong className="text-slate-900 font-bold block truncate mt-0.5">
                    {transfer.sourceOrganizationUnitName}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">{l('DestinationBranchTarget', 'Varış Şubesi (Hedef):')}</span>
                  <strong className="text-emerald-700 font-bold block truncate mt-0.5">
                    {targetOuName}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">{l('CreatedOnLabel', 'Oluşturulma:')}</span>
                  <strong className="text-slate-800 font-semibold block mt-0.5">
                    {new Date(transfer.creationTime).toLocaleDateString('tr-TR')}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">{l('ShipmentDelivery', 'Gönderim / Teslim:')}</span>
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
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Transfer Kalemleri ({transfer.lines?.length || 0})
                </span>
                {isReceived && (transfer.totalLossAmount || 0) > 0 && (
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                    Toplam Kayıp: ₺{(transfer.totalLossAmount || 0).toFixed(2)}
                  </span>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">Malzeme</th>
                      <th className="px-3 py-2.5 text-center">{l('Sent', 'Gönderilen')}</th>
                      <th className="px-3 py-2.5 text-center">{l('Received', 'Teslim Alınan')}</th>
                      <th className="px-3 py-2.5 text-center">{l('LossWaste', 'Kayıp / Zayi')}</th>
                      <th className="px-3 py-2.5 text-right">Birim Fiyat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(transfer.lines || []).map((line, idx) => {
                      const sentQty = Number(line.sentQuantity ?? line.quantity ?? 0);
                      const receivedQty = line.receivedQuantity !== undefined ? Number(line.receivedQuantity) : null;
                      const lostQty = line.lostQuantity !== undefined ? Number(line.lostQuantity) : null;

                      return (
                        <tr key={line.id || line.ingredientId || idx} className="hover:bg-slate-50/50">
                          <td className="px-3 py-2 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <span className="font-bold text-slate-900 block">
                              {line.ingredientName || 'Malzeme'}
                            </span>
                            {line.ingredientCode && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {line.ingredientCode}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center font-bold text-slate-800">
                            {sentQty} {line.unitCode}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {receivedQty !== null ? (
                              <span className="font-bold text-emerald-700">
                                {receivedQty} {line.unitCode}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">{l('NotReceivedYet', 'Henüz Alınmadı')}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {lostQty !== null && lostQty > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <TrendingDown size={11} />
                                -{lostQty} {line.unitCode}
                              </span>
                            ) : isReceived ? (
                              <span className="text-slate-400 font-medium">-</span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">
                            {line.unitCost ? `₺${line.unitCost.toFixed(2)}` : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Receive Modal Drawer */}
      {isReceiveDrawerOpen && (
        <ReceiveStockTransferDrawer
          isOpen={isReceiveDrawerOpen}
          onClose={() => setIsReceiveDrawerOpen(false)}
          transfer={transfer}
          onSuccess={(updated) => {
            setTransfer(updated);
            onTransferUpdated(updated);
            setIsReceiveDrawerOpen(false);
            setToast({ message: 'Transfer başarıyla teslim alındı.', type: 'success' });
          }}
        />
      )}

      {/* Send Confirmation */}
      <ConfirmDialog
        isOpen={isSendConfirmOpen}
        title={l('SendTransferDeductStock', 'Transferi Gönder (Stoğu Düş)')}
        message={
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              <strong>{transfer?.transferNumber}</strong> nolu transfer başlatılacaktır.
            </p>
            <p>
              Tüm transfer kalemleri kaynak şubenizin mevcut stok miktarından düşülecek ve durum <strong>{l('InTransitSent', 'Yolda (Gönderildi)')}</strong> olarak güncellenecektir.
            </p>
            <p className="font-bold text-slate-700">{l('ConfirmTransactionQuestion', 'İşlemi onaylıyor musunuz?')}</p>
          </div>
        }
        confirmText="Evet, Gönder"
        cancelText="Vazgeç"
        variant="info"
        loading={actionLoading}
        onConfirm={handleExecuteSend}
        onClose={() => setIsSendConfirmOpen(false)}
      />

      {/* Cancel Confirmation */}
      <ConfirmDialog
        isOpen={isCancelConfirmOpen}
        title={l('CancelOrRejectTransfer', 'Transferi İptal Et / Reddet')}
        message={
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              <strong>{transfer?.transferNumber}</strong> nolu transfer reddedilecek ve iptal edilecektir.
            </p>
            <p className="font-bold text-rose-700">{l('BuIslemGeriAlinamaz2', 'Bu işlem geri alınamaz. Emin misiniz?')}</p>
          </div>
        }
        confirmText="Evet, İptal Et"
        cancelText="Vazgeç"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleExecuteCancel}
        onClose={() => setIsCancelConfirmOpen(false)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteConfirmOpen}
        title="Taslak Transferi Sil"
        message={
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              <strong>{transfer?.transferNumber}</strong> nolu taslak transfer kaydı silinecektir.
            </p>
            <p className="font-bold text-rose-700">{l('DoYouConfirm', 'Onaylıyor musunuz?')}</p>
          </div>
        }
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
