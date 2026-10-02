import React, { useState } from 'react';
import { CheckCircle2, X, Loader2, ShieldCheck } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { hostBranchBoxService, type BranchBoxDto } from '../../../api/services/devices/hostBranchBoxService';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface CompleteRecoveryModalProps {
  isOpen: boolean;
  box: BranchBoxDto | null;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * CompleteRecoveryModal (FED-183 / REST-321)
 *
 * Kurtarma prosedürü tamamlandıktan sonra şube üzerindeki 'RecoveryRequired'
 * bayrağını temizler. Gerekçe zorunludur.
 */
export const CompleteRecoveryModal: React.FC<CompleteRecoveryModalProps> = ({
  isOpen,
  box,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !box) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await hostBranchBoxService.completeRecovery(box.id, { reason: reason.trim() });
      onSuccess();
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedCompleteRecovery', 'Kurtarma tamamlama işlemi başarısız oldu.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900/50 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('CompleteRecoveryTitle', 'Kurtarmayı Tamamla')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {box.name} &bull; {box.organizationUnitName || box.organizationUnitId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 p-3 text-xs text-rose-700 dark:text-rose-400">
            {errorMsg}
          </div>
        )}

        <div className="rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/40 p-3.5 text-xs text-purple-800 dark:text-purple-300 leading-relaxed">
          {l(
            'CompleteRecoveryDesc',
            'Kutudan gelen askıdaki çevrimdışı satışlar içeri alındıktan ve veri mutabakatı sağlandıktan sonra kurtarmayı tamamlayabilirsiniz. Bu işlemden sonra şubede yeni bir geçiş süreci başlatılabilir.'
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {l('RecoveryNotes', 'Kurtarma Raporu / Gerekçe')} <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn: Askıdaki 24 satış aktarıldı, kasa mutabakatı sağlandı, cihaz depoya çekildi."
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-purple-500 disabled:opacity-60"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {l('Cancel', 'İptal')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !reason.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition-colors disabled:opacity-50"
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              <CheckCircle2 size={15} />
              <span>{isSubmitting ? l('Saving', 'Kaydediliyor...') : l('CompleteRecovery', 'Kurtarmayı Onayla')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CompleteRecoveryModal;
