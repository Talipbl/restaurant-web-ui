import React from 'react';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  iconColor?: string;
  iconBgClass?: string;
  color?: string;
  subtext?: string;
  subtitle?: string;
  description?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon: Icon,
  iconColor = 'text-emerald-600',
  iconBgClass = 'bg-emerald-50',
  color,
  subtext,
  subtitle,
  description,
  trend,
}) => {
  const displaySubtext = subtext ?? subtitle ?? description;
  return (
    <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between transition-all hover:shadow-md hover:border-slate-300">
      <div className="space-y-1">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </p>
        <p className="text-2xl font-bold text-slate-900 tracking-tight">
          {value}
        </p>
        {(displaySubtext || trend) && (
          <div className="flex items-center gap-1.5 text-xs mt-1">
            {trend && (
              <span
                className={`font-semibold ${
                  trend.isPositive ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {trend.isPositive ? '↑' : '↓'} {trend.value}
              </span>
            )}
            {displaySubtext && <span className="text-slate-500">{displaySubtext}</span>}
          </div>
        )}
      </div>

      <div
        className={`w-12 h-12 rounded-xl ${iconBgClass} ${iconColor} flex items-center justify-center shrink-0 shadow-2xs`}
        style={color ? { color } : undefined}
      >
        <Icon size={24} />
      </div>
    </div>
  );
};

export interface StatsGridProps {
  children: React.ReactNode;
  columns?: 2 | 3 | 4 | 5 | 6;
}

export const StatsGrid: React.FC<StatsGridProps> = ({ children, columns = 3 }) => {
  const gridColsClass = {
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-2 lg:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
    5: 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5',
    6: 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6',
  }[columns];

  return <div className={`grid grid-cols-1 ${gridColsClass} gap-4 mb-6`}>{children}</div>;
};

export default StatCard;
