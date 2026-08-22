import { useLocalization } from '../../context/AbpContext';
import React from 'react';
import { Search, X, SlidersHorizontal, ChevronDown } from 'lucide-react';

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterDropdownItem {
  key: string;
  label: string;
  placeholder?: string;
  options: FilterSelectOption[];
  value: string;
  onChange: (value: string) => void;
}

export interface FilterBarProps {
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  searchPlaceholder?: string;
  dropdownFilters?: FilterDropdownItem[];
  // Backwards compatibility alias for dropdownFilters
  filters?: FilterDropdownItem[];
  onResetFilters?: () => void;
  showAdvancedFilterButton?: boolean;
  onOpenAdvancedFilters?: () => void;
  advancedFilterActiveCount?: number;
  advancedFilterButtonLabel?: string;
  extraActions?: React.ReactNode;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Reçete adı veya kodu ile ara...',
  dropdownFilters,
  filters,
  onResetFilters,
  showAdvancedFilterButton = false,
  onOpenAdvancedFilters,
  advancedFilterActiveCount = 0,
  advancedFilterButtonLabel = 'Gelişmiş Filtre',
  extraActions,
  className = '',
}) => {
  const { l } = useLocalization();
  const activeDropdowns = dropdownFilters || filters || [];
  const totalActiveFilters =
    activeDropdowns.filter((f) => Boolean(f.value && f.value !== 'all')).length +
    advancedFilterActiveCount;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs ${className}`}
    >
      <div className="flex-1 flex flex-wrap items-center gap-2.5 min-w-[260px]">
        {/* Arama Kutusu */}
        {onSearchChange && (
          <div className="relative flex-1 min-w-[220px] max-w-[420px]">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-10 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-normal"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                title={l('ClearSearch', 'Aramayı Temizle')}
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        {/* Dropdown Filtreler */}
        {activeDropdowns.map((filter) => {
          const isSelected = Boolean(filter.value && filter.value !== 'all');
          return (
            <div key={filter.key} className="relative inline-flex items-center min-w-[130px]">
              <select
                value={filter.value}
                onChange={(e) => filter.onChange(e.target.value)}
                className={`w-full appearance-none pl-3 pr-8 py-2 text-xs md:text-sm font-medium rounded-xl border transition-all cursor-pointer focus:outline-none focus:border-blue-500 ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50/40 text-blue-700 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <option value="">{filter.placeholder || filter.label}</option>
                {(filter.options || []).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
            </div>
          );
        })}

        {/* Gelişmiş Filtre Butonu */}
        {showAdvancedFilterButton && (
          <button
            type="button"
            onClick={onOpenAdvancedFilters}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl border transition-all cursor-pointer ${
              advancedFilterActiveCount > 0
                ? 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100/70'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
            }`}
          >
            <SlidersHorizontal size={15} className={advancedFilterActiveCount > 0 ? 'text-blue-600' : 'text-slate-500'} />
            <span>{advancedFilterButtonLabel}</span>
            {advancedFilterActiveCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center">
                {advancedFilterActiveCount}
              </span>
            )}
          </button>
        )}

        {/* Filtreleri Temizle */}
        {totalActiveFilters > 0 && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors shrink-0 cursor-pointer"
          >
            <X size={14} />
            <span>Filtreleri Temizle ({totalActiveFilters})</span>
          </button>
        )}
      </div>

      {extraActions && (
        <div className="flex items-center gap-2 shrink-0">{extraActions}</div>
      )}
    </div>
  );
};

export default FilterBar;
