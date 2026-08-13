import React from 'react';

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
      className={`animate-pulse bg-slate-200/80 ${roundedClass} ${className}`}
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
  return (
    <div className={`w-full overflow-hidden border border-slate-200 rounded-xl bg-white ${className}`}>
      {/* Table Header Skeleton */}
      <div className="flex items-center gap-4 px-4 py-3 bg-slate-50 border-b border-slate-200">
        {Array.from({ length: columns }).map((_, i) => (
          <LoadingSkeleton key={`th-${i}`} variant="text" height={14} className="flex-1" />
        ))}
      </div>
      {/* Table Rows Skeleton */}
      <div className="divide-y divide-slate-100">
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
          className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3"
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
