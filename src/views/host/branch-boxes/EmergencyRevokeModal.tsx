import React, { useState } from 'react';
import { AlertTriangle, ShieldAlert, X, Loader2 } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { hostBranchBoxService, type BranchBoxDto } from '../../../api/services/devices/hostBranchBoxService';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface EmergencyRevokeModalProps {
  isOpen: boolean;
  box: BranchBoxDto | null;
  onClose: () => void;
  onSuccess: () => void;
}

/**
 * EmergencyRevokeModal (FED-183)
 *
 * KRİTİK OPERASYONEL KURAL:
 * Acil iptal işlemi şubedeki satışı ANINDA DURDURMAZ!
 * Cihaz mevcut açık iş günü ve oturum ömrü boyunca yerelde satmaya devam edebilir.
 * Operatörün bunu bilerek zorunlu gerekçe ile işlem yapması şarttır.
 * Şube bu işlemden sonra 'RecoveryRequired' durumuna geçer.
 */
export const EmergencyRevokeModal: React.FC<EmergencyRevokeModalProps> = ({
  isOpen,
  box,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [reason, setReason] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !box) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !isConfirmed) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await hostBranchBoxService.emergencyRevoke(box.id, { reason: reason.trim() });
      onSuccess();
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedEmergencyRevoke', 'Acil iptal işlemi başarısız oldu.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-rose-100 dark:border-rose-950 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('EmergencyRevokeTitle', 'Acil Kutu İptali (Emergency Revoke)')}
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

        {/* Çok Önemli Operasyonel Uyarı */}
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 p-4 space-y-2 text-xs text-rose-800 dark:text-rose-300">
          <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-400">
            <AlertTriangle size={18} />
            <span>{l('EmergencyNoticeHeadline', 'DİKKAT: Şubedeki satış anında DURMAZ!')}</span>
          </div>
          <p className="leading-relaxed">
            {l(
              'EmergencyNoticeDetails',
              'Bu işlem buluttaki tek yazar yetkisini kaldırır ve şubeyi "Kurtarma Gerekli (RecoveryRequired)" durumuna geçirir. Ancak yerel kutu açık iş günü kapanana kadar yerelde satış yapmaya devam edebilir. Operatör acil müdahaleden sonra şubedeki personelle iletişime geçmelidir.'
            )}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {l('EmergencyRevokeReason', 'Acil İptal Gerekçesi (Zorunlu)')} <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn: Cihaz donanım arızası, şube ağında kritik kesinti veya acil operasyonel müdahale..."
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-rose-500 disabled:opacity-60"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isConfirmed}
              onChange={(e) => setIsConfirmed(e.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 rounded-sm border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed select-none">
              {l(
                'EmergencyRevokeAcknowledge',
                'Şube satışının fiziksel olarak hemen kesilmeyeceğini ve sonrasında "Kurtarmayı Tamamla" prosedürünün işletilmesi gerektiğini anladım ve onaylıyorum.'
              )}
            </span>
          </label>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !reason.trim() || !isConfirmed}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors disabled:opacity-50"
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              <span>{isSubmitting ? l('Processing', 'İşleniyor...') : l('ConfirmEmergencyRevoke', 'Yetkiyi Acil İptal Et')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmergencyRevokeModal;
