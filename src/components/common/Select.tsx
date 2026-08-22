import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Search, Loader2, Check, X } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value?: string;
  onChange?: (value: string) => void;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  error?: boolean;
}

export const Select: React.FC<SelectProps> = ({
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  className = '',
  error = false,
}) => {
  const { l } = useLocalization();
  const effectivePlaceholder = placeholder || l('SelectPlaceholder', 'Seçiniz...');
  return (
    <div className={`relative ${className}`}>
      <select
        value={value ?? ''}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        className={`w-full appearance-none px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:cursor-not-allowed shadow-2xs pr-10 ${
          error
            ? 'border-rose-300 text-rose-900 focus:border-rose-500 focus:ring-rose-500/20'
            : 'border-slate-300 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500/20'
        }`}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
      />
    </div>
  );
};

export interface AsyncSelectProps {
  value?: string;
  onChange?: (value: string, option?: Option) => void;
  loadOptions: (query: string) => Promise<Option[]>;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  defaultOptions?: Option[];
}

export const AsyncSelect: React.FC<AsyncSelectProps> = ({
  value,
  onChange,
  loadOptions,
  placeholder = 'Arayıp seçiniz...',
  disabled = false,
  className = '',
  defaultOptions = [],
}) => {
  const { l } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<Option[]>(defaultOptions);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoading(true);

    const handler = setTimeout(() => {
      loadOptions(query)
        .then((res) => {
          if (isMounted) setOptions(res);
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(handler);
    };
  }, [query, isOpen, loadOptions]);

  const handleSelect = (opt: Option) => {
    if (onChange) onChange(opt.value, opt);
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-left focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100 disabled:cursor-not-allowed shadow-2xs"
      >
        <span className={selectedOption ? 'text-slate-900 font-medium' : 'text-slate-400'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={16} className="text-slate-400 shrink-0 ml-2" />
      </button>

      {isOpen && (
        <div className="absolute top-[calc(100%+4px)] left-0 right-0 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 max-h-60 overflow-y-auto">
          <div className="relative mb-2">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={l('Search', 'Ara...')}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center p-4 text-xs text-slate-400 gap-2">
              <Loader2 size={14} className="animate-spin text-emerald-600" />
              <span>{l('Loading', 'Yükleniyor...')}</span>
            </div>
          ) : options.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">{l('NoDataFound', 'Sonuç bulunamadı')}</div>
          ) : (
            <div className="space-y-0.5">
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check size={14} className="text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Select;
