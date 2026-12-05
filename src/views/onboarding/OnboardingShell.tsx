import React from 'react';
import { CookingPot, Loader2 } from 'lucide-react';
import LanguageSelector from '../../components/common/LanguageSelector';
import ThemeToggle from '../../components/common/ThemeToggle';

interface OnboardingShellProps {
  title: string;
  subtitle?: string;
  stepper?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Kurulum sihirbazı için bağımsız tam ekran kabuk bileşeni. */
export const OnboardingShell: React.FC<OnboardingShellProps> = ({
  title,
  subtitle,
  stepper,
  children,
  footer,
}) => (
  <div className="min-h-screen w-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 font-sans relative overflow-x-hidden transition-colors duration-200">
    <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
    <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/30 bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-xl shadow-amber-500/25">
              <CookingPot size={22} className="stroke-[2.2]" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSelector />
            <ThemeToggle />
          </div>
        </div>

        {stepper}
      </header>

      <main className="flex-1">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xl shadow-slate-200/40 backdrop-blur sm:p-7 dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-2xl dark:shadow-black/40">
          {children}
        </div>
      </main>

      {footer && <footer className="text-center text-xs text-slate-500 dark:text-slate-400">{footer}</footer>}
    </div>
  </div>
);

export const OnboardingLoading: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
    <span className="flex items-center gap-2 text-sm">
      <Loader2 size={16} className="animate-spin" />
      {label}
    </span>
  </div>
);

export default OnboardingShell;
