import React from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  iconColor?: string;
  badgeBgClass?: string;
  badgeBorderClass?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  subtitle,
  icon: Icon,
  iconColor = 'text-emerald-600',
  badgeBgClass = 'bg-emerald-500/10',
  badgeBorderClass = 'border-emerald-500/20',
  actions,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div className="flex items-start sm:items-center gap-3.5">
        <div
          className={`p-2.5 rounded-xl border ${badgeBgClass} ${badgeBorderClass} ${iconColor} shrink-0 shadow-xs`}
        >
          <Icon size={26} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>{title}</span>
          </h1>
          {(description || subtitle) && (
            <p className="text-sm text-slate-500 mt-0.5 font-normal">
              {description || subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
};

export default PageHeader;
