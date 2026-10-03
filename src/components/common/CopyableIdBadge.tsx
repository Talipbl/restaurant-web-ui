import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface CopyableIdBadgeProps {
  id: string | null | undefined;
  prefix?: string;
  truncateLength?: number;
  showFull?: boolean;
  className?: string;
  badgeStyle?: boolean;
}

export const CopyableIdBadge: React.FC<CopyableIdBadgeProps> = ({
  id,
  prefix,
  truncateLength = 8,
  showFull = false,
  className = '',
  badgeStyle = false,
}) => {
  const { l } = useLocalization();
  const [copied, setCopied] = useState(false);

  if (!id) return null;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator?.clipboard?.writeText) {
      void navigator.clipboard.writeText(id);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const displayText = showFull
    ? id
    : id.length > truncateLength
    ? `${id.substring(0, truncateLength)}...`
    : id;

  if (badgeStyle) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        title={copied ? l('Copied', 'Kopyalandı!') : `${l('CopyId', 'Kimliği Kopyala')}: ${id}`}
        aria-label={`${l('CopyId', 'Kimliği Kopyala')}: ${id}`}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono transition-colors border cursor-pointer select-none ${
          copied
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
            : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
        } ${className}`}
      >
        {prefix && <span className="font-semibold text-slate-500 dark:text-slate-400">{prefix}</span>}
        <span className="truncate max-w-[200px]">{displayText}</span>
        {copied ? (
          <Check size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
        ) : (
          <Copy size={11} className="opacity-60 hover:opacity-100 shrink-0" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? l('Copied', 'Kopyalandı!') : `${l('CopyId', 'Kimliği Kopyala')}: ${id}`}
      aria-label={`${l('CopyId', 'Kimliği Kopyala')}: ${id}`}
      className={`inline-flex items-center gap-1 text-[11px] font-mono transition-colors text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer select-none ${className}`}
    >
      {prefix && <span className="text-slate-400">{prefix}</span>}
      <span className={copied ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:underline'}>
        {copied ? l('Copied', 'Kopyalandı!') : displayText}
      </span>
      {copied ? (
        <Check size={10} className="text-emerald-500 shrink-0" />
      ) : (
        <Copy size={10} className="opacity-60 hover:opacity-100 shrink-0" />
      )}
    </button>
  );
};

export default CopyableIdBadge;
