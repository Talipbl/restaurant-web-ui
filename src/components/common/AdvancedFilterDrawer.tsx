import React from 'react';
import { SlidersHorizontal, Check, RotateCcw, X, Search } from 'lucide-react';
import Drawer from './Drawer';

export interface FilterCategoryOption {
  id: string;
  name: string;
}

export interface AdvancedFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  // Search text filter
  searchTerm?: string;
  onSearchTermChange?: (val: string) => void;
  searchPlaceholder?: string;
  // Category checkbox filters
  categories?: FilterCategoryOption[];
  selectedCategoryIds?: string[];
  onToggleCategory?: (categoryId: string) => void;
  onSelectAllCategories?: () => void;
  onClearCategories?: () => void;
  // Status filter
  statusOptions?: { label: string; value: string }[];
  selectedStatus?: string;
  onStatusChange?: (status: string) => void;
  // Branch filter
  branchOptions?: { label: string; value: string }[];
  selectedBranch?: string;
  onBranchChange?: (branch: string) => void;
  // Custom children if extra sections needed
  children?: React.ReactNode;
  // Actions
  onApply: () => void;
  onReset: () => void;
}

export const AdvancedFilterDrawer: React.FC<AdvancedFilterDrawerProps> = ({
  isOpen,
  onClose,
  title = 'Gelişmiş Filtreler',
  searchTerm = '',
  onSearchTermChange,
  searchPlaceholder = 'Malzeme veya başlık...',
  categories = [],
  selectedCategoryIds = [],
  onToggleCategory,
  statusOptions = [
    { label: 'Tüm Durumlar', value: 'all' },
    { label: 'Aktif', value: 'active' },
    { label: 'Taslak', value: 'draft' },
    { label: 'Pasif', value: 'passive' },
  ],
  selectedStatus = 'all',
  onStatusChange,
  branchOptions,
  selectedBranch,
  onBranchChange,
  children,
  onApply,
  onReset,
}) => {
  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={SlidersHorizontal}
      widthClass="max-w-sm sm:max-w-md"
      footer={
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onApply();
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer shadow-xs"
          >
            <Check size={16} />
            <span>Uygula</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw size={15} />
            <span>Filtreleri Temizle</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* İsim İle Ara Section */}
        {onSearchTermChange && (
          <div>
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              İSİM İLE ARA
            </label>
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-10 pr-8 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-500 transition-all font-normal"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => onSearchTermChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Kategoriler Section */}
        {categories.length > 0 && onToggleCategory && (
          <div className="border-t border-slate-100 pt-5">
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              KATEGORİLER
            </label>
            <div className="space-y-2.5">
              {categories.map((cat) => {
                const isChecked = selectedCategoryIds.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className="flex items-center gap-3 cursor-pointer select-none group"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleCategory(cat.id)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/20 cursor-pointer accent-blue-600"
                    />
                    <span
                      className={`text-sm ${
                        isChecked
                          ? 'font-semibold text-slate-900'
                          : 'font-normal text-slate-700 group-hover:text-slate-900'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Reçete Durumu Section */}
        {onStatusChange && (
          <div className="border-t border-slate-100 pt-5">
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              REÇETE DURUMU
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => onStatusChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Şube Kapsamı Section */}
        {branchOptions && branchOptions.length > 0 && onBranchChange && (
          <div className="border-t border-slate-100 pt-5">
            <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              ŞUBE KAPSAMI
            </label>
            <select
              value={selectedBranch || 'all'}
              onChange={(e) => onBranchChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {branchOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Custom Extra Children */}
        {children}
      </div>
    </Drawer>
  );
};

export default AdvancedFilterDrawer;
