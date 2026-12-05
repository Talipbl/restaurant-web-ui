import React, { useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import { UNIT_OPTIONS, type UnitOption, normalizeUnitCode } from '../../constants/units';
import { Select, type Option } from './Select';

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
  isClearable?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  count: 'Adet / Sayım',
  weight: 'Ağırlık',
  volume: 'Hacim',
  custom: 'Özel / Diğer',
};

export const UnitSelect: React.FC<UnitSelectProps> = ({
  id,
  value = '',
  onChange,
  options = UNIT_OPTIONS,
  placeholder = 'Birim seçiniz...',
  disabled = false,
  className = '',
  selectClassName = '',
  error = false,
  groupByCategory = false,
  isClearable = false,
  'aria-label': ariaLabel,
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
        list.push({ value: trimmed, label: trimmed });
      }
    }
    return list;
  }, [options, value]);

  // Convert to Select Option format
  const selectOptions: Option[] = useMemo(() => {
    return mergedOptions.map((opt) => ({
      value: opt.value,
      label: groupByCategory && (opt as any).category
        ? `[${CATEGORY_LABELS[(opt as any).category] || (opt as any).category}] ${opt.label}`
        : opt.label,
    }));
  }, [mergedOptions, groupByCategory]);

  const hasError = Boolean(error);
  const errorMessage = typeof error === 'string' ? error : undefined;

  return (
    <div className={`w-full ${className}`}>
      <Select
        id={id}
        aria-label={ariaLabel}
        value={normalizedValue || value}
        onChange={onChange}
        disabled={disabled}
        options={selectOptions}
        placeholder={placeholder}
        error={hasError}
        isClearable={isClearable}
        className={selectClassName}
      />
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
