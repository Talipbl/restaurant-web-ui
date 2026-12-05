import React, { useEffect, useId } from 'react';
import { X, type LucideIcon } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  placement?: 'right' | 'left';
  widthClass?: string;
  width?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  placement = 'right',
  widthClass,
  width,
  children,
  footer,
}) => {
  const { l } = useLocalization();
  const titleId = useId();
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const placementClass =
    placement === 'left'
      ? 'left-0 animate-in slide-in-from-left duration-200'
      : 'right-0 animate-in slide-in-from-right duration-200';

  const effectiveWidthClass =
    widthClass ||
    (width && (width.startsWith('max-w-') || width.startsWith('w-')) ? width : 'max-w-md');

  const inlineStyle =
    width && !width.startsWith('max-w-') && !width.startsWith('w-')
      ? { width, maxWidth: '100vw' }
      : undefined;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 flex max-w-full pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
          className={`pointer-events-auto w-screen ${effectiveWidthClass} sm:w-full bg-white shadow-2xl flex flex-col fixed top-0 bottom-0 ${placementClass}`}
          style={inlineStyle}
        >
          {/* Drawer Header */}
          <div className="px-6 py-4.5 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 bg-slate-50/50">
            <div className="flex items-center gap-3 min-w-0">
              {Icon && (
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                  <Icon size={20} />
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h2 id={titleId} className="text-base font-bold text-slate-900 truncate">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-300 truncate mt-0.5 font-normal">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              title={l('Close', 'Kapat')}
              aria-label={l('Close', 'Kapat')}
            >
              <X size={18} />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6">{children}</div>

          {/* Drawer Footer */}
          {footer && (
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Drawer;
