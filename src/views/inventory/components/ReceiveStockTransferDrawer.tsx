import React, { useState, useEffect, useMemo } from 'react';
import {
  PackageCheck,
  AlertTriangle,
  CheckCircle2,
  Building2,
  FileText,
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

    const initialLines: ReceiveLineState[] = (transfer.lines || []).map((l) => {
      const sent = Number(l.sentQuantity ?? l.quantity ?? 0);
      return {
        lineId: l.id,
        ingredientId: l.ingredientId,
        ingredientName: l.ingredientName || 'Malzeme',
        ingredientCode: l.ingredientCode,
        unitCode: l.unitCode,
        sentQuantity: sent,
        receivedQuantity: sent, // Default to full sent quantity
        unitCost: l.unitCost ?? 0,
      };
    });

    setLines(initialLines);
  }, [isOpen, transfer]);

  const handleReceivedQtyChange = (ingredientId: string, val: string | number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.ingredientId === ingredientId
          ? {
              ...l,
              receivedQuantity: val === '' ? '' : Math.max(0, parseFloat(val.toString()) || 0),
            }
          : l
      )
    );
  };

  // Calculations for loss & summary
  const summary = useMemo(() => {
    let totalSent = 0;
    let totalReceived = 0;
    let totalLostQty = 0;
    let totalLossAmount = 0;
    let lostLinesCount = 0;

    lines.forEach((l) => {
      const sent = l.sentQuantity;
      const rec = typeof l.receivedQuantity === 'number' ? l.receivedQuantity : parseFloat(l.receivedQuantity) || 0;
      const lost = Math.max(0, sent - rec);
      const lossAmt = lost * (l.unitCost || 0);

      totalSent += sent;
      totalReceived += rec;
      totalLostQty += lost;
      totalLossAmount += lossAmt;

      if (lost > 0) {
        lostLinesCount++;
      }
    });

    return {
      totalSent,
      totalReceived,
      totalLostQty,
      totalLossAmount,
      hasLoss: totalLostQty > 0,
      lostLinesCount,
    };
  }, [lines]);

  // Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    lines.forEach((l) => {
      const rec = typeof l.receivedQuantity === 'number' ? l.receivedQuantity : parseFloat(l.receivedQuantity);
      if (isNaN(rec) || rec < 0) {
        errs[l.ingredientId] = `"${l.ingredientName}" için teslim miktarı 0 veya üzeri olmalıdır.`;
      } else if (rec > l.sentQuantity) {
        errs[l.ingredientId] = `"${l.ingredientName}" için teslim miktarı gönderilen miktardan (${l.sentQuantity} ${l.unitCode}) fazla olamaz.`;
      }
    });

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Receipt
  const handleExecuteReceive = async () => {
    if (!transfer || !validateForm()) return;

    setSubmitting(true);
    setGeneralError(null);
    try {
      const payloadLines: ReceiveStockTransferLineDto[] = lines.map((l) => ({
        lineId: l.lineId,
        ingredientId: l.ingredientId,
        receivedQuantity: Number(l.receivedQuantity),
      }));

      const updated = await stockTransferService.receive(transfer.id, {
        notes: notes.trim() || undefined,
        lines: payloadLines,
      });

      setIsConfirmOpen(false);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok teslim alma işlemi başarısız.');
      setGeneralError(parsed.message);
      setIsConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !transfer) return null;

  const footer = (
    <div className="flex items-center justify-end gap-3 w-full">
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
        onClick={() => {
          if (validateForm()) {
            setIsConfirmOpen(true);
          }
        }}
        disabled={submitting}
        className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
      >
        <PackageCheck size={15} />
        <span>Teslimatı Onayla ve Stoğa Al</span>
      </button>
    </div>
  );

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={`Transferi Teslim Al · ${transfer.transferNumber}`}
        subtitle={`Varış Şubesi: ${transfer.targetOrganizationUnitName || 'Hedef Şube'}`}
        icon={PackageCheck}
        placement="right"
        widthClass="max-w-3xl"
        footer={footer}
      >
        <div className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="font-medium leading-relaxed">{generalError}</span>
            </div>
          )}

          {/* Transfer Info Banner */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-slate-400 block text-[11px]">Çıkış Şubesi:</span>
              <strong className="text-slate-800 font-bold block mt-0.5">
                {transfer.sourceOrganizationUnitName}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Varış Şubesi:</span>
              <strong className="text-emerald-700 font-bold block mt-0.5">
                {transfer.targetOrganizationUnitName}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Gönderim Tarihi:</span>
              <strong className="text-slate-800 font-semibold block mt-0.5">
                {transfer.sentTime ? new Date(transfer.sentTime).toLocaleDateString('tr-TR') : '—'}
              </strong>
            </div>
          </div>

          {/* Loss Warning Banner */}
          {summary.hasLoss && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Eksik Teslimat / Transfer Kaybı Bildirimi</span>
                <p className="text-amber-800 text-[11px] mt-0.5">
                  {summary.lostLinesCount} malzeme için gönderilen miktardan daha az teslimat girilmiştir.
                  Toplam <strong>{summary.totalLostQty.toFixed(2)} birim</strong> transfer zayiatı / kaybı olarak kayıtlara geçecektir.
                </p>
              </div>
            </div>
          )}

          {/* 1. Receive Lines Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              Fiili Teslimat Miktarlarını Giriniz ({lines.length} Kalem)
            </span>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 min-w-[160px]">Malzeme</th>
                    <th className="px-3 py-2.5 text-right min-w-[110px]">Gönderilen</th>
                    <th className="px-3 py-2.5 min-w-[140px]">Fiili Teslim</th>
                    <th className="px-3 py-2.5 text-right min-w-[120px]">Kayıp / Zayiat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l) => {
                    const rec = typeof l.receivedQuantity === 'number' ? l.receivedQuantity : parseFloat(l.receivedQuantity) || 0;
                    const lost = Math.max(0, l.sentQuantity - rec);
                    const lineError = errors[l.ingredientId];

                    return (
                      <tr
                        key={l.ingredientId}
                        className={`transition-colors ${lost > 0 ? 'bg-amber-50/30' : 'hover:bg-slate-50/50'}`}
                      >
                        {/* Ingredient Info */}
                        <td className="px-3 py-3 align-top">
                          <span className="font-bold text-slate-900 block">{l.ingredientName}</span>
                          {l.ingredientCode && (
                            <span className="font-mono text-[10px] text-slate-400 block">
                              {l.ingredientCode}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 block mt-0.5">
                            Birim: <strong>{l.unitCode}</strong>
                          </span>
                        </td>

                        {/* Sent Quantity */}
                        <td className="px-3 py-3 text-right align-top font-bold text-slate-800">
                          {l.sentQuantity} {l.unitCode}
                        </td>

                        {/* Received Quantity Input */}
                        <td className="px-3 py-3 align-top">
                          <div className="space-y-1">
                            <div className="relative max-w-[120px]">
                              <input
                                type="number"
                                min="0"
                                max={l.sentQuantity}
                                step="any"
                                value={l.receivedQuantity}
                                onChange={(e) => handleReceivedQtyChange(l.ingredientId, e.target.value)}
                                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold text-slate-900 focus:outline-none ${
                                  lineError
                                    ? 'border-rose-400 focus:border-rose-500'
                                    : lost > 0
                                    ? 'border-amber-400 bg-amber-50/40'
                                    : 'border-slate-300 focus:border-emerald-500'
                                }`}
                              />
                            </div>
                            {lineError && (
                              <span className="text-[10px] text-rose-500 block leading-tight">
                                {lineError}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Loss Info */}
                        <td className="px-3 py-3 text-right align-top">
                          {lost > 0 ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                -{lost.toFixed(2)} {l.unitCode} Kayıp
                              </span>
                              {l.unitCost > 0 && (
                                <span className="text-[10px] text-slate-400 block">
                                  ~{(lost * l.unitCost).toFixed(2)} ₺
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              Tam Teslimat
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Notes */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <label htmlFor="receive-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Teslim Alma Notu / Açıklama
            </label>
            <input
              id="receive-notes"
              type="text"
              placeholder="Örn: 1 koli hasarlı teslim alındı..."
              value={notes}
              disabled={submitting}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* 3. Summary Card */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-3">
            <div className="flex items-center gap-2">
              <TrendingDown size={16} className="text-emerald-700" />
              <span className="font-bold text-emerald-950 uppercase tracking-wider text-[11px]">
                Teslimat ve Kayıp Özeti
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-700">
              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">Stoğa Girecek Kalem:</span>
                <strong className="text-sm font-bold text-slate-900">{lines.length} Malzeme</strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">Toplam Kayıp Miktarı:</span>
                <strong
                  className={`text-sm font-bold ${
                    summary.totalLostQty > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {summary.totalLostQty.toFixed(2)} Birim
                </strong>
              </div>

              <div className="p-3 rounded-xl bg-white border border-emerald-200">
                <span className="text-[11px] text-slate-400 block">Toplam Kayıp Tutarı:</span>
                <strong
                  className={`text-sm font-black ${
                    summary.totalLossAmount > 0 ? 'text-rose-700' : 'text-slate-800'
                  }`}
                >
                  ₺{summary.totalLossAmount.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </Drawer>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Transfer Teslimatını Onayla"
        message={
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              <strong>{transfer.transferNumber}</strong> nolu transfer için fiili teslim alınan miktarlar hedef şube stoğuna eklenecektir.
            </p>
            {summary.hasLoss && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                ⚠️ Dikkat: Toplam {summary.totalLostQty.toFixed(2)} birim eksik teslimat zayiat/kayıp olarak işlenecektir.
              </div>
            )}
            <p className="font-bold text-slate-700">
              Bu işlem resmi stok hareketini tamamlar ve geri alınamaz. Onaylıyor musunuz?
            </p>
          </div>
        }
        confirmText="Evet, Stoğa Ekle"
        cancelText="Vazgeç"
        variant={summary.hasLoss ? 'warning' : 'info'}
        loading={submitting}
        onConfirm={handleExecuteReceive}
        onClose={() => setIsConfirmOpen(false)}
      />
    </>
  );
};

export default ReceiveStockTransferDrawer;
