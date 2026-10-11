import React, { useEffect, useRef, useCallback } from 'react';
import { X } from 'lucide-react';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  showCloseButton?: boolean;
  showHandle?: boolean;
  className?: string;
  footer?: React.ReactNode;
  /**
   * true: gövde kaydırılmaz ve dolgusuz olur; içerik kalan yüksekliği kendi doldurur. Kendi kaydırma
   * alanı ve sabit alt düğmeleri olan içerik (ör. POS adisyonu) için kullanılır.
   */
  fillContent?: boolean;
  'aria-label'?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  children,
  showCloseButton = true,
  showHandle = true,
  className = '',
  footer,
  'aria-label': ariaLabel,
  fillContent = false,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElement = useRef<HTMLElement | null>(null);

  // Esc tuşu ile kapatma ve odak yönetimi
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElement.current = document.activeElement as HTMLElement;
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';

      // Odaklama panel içine alınır
      setTimeout(() => {
        if (panelRef.current) {
          panelRef.current.focus();
        }
      }, 50);
    } else {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      if (previouslyFocusedElement.current) {
        previouslyFocusedElement.current.focus();
      }
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      className="bottom-sheet-overlay"
      onClick={onClose}
      data-testid="bottom-sheet-overlay"
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : ariaLabel || 'Bottom Sheet'}
        tabIndex={-1}
        className={`bottom-sheet-panel ${className}`}
        onClick={(e) => e.stopPropagation()}
        data-testid="bottom-sheet-panel"
      >
        {/* Üst Tutma Çubuğu (Drag / Pull Handle) */}
        {showHandle && (
          <div className="pt-3 pb-1 flex justify-center shrink-0">
            <div
              className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600"
              data-testid="bottom-sheet-handle"
            />
          </div>
        )}

        {/* Başlık ve Kapat Butonu */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {title}
            </div>
            {showCloseButton && (
              <button
                type="button"
                className="w-12 h-12 -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                onClick={onClose}
                aria-label="Kapat"
                data-testid="bottom-sheet-close"
              >
                <X size={22} />
              </button>
            )}
          </div>
        )}

        {/* Kaydırılabilir İçerik Alanı */}
        <div
          className={
            fillContent
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
              : 'p-5 overflow-y-auto overscroll-contain flex-1'
          }
        >
          {children}
        </div>

        {/* İsteğe Bağlı Alt Eylem Çubuğu (Footer) */}
        {footer && (
          <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default BottomSheet;
