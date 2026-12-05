import React from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

interface WelcomeStepProps extends Pick<StepProps, 'state' | 'l'> {
  onStart: () => void;
}

/** Kurulum başlangıç ve hesap karşılama ekranı. */
export const WelcomeStep: React.FC<WelcomeStepProps> = ({ state, l, onStart }) => (
  <div className="space-y-6">
    <div className="space-y-2">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
        {l('Onboarding:Welcome:Title', 'Hoş geldiniz')}
      </h2>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {l(
          'Onboarding:Welcome:Description',
          'İşletmenizi kullanıma hazır hale getirmek için birkaç adımda temel bilgileri alacağız. Her adım kaydedilir; ara verirseniz kaldığınız yerden devam edebilirsiniz.',
        )}
      </p>
    </div>

    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
      <div className="flex items-center gap-3">
        <Mail size={16} className="shrink-0 text-amber-500 dark:text-amber-400" />
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {l('Onboarding:Welcome:AccountLabel', 'Kurulumu yapan hesap')}
          </p>
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-200">
            {state.adminEmail ?? l('Onboarding:Welcome:UnknownAccount', 'Bilinmiyor')}
          </p>
        </div>
      </div>

      {state.tenantDisplayName && (
        <div className="flex items-center gap-3">
          <ShieldCheck size={16} className="shrink-0 text-emerald-500 dark:text-emerald-400" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {l('Onboarding:Welcome:BusinessLabel', 'İşletme')}
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-200">
              {state.tenantDisplayName}
            </p>
          </div>
        </div>
      )}
    </div>

    <PrimaryButton type="button" onClick={onStart} className="w-full sm:w-auto">
      {l('Onboarding:Welcome:Start', 'Kuruluma başla')}
    </PrimaryButton>
  </div>
);

export default WelcomeStep;
