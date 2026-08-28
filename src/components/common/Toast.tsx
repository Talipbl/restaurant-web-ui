import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  action?: {
    label: string;
    onClick: () => void;
  };
  onClose: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = 'success',
  action,
  onClose,
  duration = 4000,
}) => {
  const { l } = useLocalization();
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const isSuccess = type === 'success';
  const isError = type === 'error';

  const bgColor = isSuccess
    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/80 dark:border-emerald-800 dark:text-emerald-100'
    : isError
    ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/80 dark:border-rose-800 dark:text-rose-100'
    : 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/80 dark:border-blue-800 dark:text-blue-100';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live="polite"
      className={`fixed top-5 right-5 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${bgColor}`}
      style={{ minWidth: '280px', maxWidth: '440px' }}
    >
      {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
      {isError && <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />}
      {!isSuccess && !isError && <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />}

      <span className="text-sm font-medium flex-1 leading-snug">{message}</span>

      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onClose();
          }}
          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white/90 dark:bg-slate-800 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs hover:bg-white transition-all cursor-pointer shrink-0"
        >
          {action.label}
        </button>
      )}

      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
        aria-label={l('Close', 'Kapat')}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export default Toast;
