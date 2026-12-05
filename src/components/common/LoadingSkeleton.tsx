import React from 'react';
import { Loader2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface LoadingSkeletonProps {
  className?: string;
  variant?: 'rect' | 'circle' | 'text';
  width?: string | number;
  height?: string | number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  className = '',
  variant = 'rect',
  width,
  height,
}) => {
  const roundedClass =
    variant === 'circle' ? 'rounded-full' : variant === 'text' ? 'rounded-md' : 'rounded-xl';

  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-slate-200 dark:bg-slate-700/70 ${roundedClass} ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
    />
  );
};

export interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  rows = 5,
  columns = 4,
  className = '',
}) => {
  const { l } = useLocalization();
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`w-full overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/90 ${className}`}
    >
      {/* Loading Status Indicator */}
      <div className="flex items-center justify-center gap-2 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
        <Loader2 size={16} className="animate-spin text-emerald-500" />
        <span>{l('LoadingData', 'Veriler yükleniyor...')}</span>
      </div>

      {/* Table Header Skeleton */}
      <div className="flex items-center gap-4 px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
        {Array.from({ length: columns }).map((_, i) => (
          <LoadingSkeleton key={`th-${i}`} variant="text" height={14} className="flex-1" />
        ))}
      </div>

      {/* Table Rows Skeleton */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={`tr-${r}`} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: columns }).map((_, c) => (
              <LoadingSkeleton
                key={`td-${r}-${c}`}
                variant="text"
                height={16}
                className="flex-1"
                width={c === 0 ? '70%' : '100%'}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export interface CardSkeletonProps {
  count?: number;
  className?: string;
}

export const CardSkeleton: React.FC<CardSkeletonProps> = ({ count = 3, className = '' }) => {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={`card-${i}`}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-2xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <LoadingSkeleton variant="circle" width={36} height={36} />
            <LoadingSkeleton variant="text" width={60} height={18} />
          </div>
          <LoadingSkeleton variant="text" height={22} width="80%" />
          <LoadingSkeleton variant="text" height={14} width="50%" />
        </div>
      ))}
    </div>
  );
};

export default LoadingSkeleton;
