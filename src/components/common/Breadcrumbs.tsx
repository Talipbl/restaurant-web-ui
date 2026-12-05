import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { getBreadcrumbItems } from '../../config/navigation';
import { useLocalization } from '../../context/AbpContext';

export interface BreadcrumbsProps {
  className?: string;
  showHomeIcon?: boolean;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ className = '', showHomeIcon = false }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { l } = useLocalization();

  const items = getBreadcrumbItems(pathname, l);

  if (items.length <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-2 text-xs md:text-sm text-slate-500 overflow-x-auto whitespace-nowrap py-0.5 ${className}`}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <React.Fragment key={`${item.path || 'path'}-${index}`}>
            {index > 0 && (
              <ChevronRight size={14} className="text-slate-400 shrink-0 select-none" />
            )}
            {isLast ? (
              <span className="font-semibold text-slate-900 shrink-0 truncate max-w-[240px]">
                {item.label}
              </span>
            ) : (
              <Link
                to={item.path || '/'}
                className="hover:text-slate-900 text-slate-500 transition-colors duration-150 flex items-center gap-1.5 shrink-0 font-normal"
              >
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
