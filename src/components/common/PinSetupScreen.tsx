import React, { useState } from 'react';
import { CookingPot, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import PinDigitsInput from './PinDigitsInput';

interface PinSetupScreenProps {
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
  cardTitle: string;
  cardDescription: string;
  submitLabel: string;
  savingLabel: string;
  onSubmit: (pin: string) => Promise<void>;
  footer?: React.ReactNode;
}

/**
 * PIN belirleme ve sıfırlama ekranları için modern Tailwind iskeleti.
 */
export const PinSetupScreen: React.FC<PinSetupScreenProps> = ({
  icon,
  title,
  subtitle,
  cardTitle,
  cardDescription,
  submitLabel,
  savingLabel,
  onSubmit,
  footer,
}) => {
  const { l } = useLocalization();
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^[0-9]{4}$/.test(pin)) {
      setError(l('PinMustBeFourDigits', 'PIN 4 haneli rakamlardan oluşmalıdır.'));
      return;
    }
    if (pin !== confirmPin) {
      setError(l('PinsDoNotMatch', "Girdiğiniz PIN'ler eşleşmiyor."));
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(pin);
    } catch (err: any) {
      setError(err?.message || l('PinCouldNotBeSet', 'PIN belirlenemedi.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-slate-950 text-slate-100 font-sans relative overflow-hidden">
      {/* Arka Plan Dekorasyonu */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Marka & Başlık Bölümü */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-xl shadow-amber-500/25 border border-amber-300/30 text-slate-950 mb-2">
            {icon || <KeyRound size={26} className="stroke-[2.2]" />}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Ana Kart */}
        <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-100">{cardTitle}</h2>
            <p className="text-xs text-slate-400 mt-1">{cardDescription}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Yeni PIN */}
            <div className="space-y-2">
              <label
                htmlFor="new-pin"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                {l('NewPin', 'Yeni PIN')}
              </label>
              <PinDigitsInput id="new-pin" value={pin} onChange={setPin} autoFocus />
            </div>

            {/* PIN Tekrar */}
            <div className="space-y-2">
              <label
                htmlFor="confirm-pin"
                className="block text-xs font-bold uppercase tracking-wider text-slate-300"
              >
                {l('ConfirmPin', 'PIN (Tekrar)')}
              </label>
              <PinDigitsInput id="confirm-pin" value={confirmPin} onChange={setConfirmPin} />
            </div>

            {/* Hata Bildirimi */}
            {error && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs font-medium animate-shake">
                {error}
              </div>
            )}

            {/* Kaydet Butonu */}
            <button
              type="submit"
              disabled={isSubmitting || pin.length !== 4 || confirmPin.length !== 4}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:pointer-events-none text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>{savingLabel}</span>
                </>
              ) : (
                <span>{submitLabel}</span>
              )}
            </button>
          </form>

          {/* Güvenlik Notu */}
          <div className="flex items-center justify-center gap-2 pt-2 text-[11px] text-slate-500">
            <ShieldCheck size={15} className="text-emerald-500 shrink-0" />
            <span>{l('PinStoredHashed', "PIN'iniz güvenli biçimde hash'lenerek saklanır.")}</span>
          </div>

          {/* Footer Bağlantıları */}
          {footer && (
            <div className="pt-4 border-t border-slate-800/80 flex items-center justify-center text-xs text-slate-400">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PinSetupScreen;
