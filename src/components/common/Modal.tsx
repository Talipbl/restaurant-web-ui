import React, { useEffect } from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';

/* ── 1. Modal Root Sarmalayıcı ─────────────────────────────────────────────── */
export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string; // default: max-w-[640px]
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-[680px]',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full ${maxWidthClass} max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

/* ── 2. Modal Header Bileşeni (ProductFormModal Referanslı) ───────────────── */
export interface ModalHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string; size?: number }>;
  iconColor?: string;
  badgeBgClass?: string;
  badgeBorderClass?: string;
  onClose: () => void;
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({
  title,
  subtitle,
  icon: Icon,
  iconColor = 'text-emerald-600',
  badgeBgClass = 'bg-emerald-500/10',
  badgeBorderClass = 'border-emerald-500/20',
  onClose,
}) => {
  return (
    <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-200 bg-slate-50/80">
      <div className="flex items-center gap-3.5 min-w-0">
        {Icon && (
          <div
            className={`p-2.5 rounded-xl border ${badgeBgClass} ${badgeBorderClass} ${iconColor} shrink-0 shadow-2xs`}
          >
            <Icon size={22} />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5 truncate font-normal">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors shrink-0 cursor-pointer"
        aria-label="Kapat"
      >
        <X size={18} />
      </button>
    </div>
  );
};

/* ── 3. Modal Tab Navigasyon Barı ────────────────────────────────────────── */
export interface ModalTabItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string; size?: number }>;
  hasError?: boolean;
  count?: number;
}

export interface ModalTabsProps {
  tabs: ModalTabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

export const ModalTabs: React.FC<ModalTabsProps> = ({
  tabs,
  activeTab,
  onTabChange,
}) => {
  return (
    <div className="flex gap-1 px-6 pt-2 bg-slate-50/80 border-b border-slate-200 overflow-x-auto">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              isActive
                ? 'border-emerald-500 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {Icon && <Icon size={16} />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-700">
                {tab.count}
              </span>
            )}
            {tab.hasError && <AlertCircle size={15} className="text-rose-500" />}
          </button>
        );
      })}
    </div>
  );
};

/* ── 4. Modal Body Bileşeni ────────────────────────────────────────────────── */
export interface ModalBodyProps {
  children: React.ReactNode;
  className?: string;
  error?: string | null;
}

export const ModalBody: React.FC<ModalBodyProps> = ({
  children,
  className = '',
  error,
}) => {
  return (
    <div className="flex-1 overflow-y-auto flex flex-col bg-white">
      {error && (
        <div className="px-6 py-3 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2.5 shrink-0">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className={`p-6 space-y-5 flex-1 ${className}`}>{children}</div>
    </div>
  );
};

/* ── 5. Modal Alt Bölüm Kartı (Sub-Card / Section) ────────────────────────── */
export interface ModalSectionProps {
  title?: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string; size?: number }>;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export const ModalSection: React.FC<ModalSectionProps> = ({
  title,
  subtitle,
  icon: Icon,
  children,
  action,
}) => {
  return (
    <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
      {title && (
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              {Icon && <Icon size={18} className="text-emerald-600" />}
              <span>{title}</span>
            </h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
};

/* ── 6. Modal Footer Bileşeni (ProductFormModal Referanslı) ───────────────── */
export interface ModalFooterProps {
  onCancel: () => void;
  onSubmit?: (e: React.FormEvent) => void;
  cancelText?: string;
  submitText?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  submitIcon?: React.ComponentType<{ className?: string; size?: number }>;
  noteText?: string;
  extraActions?: React.ReactNode;
}

export const ModalFooter: React.FC<ModalFooterProps> = ({
  onCancel,
  onSubmit,
  cancelText = 'İptal',
  submitText = 'Kaydet',
  submitting = false,
  submitDisabled = false,
  submitIcon: SubmitIcon,
  noteText = 'Zorunlu alanları (*) doldurmayı unutmayın.',
  extraActions,
}) => {
  return (
    <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
      <div className="text-xs text-slate-500 font-normal self-start sm:self-auto">
        {noteText}
      </div>

      <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
        {extraActions}

        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-200/70 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {cancelText}
        </button>

        {onSubmit && (
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting || submitDisabled}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Kaydediliyor...</span>
              </>
            ) : (
              <>
                {SubmitIcon && <SubmitIcon size={18} />}
                <span>{submitText}</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};

export default Modal;
