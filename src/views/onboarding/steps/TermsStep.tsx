import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { onboardingService, tenantProfileService, type LegalTermsDto } from '../../../api/services';
import {
  DarkCheckbox,
  FormError,
  GhostButton,
  PrimaryButton,
} from '../onboardingFields';
import type { StepProps } from './stepTypes';

/** Kullanım şartları ve KVKK onayı adımı. */
export const TermsStep: React.FC<StepProps> = ({ state, l, submit, isSubmitting, error, onBack }) => {
  const [terms, setTerms] = useState<LegalTermsDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(state.isTermsAccepted);
  const [marketingConsent, setMarketingConsent] = useState(state.profile.marketingConsent);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    tenantProfileService
      .getTerms()
      .then((result) => {
        if (!cancelled) setTerms(result);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setLoadError(
            err?.message ??
              l('Onboarding:Terms:LoadFailed', 'Sözleşme bilgisi yüklenemedi.'),
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [l]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (!terms) {
      setLocalError(l('Onboarding:Terms:LoadFailed', 'Sözleşme bilgisi yüklenemedi.'));
      return;
    }
    if (!accepted) {
      setLocalError(
        l('Onboarding:Terms:MustAccept', 'Devam etmek için kullanım şartlarını onaylamalısınız.'),
      );
      return;
    }

    await submit(() =>
      onboardingService.acceptTerms({ version: terms.version, marketingConsent }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Terms:Title', 'Sözleşme ve KVKK onayı')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Terms:Description',
            'Devam etmeden önce kullanım şartlarını ve aydınlatma metnini okuyup onaylayın.',
          )}
        </p>
      </div>

      <FormError message={localError ?? loadError ?? error} />

      {terms && (
        <div className="flex flex-wrap gap-2">
          <a
            href={terms.termsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100"
          >
            <ExternalLink size={13} />
            {l('TermsOfUse', 'Kullanım şartları')}
          </a>
          <a
            href={terms.privacyUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100"
          >
            <ExternalLink size={13} />
            {l('PrivacyNotice', 'KVKK aydınlatma metni')}
          </a>
          <span className="self-center text-[11px] text-slate-500 dark:text-slate-400">
            {l('Version', 'Sürüm')}: {terms.version}
          </span>
        </div>
      )}

      <div className="space-y-2">
        <DarkCheckbox
          id="terms-accepted"
          checked={accepted}
          onChange={setAccepted}
          label={l('Onboarding:Terms:AcceptLabel', 'Kullanım şartlarını ve aydınlatma metnini okudum, onaylıyorum.')}
        />
        <DarkCheckbox
          id="marketing-consent"
          checked={marketingConsent}
          onChange={setMarketingConsent}
          label={l('Onboarding:Terms:MarketingLabel', 'Kampanya ve ürün duyurularını almak istiyorum.')}
          description={l(
            'Onboarding:Terms:MarketingHint',
            'İsteğe bağlıdır. Bu izni daha sonra istediğiniz zaman geri çekebilirsiniz.',
          )}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={isSubmitting || !terms}>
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

export default TermsStep;
