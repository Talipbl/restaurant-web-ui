import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  cutoverAuthorizationService,
  type CutoverAuthorizationDto,
} from '../../../../api/services/sync/cutoverAuthorizationService';
import type { BranchBoxDto } from '../../../../api/services/devices/branchBoxService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface CutoverApprovalModalProps {
  isOpen: boolean;
  box: BranchBoxDto | null;
  onClose: () => void;
  onSuccess: (auth: CutoverAuthorizationDto) => void;
}

export const CutoverApprovalModal: React.FC<CutoverApprovalModalProps> = ({
  isOpen,
  box,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !box) return null;

  const handleApprove = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const auth = await cutoverAuthorizationService.approve({ boxId: box.id });
      onSuccess(auth);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, l('OperationFailed', 'İşlem gerçekleştirilemedi.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="cutover-approval-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('ApproveCutoverTitle', 'BranchBox Geçiş Onayı Ver')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {box.organizationUnitName || box.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Warning Banner */}
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-start gap-3">
            <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
              {l(
                'ApproveCutoverWarning',
                'DİKKAT: Geçiş başladığında şubenin buluttaki yazma işlemleri kilitlenecektir. Veri aktarımı tamamlanıp kutu aktive edilene kadar şubede satış başlatılamaz.'
              )}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {l(
              'ApproveCutoverInfo',
              'Bu onay ile yetkili teknik operatör (Host) şubenizin verilerini kutuya aktarmaya başlayabilir. Onay olmadan hiçbir aktarım veya aktivasyon başlatılamaz.'
            )}
          </p>

          <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3 text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
            <div className="flex justify-between">
              <span className="text-slate-500">{l('BranchBoxName', 'Kutu Adı')}:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{box.name}</span>
            </div>
            {box.organizationUnitName && (
              <div className="flex justify-between">
                <span className="text-slate-500">{l('BranchBoxBranch', 'Şube')}:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{box.organizationUnitName}</span>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50/50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            {l('Cancel', 'Vazgeç')}
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            {loading ? (
              <span className="inline-block size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <ShieldCheck size={14} />
            )}
            <span>{l('ApproveCutover', 'Geçişi Onayla')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CutoverApprovalModal;
