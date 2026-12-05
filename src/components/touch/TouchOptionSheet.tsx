import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { BottomSheet } from './BottomSheet';

export interface TouchOption {
  value: string;
  label: string;
  /** Seçeneğin altında küçük, soluk ikinci satır (ör. masa bölgesi). */
  description?: string;
  /** Sağda gösterilen kısa durum (ör. "Dolu"). */
  badge?: string;
  badgeTone?: 'neutral' | 'warning' | 'success';
  disabled?: boolean;
}

export interface TouchOptionSheetProps {
  value?: string;
  options: TouchOption[];
  onChange: (value: string) => void;
  /** Seçili değer yokken tetikleyicide görünen metin. */
  placeholder?: string;
  /** Çekmece başlığı. */
  title: string;
  disabled?: boolean;
  /** Seçenekler ızgarada kaç sütun olsun; masa gibi çok seçenekli listelerde 2–3. */
  columns?: 1 | 2 | 3;
  className?: string;
  'data-testid'?: string;
}

const BADGE_TONES: Record<NonNullable<TouchOption['badgeTone']>, string> = {
  neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  warning: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
};

const GRID_COLUMNS: Record<NonNullable<TouchOptionSheetProps['columns']>, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3',
};

/**
 * Açılır liste yerine dokunmatik seçim: 48px tetikleyici ve alttan açılan çekmecede 48px+ seçenekler.
 * Seçim yapılınca çekmece kapanır.
 */
export const TouchOptionSheet: React.FC<TouchOptionSheetProps> = ({
  value,
  options,
  onChange,
  placeholder,
  title,
  disabled = false,
  columns = 1,
  className = '',
  'data-testid': testId,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(true)}
        data-testid={testId}
        aria-haspopup="dialog"
        className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-sm font-semibold text-slate-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] ${className}`}
      >
        <span className={`truncate ${selected ? '' : 'text-slate-400 dark:text-slate-500'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={18} className="shrink-0 text-slate-400" />
      </button>

      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={title}>
        <div className={`grid gap-2 ${GRID_COLUMNS[columns]}`} role="listbox" aria-label={title}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                data-testid={testId ? `${testId}-option-${option.value}` : undefined}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={`min-h-[56px] flex items-center justify-between gap-2 px-3 rounded-xl border text-left active:scale-[0.98] disabled:opacity-40 ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                <span className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{option.label}</span>
                  {option.description && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{option.description}</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {option.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${BADGE_TONES[option.badgeTone ?? 'neutral']}`}
                    >
                      {option.badge}
                    </span>
                  )}
                  {isSelected && <Check size={18} className="text-emerald-600 dark:text-emerald-400" />}
                </span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </>
  );
};

export default TouchOptionSheet;
