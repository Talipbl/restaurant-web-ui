import React, { useMemo } from 'react';
import { ChevronDown, AlertCircle } from 'lucide-react';
import { UNIT_OPTIONS, type UnitOption, normalizeUnitCode } from '../../constants/units';

export interface UnitSelectProps {
  id?: string;
  name?: string;
  value?: string;
  onChange?: (value: string) => void;
  options?: UnitOption[] | { value: string; label: string; category?: string }[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  selectClassName?: string;
  error?: boolean | string;
  required?: boolean;
  'aria-label'?: string;
  groupByCategory?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  count: 'Adet / Sayım',
  weight: 'Ağırlık',
  volume: 'Hacim',
  custom: 'Özel / Diğer',
};

export const UnitSelect: React.FC<UnitSelectProps> = ({
  id,
  name,
  value = '',
  onChange,
  options = UNIT_OPTIONS,
  placeholder = 'Birim seçiniz...',
  disabled = false,
  className = '',
  selectClassName = '',
  error = false,
  required = false,
  'aria-label': ariaLabel,
  groupByCategory = false,
}) => {
  const normalizedValue = normalizeUnitCode(value);

  // Ensure the current value is present in options list so existing/custom units are never lost
  const mergedOptions = useMemo(() => {
    const list = [...options];
    if (value && value.trim()) {
      const trimmed = value.trim();
      const norm = normalizeUnitCode(trimmed);
      const exists = list.some(
        (opt) =>
          opt.value.toLowerCase() === trimmed.toLowerCase() ||
          opt.value.toLowerCase() === norm.toLowerCase()
      );
      if (!exists) {
        list.unshift({
          value: trimmed,
          label: `${trimmed} (Özel)`,
          category: 'custom',
        } as any);
      }
    }
    return list;
  }, [options, value]);

  // Group options by category if requested
  const grouped = useMemo(() => {
    if (!groupByCategory) return null;
    const map = new Map<string, typeof mergedOptions>();
    mergedOptions.forEach((opt) => {
      const cat = opt.category || 'custom';
      if (!map.has(cat)) {
        map.set(cat, []);
      }
      map.get(cat)!.push(opt);
    });
    return map;
  }, [groupByCategory, mergedOptions]);

  const hasError = Boolean(error);
  const errorMessage = typeof error === 'string' ? error : undefined;

  return (
    <div className={`w-full ${className}`}>
      <div className="relative">
        <select
          id={id}
          name={name}
          value={normalizedValue || value}
          onChange={(e) => onChange && onChange(e.target.value)}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel}
          aria-invalid={hasError}
          className={`w-full appearance-none px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 shadow-2xs pr-10 cursor-pointer ${
            hasError
              ? 'border-rose-300 text-rose-900 focus:border-rose-500 focus:ring-rose-500/20'
              : 'border-slate-300 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500/20'
          } ${selectClassName}`}
        >
          {placeholder && (
            <option value="" disabled={required}>
              {placeholder}
            </option>
          )}

          {grouped ? (
            Array.from(grouped.entries()).map(([catKey, items]) => (
              <optgroup
                key={catKey}
                label={CATEGORY_LABELS[catKey] || catKey}
              >
                {items.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            ))
          ) : (
            mergedOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          )}
        </select>
        <ChevronDown
          size={16}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
      </div>
      {errorMessage && (
        <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  );
};

export default UnitSelect;
