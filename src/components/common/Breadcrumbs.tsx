import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { ChevronRight, Home } from 'lucide-react';
import { getBreadcrumbItems } from '../../config/navigation';
import { useLocalization } from '../../context/AbpContext';

export interface BreadcrumbsProps {
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ className = '' }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { l } = useLocalization();

  const items = getBreadcrumbItems(pathname, l);

  if (items.length <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto whitespace-nowrap py-1 ${className}`}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const isFirst = index === 0;

        return (
          <React.Fragment key={`${item.path || 'path'}-${index}`}>
            {index > 0 && (
              <ChevronRight size={13} className="text-slate-400 shrink-0" />
            )}
            {isLast ? (
              <span className="font-semibold text-slate-800 shrink-0 truncate max-w-[200px]">
                {item.label}
              </span>
            ) : (
              <Link
                to={item.path || '/'}
                className="hover:text-emerald-600 transition-colors duration-150 flex items-center gap-1 shrink-0 font-medium"
              >
                {isFirst && <Home size={13} className="shrink-0" />}
                <span>{item.label}</span>
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;
