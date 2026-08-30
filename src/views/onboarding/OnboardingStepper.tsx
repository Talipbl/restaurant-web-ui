import React from 'react';
import { Check } from 'lucide-react';
import { OnboardingStep } from '../../api/services';

export interface StepDefinition {
  step: OnboardingStep;
  label: string;
  optional?: boolean;
}

interface OnboardingStepperProps {
  steps: StepDefinition[];
  activeStep: OnboardingStep;
  /** Sunucunun bildirdiği ilerleme - bundan küçük adımlar tamamlanmış sayılır. */
  serverStep: OnboardingStep;
  onSelect: (step: OnboardingStep) => void;
}

/** Kurulum sihirbazı adımları ve ilerleme çubuğu. */
export const OnboardingStepper: React.FC<OnboardingStepperProps> = ({
  steps,
  activeStep,
  serverStep,
  onSelect,
}) => (
  <nav aria-label="Onboarding" className="w-full">
    <ol className="flex items-center justify-between w-full">
      {steps.map((definition, index) => {
        const isDone = definition.step < serverStep;
        const isActive = definition.step === activeStep;
        const isReachable = definition.step <= serverStep;

        return (
          <React.Fragment key={definition.step}>
            <li className="flex items-center shrink-0">
              <button
                type="button"
                disabled={!isReachable}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => isReachable && onSelect(definition.step)}
                className={[
                  'flex items-center gap-1.5 rounded-xl px-2 py-1.5 sm:px-2.5 text-xs font-medium transition-colors',
                  isReachable ? 'cursor-pointer' : 'cursor-not-allowed opacity-40',
                  isActive
                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-1 ring-amber-500/40 dark:ring-amber-400/40 font-semibold'
                    : isDone
                      ? 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                    isDone
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : isActive
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
                  ].join(' ')}
                >
                  {isDone ? <Check size={13} className="stroke-[3]" /> : index + 1}
                </span>
                <span className="hidden md:inline whitespace-nowrap">{definition.label}</span>
                {isActive && <span className="inline md:hidden whitespace-nowrap text-[11px]">{definition.label}</span>}
              </button>
            </li>

            {index < steps.length - 1 && (
              <li
                aria-hidden
                className={[
                  'flex-1 mx-1 sm:mx-1.5 h-0.5 min-w-1.5 rounded-full',
                  isDone
                    ? 'bg-emerald-500/40 dark:bg-emerald-500/40'
                    : 'bg-slate-200 dark:bg-slate-800',
                ].join(' ')}
              />
            )}
          </React.Fragment>
        );
      })}
    </ol>
  </nav>
);

export default OnboardingStepper;
