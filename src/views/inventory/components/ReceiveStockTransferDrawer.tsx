import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo } from 'react';
import {
  PackageCheck,
  AlertTriangle,
  CheckCircle2,
  Building2,
  AlertCircle,
  Loader2,
  TrendingDown,
  Info,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  stockTransferService,
  type StockTransferDto,
  type ReceiveStockTransferDto,
  type ReceiveStockTransferLineDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface ReceiveStockTransferDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transfer: StockTransferDto | null;
  onSuccess: (updated: StockTransferDto) => void;
}

interface ReceiveLineState {
  lineId?: string | number;
  ingredientId: string;
  ingredientName: string;
  ingredientCode?: string;
  unitCode: string;
  sentQuantity: number;
  receivedQuantity: number | string;
  unitCost: number;
}

export const ReceiveStockTransferDrawer: React.FC<ReceiveStockTransferDrawerProps> = ({
  isOpen,
  onClose,
  transfer,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<ReceiveLineState[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Initialize lines from transfer
  useEffect(() => {
    if (!isOpen || !transfer) {
      setLines([]);
      setNotes('');
      setErrors({});
      setGeneralError(null);
      return;
    }

    setNotes('');
    setErrors({});
    setGeneralError(null);

    const initialLines: ReceiveLineState[] = (transfer.lines || []).map(item => {
      const sent = Number(item.sentQuantity ?? item.quantity ?? 0);
      return {
        lineId: item.id,
        ingredientId: item.ingredientId,
        ingredientName: item.ingredientName || 'Malzeme',
        ingredientCode: item.ingredientCode,
        unitCode: item.unitCode,
        sentQuantity: sent,
        receivedQuantity: sent, // Default to full sent quantity
        unitCost: item.unitCost ?? 0,
      };
    });

    setLines(initialLines);
  }, [isOpen, transfer]);

  // Update received quantity
  const handleUpdateReceivedQty = (index: number, val: number | string) => {
    setLines((prev) =>
      prev.map((item, i) => (i === index ? { ...item, receivedQuantity: val } : item))
    );
  };

  // Quick Action: Fill all with sent quantity
  const handleFillAllFull = () => {
    setLines((prev) => prev.map(item => ({ ...item, receivedQuantity: item.sentQuantity })));
  };

  // Quick Action: Zero all
  const handleFillAllZero = () => {
    setLines((prev) => prev.map(item => ({ ...item, receivedQuantity: 0 })));
  };

  // Calculate live loss summary
  const lossSummary = useMemo(() => {
    let totalSent = 0;
    let totalReceived = 0;
    let totalLostQty = 0;
    let totalLostCost = 0;
    let hasUnderReceipt = false;

    lines.forEach((line) => {
      const numReceived =
        typeof line.receivedQuantity === 'number'
          ? line.receivedQuantity
          : parseFloat(line.receivedQuantity);

      const validReceived = isNaN(numReceived) || numReceived < 0 ? 0 : numReceived;
      const lost = Math.max(0, line.sentQuantity - validReceived);
      const lostCost = lost * line.unitCost;

      totalSent += line.sentQuantity;
      totalReceived += validReceived;
      totalLostQty += lost;
      totalLostCost += lostCost;

      if (lost > 0) {
        hasUnderReceipt = true;
      }
    });

    return {
      totalSent,
      totalReceived,
      totalLostQty,
      totalLostCost,
      hasUnderReceipt,
    };
  }, [lines]);

  // Validate form
  const validate = () => {
    const errs: Record<string, string> = {};

    lines.forEach((line, idx) => {
      const numReceived =
        typeof line.receivedQuantity === 'number'
          ? line.receivedQuantity
          : parseFloat(line.receivedQuantity);

      if (isNaN(numReceived) || numReceived < 0) {
        errs[`line_${idx}`] = 'Teslim alınan miktar negatif olamaz.';
      } else if (numReceived > line.sentQuantity) {
        errs[`line_${idx}`] = `Teslim alınan (${numReceived}) gönderilen miktardan (${line.sentQuantity}) fazla olamaz.`;
      }
    });

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit trigger (opens confirm modal)
  const handleOpenConfirm = () => {
    setGeneralError(null);
    if (!validate()) return;
    setIsConfirmOpen(true);
  };

  // Execute Receive API Call
  const handleExecuteReceive = async () => {
    if (!transfer) return;

    setSubmitting(true);
    try {
      const payloadLines: ReceiveStockTransferLineDto[] = lines.map(item => {
        const numReceived =
          typeof item.receivedQuantity === 'number'
            ? item.receivedQuantity
            : parseFloat(item.receivedQuantity);
        return {
          lineId: item.lineId,
          ingredientId: item.ingredientId,
          receivedQuantity: numReceived,
        };
      });

      const payload: ReceiveStockTransferDto = {
        notes: notes.trim() || undefined,
        lines: payloadLines,
      };

      const updated = await stockTransferService.receive(transfer.id, payload);
      setIsConfirmOpen(false);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok transferi teslim alınamadı.');
      setGeneralError(`${parsed.title}: ${parsed.message}`);
      setIsConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-between gap-3 w-full flex-wrap">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleFillAllFull}
          disabled={submitting}
          className="btn btn-secondary text-xs"
        >
          <CheckCircle2 size={13} className="text-emerald-600" />
          <span>{l('MarkAllFullyReceived', 'Tümünü Tam Alındı Say')}</span>
        </button>
        <button
          type="button"
          onClick={handleFillAllZero}
          disabled={submitting}
          className="btn btn-secondary text-xs text-slate-500"
        >
          <span>{l('Reset', 'Sıfırla')}</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="btn btn-secondary text-xs"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={handleOpenConfirm}
          disabled={submitting}
          className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
        >
          <PackageCheck size={15} />
          <span>{l('ConfirmDeliveryAndPostToStock', 'Teslimatı Onayla ve Stoğa İşle')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={`Transfer Teslim Alma: ${transfer?.transferNumber || ''}`}
        subtitle={l('FiiliTeslimAlinanMiktarla2', 'Fiili teslim alınan miktarları girerek transferi tamamlayın.')}
        icon={PackageCheck}
        placement="right"
        widthClass="max-w-3xl"
        footer={footer}
      >
        <div className="space-y-5">
          {/* General Error Alert */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{generalError}</span>
            </div>
          )}

          {/* 1. Header Information */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">{l('SourceBranchOrigin', 'Çıkış Şubesi (Kaynak):')}</span>
                <strong className="text-slate-800 font-bold block truncate mt-0.5">
                  {transfer?.sourceOrganizationUnitName}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">{l('DestinationBranchTargetYou', 'Varış Şubesi (Hedef - Siz):')}</span>
                <strong className="text-emerald-700 font-bold block truncate mt-0.5">
                  {transfer?.destinationOrganizationUnitName || (transfer as any)?.targetOrganizationUnitName}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">{l('ShipmentDate', 'Gönderim Tarihi:')}</span>
                <strong className="text-slate-800 font-semibold block mt-0.5">
                  {transfer?.sentTime
                    ? new Date(transfer.sentTime).toLocaleDateString('tr-TR')
                    : transfer?.creationTime
                      ? new Date(transfer.creationTime).toLocaleDateString('tr-TR')
                      : '-'}
                </strong>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="receive-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Teslim Alma Notu / Açıklama
              </label>
              <input
                id="receive-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={l('ExampleReceiptNote', 'Örn: 2 koli sağlam teslim alındı, 1 adet hasarlı...')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 bg-white"
              />
            </div>
          </div>

          {/* 2. Loss and Discrepancy Banner */}
          {lossSummary.hasUnderReceipt ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{l('ShortDeliveryTransferLossWarning', 'Eksik Teslimat / Transfer Kaybı Uyarısı')}</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Gönderilen miktardan daha az teslimat girildi. Eksik kalan miktar ({lossSummary.totalLostQty.toFixed(2)} birim) transfer zayiatı olarak kaydedilecek ve maliyet kaybı (₺{lossSummary.totalLostCost.toFixed(2)}) deftere işlenecektir.
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2.5 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{l('AllMaterialsReceivedInFull', 'Tüm malzemeler tam ve eksiksiz teslim alınmaktadır.')}</span>
            </div>
          )}

          {/* 3. Lines Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Teslim Alınan Miktarlar
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {lines.length} Kalem Malzeme
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Malzeme</th>
                    <th className="px-3 py-2.5 text-center">{l('Sent', 'Gönderilen')}</th>
                    <th className="px-3 py-2.5 text-center">Fiili Teslim</th>
                    <th className="px-3 py-2.5 text-center">{l('LossWaste', 'Kayıp / Zayi')}</th>
                    <th className="px-3 py-2.5 text-right">Birim Maliyet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line, idx) => {
                    const numReceived =
                      typeof line.receivedQuantity === 'number'
                        ? line.receivedQuantity
                        : parseFloat(line.receivedQuantity);

                    const validReceived = isNaN(numReceived) || numReceived < 0 ? 0 : numReceived;
                    const lost = Math.max(0, line.sentQuantity - validReceived);
                    const lineError = errors[`line_${idx}`];

                    return (
                      <tr
                        key={line.ingredientId || idx}
                        className={lost > 0 ? 'bg-amber-50/40' : 'hover:bg-slate-50/50'}
                      >
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-slate-900 block">
                            {line.ingredientName}
                          </span>
                          {line.ingredientCode && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {line.ingredientCode}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold text-slate-700">
                          {line.sentQuantity} {line.unitCode}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex flex-col items-center">
                            <input
                              type="number"
                              min="0"
                              max={line.sentQuantity}
                              step="any"
                              value={line.receivedQuantity}
                              onChange={(e) =>
                                handleUpdateReceivedQty(
                                  idx,
                                  e.target.value === '' ? '' : parseFloat(e.target.value)
                                )
                              }
                              className={`w-24 px-2 py-1 text-center border rounded-lg font-bold text-slate-900 focus:outline-none ${
                                lineError
                                  ? 'border-rose-400 focus:border-rose-500 bg-rose-50'
                                  : 'border-slate-300 focus:border-emerald-500 bg-white'
                              }`}
                            />
                            {lineError && (
                              <span className="text-[10px] text-rose-500 mt-0.5">{lineError}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {lost > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              <TrendingDown size={11} />
                              -{lost} {line.unitCode}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium">-</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                          ₺{(line.unitCost ?? 0).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Drawer>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={l('ConfirmTransferDelivery', 'Transfer Teslimatını Onayla')}
        message={
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              Bu işlem hedef şube stoğuna giriş yapacak ve transferi tamamlayacaktır.
            </p>
            {lossSummary.hasUnderReceipt && (
              <p className="font-bold text-amber-700">
                Dikkat: {lossSummary.totalLostQty.toFixed(2)} birim kayıp miktar kaydedilecektir.
              </p>
            )}
            <p className="font-semibold text-slate-800">{l('ConfirmTransactionQuestion', 'İşlemi onaylıyor musunuz?')}</p>
          </div>
        }
        confirmText="Evet, Stoğa İşle"
        cancelText="Vazgeç"
        variant={lossSummary.hasUnderReceipt ? 'warning' : 'info'}
        loading={submitting}
        onConfirm={handleExecuteReceive}
        onClose={() => setIsConfirmOpen(false)}
      />
    </>
  );
};

export default ReceiveStockTransferDrawer;
