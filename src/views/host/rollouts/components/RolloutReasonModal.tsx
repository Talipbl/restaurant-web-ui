import React, { useState } from 'react';
import { AlertTriangle, X, Loader2 } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface RolloutReasonModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  isDanger?: boolean;
  isReasonRequired?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export const RolloutReasonModal: React.FC<RolloutReasonModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  isDanger = false,
  isReasonRequired = true,
  onClose,
  onConfirm,
}) => {
  const { l } = useLocalization();

  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReasonRequired && !reason.trim()) {
      setErrorMsg(l('ReasonRequired', 'Gerekçe zorunludur.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirm(reason.trim());
      handleClose();
    } catch (err) {
      const parsed = parseApiError(err, l('OperationFailed', 'İşlem başarısız oldu.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setReason('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                isDanger
                  ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                  : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {description && (
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {description}
          </p>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('Reason', 'Gerekçe')} {isReasonRequired && <span className="text-rose-500">*</span>}
            </label>
            <textarea
              rows={3}
              required={isReasonRequired}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={l('EnterReasonPlaceholder', 'İşlem gerekçesini yazınız...')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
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
              disabled={isSubmitting || (isReasonRequired && !reason.trim())}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-teal-600 hover:bg-teal-700 text-white'
              }`}
            >
              {isSubmitting && <Loader2 size={13} className="animate-spin" />}
              <span>{confirmLabel || l('Confirm', 'Onayla')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RolloutReasonModal;
