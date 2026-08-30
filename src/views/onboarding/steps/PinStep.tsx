import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { onboardingService } from '../../../api/services';
import PinDigitsInput from '../../../components/common/PinDigitsInput';
import { DarkField, FormError, GhostButton, PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

/** Terminal oturum kilitleme PIN belirleme adımı. */
export const PinStep: React.FC<StepProps> = ({ state, l, submit, isSubmitting, error, onBack }) => {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (!/^[0-9]{4}$/.test(pin)) {
      setLocalError(l('PinMustBeFourDigits', 'PIN 4 haneli rakamlardan oluşmalıdır.'));
      return;
    }
    if (pin !== confirmPin) {
      setLocalError(l('PinsDoNotMatch', "Girdiğiniz PIN'ler eşleşmiyor."));
      return;
    }

    await submit(() => onboardingService.setPin({ pin }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Pin:Title', 'PIN belirleyin')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Pin:Description',
            'Terminal başındayken ekranı kilitleyip açmak için kullanacağınız 4 haneli PIN. Bu PIN yalnızca sizin bilginizdedir.',
          )}
        </p>
        {state.isPinSet && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {l('Onboarding:Pin:AlreadySet', 'Zaten bir PIN belirlediniz; yeni bir PIN girerek değiştirebilirsiniz.')}
          </p>
        )}
      </div>

      <FormError message={localError ?? error} />

      <DarkField label={l('Pin', 'PIN')} htmlFor="onboarding-pin">
        <PinDigitsInput id="onboarding-pin" value={pin} onChange={setPin} autoFocus />
      </DarkField>

      {/* İkinci alanda tuş takımı gizli: iki takım alt alta ekranı gereksiz uzatıyor. */}
      <DarkField label={l('ConfirmPin', 'PIN (Tekrar)')} htmlFor="onboarding-pin-confirm">
        <PinDigitsInput
          id="onboarding-pin-confirm"
          value={confirmPin}
          onChange={setConfirmPin}
          showKeypad={false}
        />
      </DarkField>

      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={15} className="animate-spin" />}
          {l('SaveAndContinue', 'Kaydet ve devam et')}
        </PrimaryButton>
        {onBack && (
          <GhostButton type="button" onClick={onBack} disabled={isSubmitting}>
            {l('Back', 'Geri')}
          </GhostButton>
        )}
      </div>
    </form>
  );
};

export default PinStep;
