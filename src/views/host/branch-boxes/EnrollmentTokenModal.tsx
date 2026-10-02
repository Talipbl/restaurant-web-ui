import React, { useState } from 'react';
import { KeyRound, Copy, Check, AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import type { BranchBoxEnrollmentTokenDto } from '../../../api/services/devices/hostBranchBoxService';

interface EnrollmentTokenModalProps {
  isOpen: boolean;
  boxName: string;
  tokenData: BranchBoxEnrollmentTokenDto | null;
  onClose: () => void;
}

/**
 * EnrollmentTokenModal (FED-183)
 *
 * KRİTİK GÜVENLİK KURALI:
 * Enrollment token ve kimlik sırrı yalnız BİR KEZ gösterilir.
 * Modal kapatıldığında çağıran bileşenin state'i de null'a çekilerek
 * React durumunda, arayüzde veya panoda kalıcı tutulması önlenir.
 */
export const EnrollmentTokenModal: React.FC<EnrollmentTokenModalProps> = ({
  isOpen,
  boxName,
  tokenData,
  onClose,
}) => {
  const { l } = useLocalization();
  const [copied, setCopied] = useState(false);

  if (!isOpen || !tokenData) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tokenData.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      setCopied(true);
    }
  };

  const handleSafeClose = () => {
    // Sırrı arayüz durumundan temizle
    setCopied(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center">
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('EnrollmentTokenTitle', 'BranchBox Kurulum Tokenı')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {boxName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Güvenlik Uyarısı */}
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3.5 flex gap-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle size={18} className="shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {l('SecretOneTimeWarningTitle', 'Önemli: Bu anahtar yalnızca bir kez gösterilir!')}
            </div>
            <p className="text-amber-700 dark:text-amber-300/80 leading-relaxed">
              {l(
                'SecretOneTimeWarningDesc',
                'Güvenlik gereği kimlik sırrı sunucuda hash olarak saklanır ve pencereyi kapattıktan sonra tekrar görüntülenemez. Lütfen şube cihazındaki kurulum ekranına giriniz.'
              )}
            </p>
          </div>
        </div>

        {/* Token Kopyalama Alanı */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {l('EnrollmentTokenLabel', 'Tek Kullanımlık Kurulum Kodu (Token)')}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={tokenData.token}
              className="flex-1 font-mono text-xs px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white select-all focus:outline-hidden"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                copied
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
              }`}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? l('Copied', 'Kopyalandı') : l('Copy', 'Kopyala')}</span>
            </button>
          </div>
        </div>

        {/* Bitiş Süresi & Bilgilendirme */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={15} className="text-emerald-500" />
            <span>{l('TokenExpiresAt', 'Geçerlilik Bitişi')}:</span>
          </div>
          <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
            {new Date(tokenData.expiresAt).toLocaleString()}
          </span>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={handleSafeClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
          >
            {l('IHaveSavedTheToken', 'Tokenı Kaydettim ve Pencereyi Kapat')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EnrollmentTokenModal;
