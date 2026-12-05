import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  className = '',
}) => {
  const { l } = useLocalization();

  const displayTitle = title || l('ErrorTitle', 'Veriler Yüklenemedi', 'Shared');
  const displayMessage =
    message ||
    l('ErrorMessage', 'Sunucu ile iletişim kurulurken bir sorun oluştu. Lütfen bağlantınızı kontrol edip tekrar deneyin.', 'Shared');

  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-rose-200 bg-rose-50/40 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-rose-100/80 border border-rose-200 shadow-2xs flex items-center justify-center text-rose-600 mb-4">
        <AlertCircle size={28} />
      </div>
      <h3 className="text-base font-bold text-rose-950 tracking-tight mb-1">
        {displayTitle}
      </h3>
      <p className="text-xs sm:text-sm text-rose-800/80 max-w-md mb-5 leading-relaxed">
        {displayMessage}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors"
        >
          <RotateCcw size={14} />
          <span>{l('Retry', 'Yeniden Dene', 'Shared')}</span>
        </button>
      )}
    </div>
  );
};

export default ErrorState;
