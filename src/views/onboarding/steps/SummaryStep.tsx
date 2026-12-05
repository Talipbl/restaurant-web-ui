import React from 'react';
import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react';
import { OnboardingStep, onboardingService } from '../../../api/services';
import { FormError, GhostButton, PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

interface SummaryStepProps extends StepProps {
  onGoToStep: (step: OnboardingStep) => void;
}

/** Kurulum özeti ve tamamlama adımı. */
export const SummaryStep: React.FC<SummaryStepProps> = ({
  state,
  l,
  submit,
  isSubmitting,
  error,
  onBack,
  onGoToStep,
}) => {
  const profile = state.profile;

  const checklist = [
    {
      step: OnboardingStep.Contact,
      done: profile.isContactComplete,
      label: l('Onboarding:Contact:Title', 'Yetkili kişi'),
    },
    {
      step: OnboardingStep.Business,
      done: profile.isBusinessComplete,
      label: l('Onboarding:Business:Title', 'İşletmeniz'),
    },
    {
      step: OnboardingStep.Terms,
      done: state.isTermsAccepted,
      label: l('Onboarding:Terms:Title', 'Sözleşme ve KVKK onayı'),
    },
    {
      step: OnboardingStep.Pin,
      done: state.isPinSet,
      label: l('Onboarding:Pin:Title', 'PIN belirleyin'),
    },
  ];

  const handleComplete = async () => {
    await submit(() => onboardingService.complete());
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Summary:Title', 'Neredeyse hazır')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Summary:Description',
            'Aşağıdakileri tamamladıktan sonra kurulumu bitirebilirsiniz. Eksik bir kalemin üzerine tıklayarak o adıma dönebilirsiniz.',
          )}
        </p>
      </div>

      <FormError message={error} />

      <ul className="space-y-2">
        {checklist.map((item) => (
          <li key={item.step}>
            <button
              type="button"
              onClick={() => onGoToStep(item.step)}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700 cursor-pointer"
            >
              {item.done ? (
                <CheckCircle2 size={16} className="shrink-0 text-emerald-500 dark:text-emerald-400" />
              ) : (
                <CircleAlert size={16} className="shrink-0 text-amber-500 dark:text-amber-400" />
              )}
              <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {item.done ? l('Completed', 'Tamamlandı') : l('Missing', 'Eksik')}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="button" onClick={handleComplete} disabled={isSubmitting || !state.canComplete}>
          {isSubmitting && <Loader2 size={15} className="animate-spin" />}
          {l('Onboarding:Summary:Finish', 'Kurulumu bitir')}
        </PrimaryButton>
        {onBack && (
          <GhostButton type="button" onClick={onBack} disabled={isSubmitting}>
            {l('Back', 'Geri')}
          </GhostButton>
        )}
      </div>

      {!state.canComplete && (
        <p className="text-xs text-slate-500">
          {l(
            'Onboarding:Summary:CannotComplete',
            'Eksik adımlar tamamlanmadan kurulum bitirilemez.',
          )}
        </p>
      )}
    </div>
  );
};

export default SummaryStep;
