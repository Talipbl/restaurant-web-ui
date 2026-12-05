import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { onboardingService } from '../../../api/services';
import { DarkField, DarkInput, FormError, PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

/** Parola karmaşıklık puanı hesaplama. */
function scorePassword(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 4);
}

export const PasswordStep: React.FC<StepProps> = ({ l, submit, isSubmitting, error }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [reveal, setReveal] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const score = useMemo(() => scorePassword(password), [password]);

  const strengthLabels = [
    l('PasswordStrength:VeryWeak', 'Çok zayıf'),
    l('PasswordStrength:Weak', 'Zayıf'),
    l('PasswordStrength:Fair', 'Orta'),
    l('PasswordStrength:Good', 'İyi'),
    l('PasswordStrength:Strong', 'Güçlü'),
  ];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (password !== confirm) {
      setLocalError(l('PasswordsDoNotMatch', 'Girdiğiniz parolalar eşleşmiyor.'));
      return;
    }

    await submit(() => onboardingService.setPassword({ newPassword: password }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Password:Title', 'Parolanızı belirleyin')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Password:Description',
            'Bu parolayla bundan sonra normal giriş yapacaksınız. Davet bağlantısı tek kullanımlıktır ve tekrar çalışmaz.',
          )}
        </p>
      </div>

      <FormError message={localError ?? error} />

      <DarkField
        label={l('NewPassword', 'Yeni Parola')}
        htmlFor="onboarding-password"
        required
        description={
          password
            ? `${l('PasswordStrength', 'Parola gücü')}: ${strengthLabels[score]}`
            : undefined
        }
      >
        <div className="relative">
          <DarkInput
            id="onboarding-password"
            type={reveal ? 'text' : 'password'}
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setReveal((current) => !current)}
            aria-label={reveal ? l('HidePassword', 'Gizle') : l('ShowPassword', 'Göster')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
          >
            {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </DarkField>

      {password && (
        <div aria-hidden className="flex gap-1">
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={[
                'h-1 flex-1 rounded-full transition-colors',
                index < score
                  ? score <= 1
                    ? 'bg-rose-500'
                    : score === 2
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  : 'bg-slate-200 dark:bg-slate-800',
              ].join(' ')}
            />
          ))}
        </div>
      )}

      <DarkField
        label={l('ConfirmPassword', 'Parolayı tekrar girin')}
        htmlFor="onboarding-password-confirm"
        required
      >
        <DarkInput
          id="onboarding-password-confirm"
          type={reveal ? 'text' : 'password'}
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </DarkField>

      <PrimaryButton type="submit" disabled={isSubmitting || !password}>
        {isSubmitting && <Loader2 size={15} className="animate-spin" />}
        {l('SaveAndContinue', 'Kaydet ve devam et')}
      </PrimaryButton>
    </form>
  );
};

export default PasswordStep;
