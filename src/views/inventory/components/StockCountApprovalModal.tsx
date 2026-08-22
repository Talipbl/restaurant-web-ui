import { useLocalization } from '../../../context/AbpContext';
import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  Scale,
  ShieldAlert,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../../components/common/Modal';
import { stockCountService, type StockCountDto } from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface StockCountApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  count: StockCountDto;
  onApproved: () => void;
}

export const StockCountApprovalModal: React.FC<StockCountApprovalModalProps> = ({
  isOpen,
  onClose,
  count,
  onApproved,
}) => {
  const { l } = useLocalization();
  const [confirmed, setConfirmed] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = count.lines || count.items || [];
  const systemStockVisible = lines.some((line) => (line.theoreticalQuantity ?? line.systemQuantity) !== null && (line.theoreticalQuantity ?? line.systemQuantity) !== undefined);
  const discrepantLines = lines.filter((l) => {
    return l.differenceQuantity !== undefined && l.differenceQuantity !== null && Math.abs(l.differenceQuantity) > 0.0001;
  });

  const positiveDiffCount = discrepantLines.filter(
    (l) => (l.differenceQuantity ?? 0) > 0
  ).length;

  const negativeDiffCount = discrepantLines.filter(
    (l) => (l.differenceQuantity ?? 0) < 0
  ).length;

  const totalCostDifference = discrepantLines.reduce((acc, l) => {
    return acc + (l.differenceAmount ?? l.differenceCost ?? 0);
  }, 0);

  const handleApproveSubmit = async () => {
    if (!confirmed) return;
    setApproving(true);
    setError(null);
    try {
      await stockCountService.approve(count.id);
      onApproved();
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sayım onaylanırken hata oluştu.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setApproving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-3xl">
      <ModalHeader
        title={`${count.countNumber} - Sayım Onayı & Stok Eşitleme`}
        subtitle={l('ReviewActualVsSystemStockDeviation', 'Fiili sayım ile sistem stoğu arasındaki sapmaları inceleyip defter düzeltmesini onaylayın.')}
        onClose={onClose}
      />

      <ModalBody className="space-y-5">
        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Kritik Uyarı */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-200 text-amber-950 text-xs flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <p className="font-bold text-amber-950 mb-0.5">{l('IrreversibleActionWarning', 'Geri Alınamaz İşlem Uyarısı')}</p>
            <p>
              Bu sayım onaylandığında, sapma olan sayılmış kalemler için otomatik <strong>{l('CountAdjustmentLabel', 'Sayım Düzeltme (CountAdjustment)')}</strong> defter hareketleri oluşturulur. Onaylanan sayım geriye dönük düzenlenemez.
            </p>
          </div>
        </div>

        {/* Özet Metrik Kartları. Kör sayımda API'nin maskelediği değerler istemcide türetilmez. */}
        <div className={`grid grid-cols-2 ${systemStockVisible ? 'sm:grid-cols-4' : 'sm:grid-cols-2'} gap-3`}>
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-[11px] text-slate-500 block">Toplam Kalem</span>
            <span className="text-lg font-bold text-slate-900 block mt-0.5">{lines.length}</span>
          </div>

          {systemStockVisible && <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/60">
            <span className="text-[11px] text-rose-600 block flex items-center gap-1 font-semibold">
              <TrendingDown size={12} />
              <span>{l('ShortageWaste', 'Eksik Çıkan (Fire)')}</span>
            </span>
            <span className="text-lg font-bold text-rose-700 block mt-0.5">{negativeDiffCount} Kalem</span>
          </div>}

          {systemStockVisible && <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60">
            <span className="text-[11px] text-emerald-600 block flex items-center gap-1 font-semibold">
              <TrendingUp size={12} />
              <span>{l('ExcessStock', 'Fazla Çıkan (+Stok)')}</span>
            </span>
            <span className="text-lg font-bold text-emerald-700 block mt-0.5">{positiveDiffCount} Kalem</span>
          </div>}

          {systemStockVisible ? <div className="p-3 rounded-xl border border-slate-200 bg-slate-900 text-white">
            <span className="text-[11px] text-slate-400 block">{l('NetCostDifference', 'Net Maliyet Farkı')}</span>
            <span className={`text-base font-extrabold block mt-0.5 ${totalCostDifference < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {totalCostDifference >= 0 ? '+' : ''}₺{totalCostDifference.toFixed(2)}
            </span>
          </div> : <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-900"><span className="text-[11px] block">{l('BlindCount', 'Kör Sayım')}</span><span className="text-sm font-bold block mt-1">{l('SystemStockAndDiffsHidden', 'Sistem stokları ve farklar gizli')}</span></div>}
        </div>

        {/* Sapma Gösteren Kalemler Tablosu */}
        {systemStockVisible && <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>Fark Oluşan Kalemler ({discrepantLines.length})</span>
            {discrepantLines.length === 0 && (
              <span className="text-emerald-600 font-normal">{l('AllCountResultsMatchSystemStock', 'Tüm sayım sonuçları sistem stoğu ile tam eşleşiyor.')}</span>
            )}
          </div>

          {discrepantLines.length > 0 ? (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 sticky top-0 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Hammadde</th>
                    <th className="p-2.5 text-right">Sistem</th>
                    <th className="p-2.5 text-right">{l('ActualCount', 'Fiili Sayım')}</th>
                    <th className="p-2.5 text-right">Fark</th>
                    <th className="p-2.5 text-right">Maliyet Etkisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {discrepantLines.map(item => {
                    const actual = item.actualQuantity ?? item.countedQuantity;
                    const theoretical = item.theoreticalQuantity ?? item.systemQuantity;
                    const diff = item.differenceQuantity ?? 0;
                    const diffCost = item.differenceAmount ?? item.differenceCost ?? 0;
                    return (
                      <tr key={item.id || item.ingredientId} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold text-slate-900">
                          {item.ingredientName || item.ingredientCode || item.ingredientId}
                        </td>
                        <td className="p-2.5 text-right text-slate-600">
                          {theoretical} {item.baseUnitCode || item.unitCode}
                        </td>
                        <td className="p-2.5 text-right font-bold text-slate-900">
                          {actual} {item.baseUnitCode || item.unitCode}
                        </td>
                        <td className="p-2.5 text-right font-bold">
                          <span className={`px-1.5 py-0.5 rounded text-[11px] ${
                            diff > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {diff > 0 ? `+${diff}` : diff} {item.baseUnitCode || item.unitCode}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-semibold text-slate-700">
                          {diffCost !== 0 ? `₺${diffCost.toFixed(2)}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
              Mükemmel! Sayılan tüm hammadde miktarları sistem stoğu ile birebir örtüşüyor.
            </div>
          )}
        </div>}

        {/* Onay Checkbox */}
        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
          <label className="flex items-start gap-2.5 cursor-pointer text-xs font-semibold text-slate-900">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
            <span>
              {systemStockVisible
                ? 'Fark özetini ve oluşturulacak stok düzeltme etkilerini inceledim; sayımın kapatılarak stokların eşitlenmesini onaylıyorum.'
                : 'Girdiğim fiili sayım değerlerinin kesin olduğunu ve sayımın kapatılmasını onaylıyorum.'}
            </span>
          </label>
        </div>
      </ModalBody>

      <ModalFooter
        onCancel={onClose}
        onSubmit={handleApproveSubmit}
        cancelText="Vazgeç"
        submitText="Sayımı Kesinleştir ve Eşitle"
        submitting={approving}
        submitDisabled={!confirmed || approving}
        noteText=""
      />
    </Modal>
  );
};

export default StockCountApprovalModal;
