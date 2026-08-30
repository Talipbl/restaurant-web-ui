import React from 'react';
import { AlertCircle } from 'lucide-react';

/** Kurulum sihirbazı için form alanı bileşeni. */
export const DarkField: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string | null;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ label, htmlFor, required, error, description, children, className = '' }) => (
  <div className={`space-y-1.5 ${className}`}>
    <label htmlFor={htmlFor} className="block text-xs font-semibold tracking-tight text-slate-700 dark:text-slate-300">
      {label}
      {required && <span className="ml-1 font-bold text-rose-500 dark:text-rose-400">*</span>}
    </label>

    {children}

    {description && !error && (
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
    )}

    {error && (
      <p
        role="alert"
        className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400"
      >
        <AlertCircle size={13} className="shrink-0" />
        <span>{error}</span>
      </p>
    )}
  </div>
);

export const darkInputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 ' +
  'placeholder:text-slate-400 outline-none transition-colors focus:border-amber-500 ' +
  'focus:ring-2 focus:ring-amber-500/20 disabled:opacity-50 disabled:bg-slate-100 ' +
  'dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-600 ' +
  'dark:focus:border-amber-400/70 dark:focus:ring-amber-400/20 dark:disabled:bg-slate-900';

export const DarkInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input {...props} className={`${darkInputClass} ${props.className ?? ''}`} />
);

export const DarkSelect: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = (props) => (
  <select {...props} className={`${darkInputClass} ${props.className ?? ''}`} />
);

/** Çoklu seçim için bayrak (flags) enum'larında kullanılıyor. */
export const DarkCheckbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  id?: string;
}> = ({ checked, onChange, label, description, id }) => (
  <label
    htmlFor={id}
    className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700"
  >
    <input
      id={id}
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="mt-0.5 h-4 w-4 shrink-0 accent-amber-500"
    />
    <span className="min-w-0">
      <span className="block text-sm text-slate-800 dark:text-slate-200">{label}</span>
      {description && (
        <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </span>
      )}
    </span>
  </label>
);

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  ...props
}) => (
  <button
    {...props}
    className={
      'inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm ' +
      'font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus:outline-none ' +
      'focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed ' +
      `disabled:opacity-50 ${props.className ?? ''}`
    }
  >
    {children}
  </button>
);

export const GhostButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  children,
  ...props
}) => (
  <button
    {...props}
    className={
      'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 ' +
      'py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none ' +
      'focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 ' +
      'dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100 ' +
      `dark:focus-visible:ring-slate-500 ${props.className ?? ''}`
    }
  >
    {children}
  </button>
);

export const FormError: React.FC<{ message?: string | null }> = ({ message }) =>
  message ? (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
    >
      <AlertCircle size={14} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </p>
  ) : null;

