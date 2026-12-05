import React from 'react';
import { PackageOpen, type LucideIcon } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = PackageOpen,
  title,
  description,
  action,
  className = '',
}) => {
  const { l } = useLocalization();

  const displayTitle = title || l('NoDataFound', 'Kayıt Bulunamadı', 'Shared');
  const displayDescription =
    description || l('NoDataDesc', 'Arama kriterlerinize uygun kayıt bulunamadı veya henüz eklenmedi.', 'Shared');

  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-slate-400 mb-4">
        <Icon size={28} />
      </div>
      <h3 className="text-base font-bold text-slate-800 tracking-tight mb-1">
        {displayTitle}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 max-w-sm mb-5 leading-relaxed">
        {displayDescription}
      </p>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
};

export default EmptyState;
