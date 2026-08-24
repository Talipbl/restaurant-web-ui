import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Loader2, Check, X } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  value?: string;
  onChange?: (value: string) => void;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  error?: boolean;
  isClearable?: boolean;
  isSearchable?: boolean;
  searchPlaceholder?: string;
  'data-testid'?: string;
  testId?: string;
  'aria-label'?: string;
}

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
}

export const Select: React.FC<SelectProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  className = '',
  error = false,
  isClearable = false,
  isSearchable = true,
  searchPlaceholder,
  'data-testid': dataTestId,
  testId,
  'aria-label': ariaLabel,
}) => {
  const { l } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);

  const effectivePlaceholder = placeholder || l('SelectPlaceholder', 'Seçiniz...');
  const selectedOption = options.find((o) => o.value === value);

  // Client-side search filtering
  const filteredOptions = React.useMemo(() => {
    if (!searchQuery.trim()) return options;
    const q = searchQuery.toLowerCase().trim();
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, searchQuery]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !dropdownRef.current?.contains(target) &&
        !dropdownMenuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Recalculate position for portal
  useEffect(() => {
    if (!isOpen) {
      setDropdownPosition(null);
      setSearchQuery('');
      return;
    }

    const updatePosition = () => {
      const rect = dropdownRef.current?.getBoundingClientRect();
      if (!rect) return;
      setDropdownPosition({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  const handleSelect = (opt: Option) => {
    if (opt.disabled) return;
    if (onChange) onChange(opt.value);
    setIsOpen(false);
  };

  const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onChange?.('');
  };

  return (
    <div
      ref={dropdownRef}
      className={`relative ${isOpen ? 'z-[60]' : ''} ${className}`}
    >
      <button
        type="button"
        id={id}
        data-testid={dataTestId || testId}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(event) => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            setIsOpen((open) => !open);
          }
          if (event.key === 'Escape' && isOpen) {
            setIsOpen(false);
          }
        }}
        className={`w-full flex items-center justify-between px-3.5 h-11 bg-white border rounded-xl text-sm text-left transition-all focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:cursor-not-allowed shadow-2xs cursor-pointer ${
          error
            ? 'border-rose-300 text-rose-900 focus:border-rose-500 focus:ring-rose-500/20'
            : 'border-slate-300 text-slate-900 focus:border-emerald-500 focus:ring-emerald-500/20'
        }`}
      >
        <span className={selectedOption ? 'text-slate-900 font-medium truncate' : 'text-slate-400 truncate'}>
          {selectedOption ? selectedOption.label : effectivePlaceholder}
        </span>
        <span className="flex items-center gap-1 shrink-0 ml-2">
          {isClearable && selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-0.5 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
              title={l('ClearSelection', 'Seçimi Temizle')}
              aria-label={l('ClearSelection', 'Seçimi Temizle')}
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-emerald-600' : ''}`}
          />
        </span>
      </button>

      {isOpen && dropdownPosition && createPortal(
        <div
          ref={dropdownMenuRef}
          style={{
            position: 'fixed',
            top: dropdownPosition.top,
            left: dropdownPosition.left,
            width: dropdownPosition.width,
          }}
          className="z-[100] bg-white border border-slate-200 rounded-xl shadow-xl p-2 max-h-60 overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-100"
        >
          {isSearchable && options.length > 5 && (
            <div className="relative mb-2">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder || l('Search', 'Ara...')}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">{l('NoDataFound', 'Sonuç bulunamadı')}</div>
          ) : (
            <div className="space-y-0.5">
              {filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                      opt.disabled
                        ? 'opacity-50 cursor-not-allowed text-slate-400'
                        : isSelected
                          ? 'bg-emerald-50 text-emerald-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check size={14} className="text-emerald-600 shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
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
  minQueryLength?: number;
  minQueryMessage?: string;
  isClearable?: boolean;
  selectedLabel?: string;
}

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
}

export const AsyncSelect: React.FC<AsyncSelectProps> = ({
  value,
  onChange,
  loadOptions,
  placeholder = 'Arayıp seçiniz...',
  disabled = false,
  className = '',
  defaultOptions = [],
  minQueryLength = 0,
  minQueryMessage,
  isClearable = false,
  selectedLabel,
}) => {
  const { l } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<Option[]>(defaultOptions);
  const [loading, setLoading] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value) ||
    (value && selectedLabel ? { value, label: selectedLabel } : undefined);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !dropdownRef.current?.contains(target) &&
        !dropdownMenuRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDropdownPosition(null);
      return;
    }

    const updatePosition = () => {
      const rect = dropdownRef.current?.getBoundingClientRect();
      if (!rect) return;
      setDropdownPosition({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (query.trim().length < minQueryLength) {
      setOptions(defaultOptions);
      setLoading(false);
      return;
    }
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

  const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onChange?.('');
    setQuery('');
    setOptions(defaultOptions);
  };

  return (
    <div
      ref={dropdownRef}
      className={`relative ${isOpen ? 'z-[60]' : ''} ${className}`}
    >
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(event) => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            setIsOpen((open) => !open);
          }
        }}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-left focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100 disabled:cursor-not-allowed shadow-2xs"
      >
        <span className={selectedOption ? 'text-slate-900 font-medium' : 'text-slate-400'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0 ml-2">
          {isClearable && selectedOption && (
            <button
              type="button"
              onClick={handleClear}
              className="p-0.5 text-slate-400 hover:text-slate-600 rounded"
              title={l('ClearSelection', 'Seçimi Temizle')}
              aria-label={l('ClearSelection', 'Seçimi Temizle')}
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={16} className="text-slate-400" />
        </span>
      </div>

      {isOpen && dropdownPosition && createPortal(
        <div
          ref={dropdownMenuRef}
          style={{
            position: 'fixed',
            top: dropdownPosition.top,
            left: dropdownPosition.left,
            width: dropdownPosition.width,
          }}
          className="z-[100] bg-white border border-slate-200 rounded-xl shadow-xl p-2 max-h-60 overflow-y-auto"
        >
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
          ) : query.trim().length < minQueryLength ? (
            <div className="p-3 text-center text-xs text-slate-400">
              {minQueryMessage || l('EnterMoreCharacters', `Aramak için en az ${minQueryLength} karakter girin.`)}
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
        </div>,
        document.body
      )}
    </div>
  );
};

export default Select;
