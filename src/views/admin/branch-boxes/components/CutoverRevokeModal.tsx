import React, { useState } from 'react';
import { Undo2, X } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { cutoverAuthorizationService } from '../../../../api/services/sync/cutoverAuthorizationService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface CutoverRevokeModalProps {
  isOpen: boolean;
  authId: string | null;
  boxName?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const CutoverRevokeModal: React.FC<CutoverRevokeModalProps> = ({
  isOpen,
  authId,
  boxName,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !authId) return null;

  const isFormValid = reason.trim().length >= 5;

  const handleRevoke = async () => {
    if (!isFormValid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await cutoverAuthorizationService.revoke(authId, { reason: reason.trim() });
      setReason('');
      onSuccess();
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
      data-testid="cutover-revoke-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Undo2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('RevokeCutoverApprovalTitle', 'Geçiş Onayını Geri Al')}
              </h3>
              {boxName && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{boxName}</p>
              )}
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
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {l(
              'RevokeCutoverApprovalInfo',
              'Geçiş paketi henüz üretilmediği için onayı serbestçe geri alabilirsiniz. Bu işlem için zorunlu bir gerekçe belirtmeniz gerekmektedir.'
            )}
          </p>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>{l('RevokeReason', 'Geri Alma Gerekçesi')}</span>
              <span className="text-[11px] font-normal text-slate-400">
                {reason.trim().length} / 5 min
              </span>
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={l('RevokeReasonPlaceholder', 'Onayın neden geri alındığını açıklayınız...')}
              disabled={loading}
              className="w-full text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-slate-600"
            />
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
            onClick={handleRevoke}
            disabled={!isFormValid || loading}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-50 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            {loading ? (
              <span className="inline-block size-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Undo2 size={14} />
            )}
            <span>{l('RevokeCutoverApproval', 'Onayı Geri Al')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CutoverRevokeModal;
