import React, { useState } from 'react';
import { HardDrive, X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  branchBoxRolloutService,
  type BranchBoxReleaseDto,
  type BranchBoxDesiredStateDto,
} from '../../../../api/services/devices/branchBoxRolloutService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface AssignReleaseModalProps {
  isOpen: boolean;
  box: { id: string; name: string } | null;
  releases: BranchBoxReleaseDto[];
  onClose: () => void;
  onSuccess: (state: BranchBoxDesiredStateDto) => void;
}

export const AssignReleaseModal: React.FC<AssignReleaseModalProps> = ({
  isOpen,
  box,
  releases,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();

  const [releaseId, setReleaseId] = useState('');
  const [reason, setReason] = useState('');
  const [applyDeadline, setApplyDeadline] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !box) return null;

  const availableReleases = releases.filter((r) => r.status === 1); // Available

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!releaseId) {
      setErrorMsg(l('PleaseSelectRelease', 'Lütfen atanacak sürümü seçin.'));
      return;
    }
    if (!reason.trim()) {
      setErrorMsg(l('ReasonRequired', 'Gerekçe zorunludur.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const state = await branchBoxRolloutService.assignToBox(box.id, {
        releaseId,
        reason: reason.trim(),
        applyDeadline: applyDeadline ? new Date(applyDeadline).toISOString() : null,
      });
      onSuccess(state);
      handleClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToAssignRelease', 'Sürüm atanamadı.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setReleaseId('');
    setReason('');
    setApplyDeadline('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 border border-teal-500/20 flex items-center justify-center">
              <HardDrive size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {l('AssignRelease', 'Kutuya Sürüm Ata')}
              </h3>
              <p className="text-xs text-slate-500 font-medium">{box.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Sürüm Seçimi */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('SelectRelease', 'Sürüm Seçin')} *
            </label>
            <select
              required
              value={releaseId}
              onChange={(e) => setReleaseId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            >
              <option value="">{l('SelectReleasePrompt', '-- Bir sürüm seçin --')}</option>
              {availableReleases.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.version} ({r.packageId}) {r.isSecurityRequired ? `[${l('SecurityRequired', 'Güvenlik Zorunlu')}]` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Gerekçe */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('Reason', 'Gerekçe')} *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={l('AssignReleaseReasonPlaceholder', 'Örn: Acil hata düzeltmesi için doğrudan atandı...')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
          </div>

          {/* Son Tarih */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('ApplyDeadline', 'Son Kurulum Tarihi')}
            </label>
            <input
              type="datetime-local"
              value={applyDeadline}
              onChange={(e) => setApplyDeadline(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !releaseId || !reason.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>{l('Saving', 'Kaydediliyor...')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={13} />
                  <span>{l('Assign', 'Ata')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AssignReleaseModal;
