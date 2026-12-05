import React from 'react';
import { Loader2, Save } from 'lucide-react';
import type { AddressDto } from '../../api/services';

export type Localize = (key: string, fallback: string) => string;

export const emptyAddress = (): AddressDto => ({
  country: '',
  city: '',
  district: '',
  line: '',
  postalCode: '',
});

/** Profil bölümü form konteyneri ve kayıt butonu. */
export const ProfileSection: React.FC<{
  title: string;
  description?: string;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  iconColor?: string;
  badgeBgClass?: string;
  isComplete?: boolean;
  isSaving: boolean;
  canEdit: boolean;
  onSubmit: (event: React.FormEvent) => void;
  l: Localize;
  id?: string;
  children: React.ReactNode;
}> = ({
  title,
  description,
  icon: Icon,
  iconColor = 'text-amber-600 dark:text-amber-400',
  badgeBgClass = 'bg-amber-500/10 border-amber-500/20',
  isComplete,
  isSaving,
  canEdit,
  onSubmit,
  l,
  id,
  children,
}) => (
  <form id={id} onSubmit={onSubmit} className="card p-6 space-y-5 scroll-mt-24">
    <header className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        {Icon && (
          <div className={`p-2.5 rounded-xl border shrink-0 ${badgeBgClass}`}>
            <Icon size={20} className={iconColor} />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{title}</h2>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
          )}
        </div>
      </div>
      {isComplete !== undefined && (
        <span
          className={[
            'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold',
            isComplete
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
          ].join(' ')}
        >
          {isComplete ? l('Completed', 'Tamamlandı') : l('Missing', 'Eksik')}
        </span>
      )}
    </header>

    <div className="space-y-4">{children}</div>

    {canEdit && (
      <div className="flex justify-end pt-2">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {l('Save', 'Kaydet')}
        </button>
      </div>
    )}
  </form>
);

/** Ortak adres formu giriş alanları. */
export const AddressFields: React.FC<{
  value: AddressDto;
  onChange: (next: AddressDto) => void;
  disabled?: boolean;
  idPrefix: string;
  l: Localize;
}> = ({ value, onChange, disabled, idPrefix, l }) => {
  const set = (key: keyof AddressDto) => (event: React.ChangeEvent<HTMLInputElement>) =>
    onChange({ ...value, [key]: event.target.value });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-city`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {l('City', 'İl')}
        </label>
        <input
          id={`${idPrefix}-city`}
          className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={value.city}
          onChange={set('city')}
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-district`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {l('District', 'İlçe')}
        </label>
        <input
          id={`${idPrefix}-district`}
          className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={value.district}
          onChange={set('district')}
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <label htmlFor={`${idPrefix}-line`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {l('AddressLine', 'Açık adres')}
        </label>
        <input
          id={`${idPrefix}-line`}
          className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={value.line}
          onChange={set('line')}
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-postal`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {l('PostalCode', 'Posta kodu')}
        </label>
        <input
          id={`${idPrefix}-postal`}
          className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={value.postalCode}
          onChange={set('postalCode')}
          disabled={disabled}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-country`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {l('Country', 'Ülke')}
        </label>
        <input
          id={`${idPrefix}-country`}
          className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={value.country}
          onChange={set('country')}
          disabled={disabled}
        />
      </div>
    </div>
  );
};
