import React from 'react';
import { Store, AlertTriangle, ArrowRight } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import OrganizationUnitSelector from './OrganizationUnitSelector';

interface BranchRequiredNoticeProps {
  moduleName?: string;
  description?: string;
  title?: string;
  message?: string;
}

export const BranchRequiredNotice: React.FC<BranchRequiredNoticeProps> = ({
  moduleName,
  description,
  title,
  message,
}) => {
  const { l } = useLocalization();

  const titleText =
    title ||
    l(
      'BranchRequiredTitle',
      'Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir'
    );
  const descText =
    description ||
    message ||
    l(
      'BranchRequiredDesc',
      'Bu ekran şube-bağlamlı veriler ve stok/sipariş operasyonları içerir. Lütfen yukarıdaki şube menüsünden işlem yapacağınız şubeyi seçiniz.'
    );

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
      <div className="relative mb-6">
        <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center text-amber-600 shadow-md mx-auto animate-pulse">
          <Store size={40} />
        </div>
        <div className="absolute -top-2 -right-2 bg-amber-500 text-white rounded-full p-1.5 shadow-md">
          <AlertTriangle size={14} />
        </div>
      </div>

      {moduleName && (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider mb-3 border border-amber-300">
          {moduleName}
        </span>
      )}

      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
        {titleText}
      </h2>

      <p className="text-slate-600 max-w-md text-sm sm:text-base mb-8 leading-relaxed">
        {descText}
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="p-1 rounded-xl bg-amber-50 border border-amber-200 shadow-sm">
          <OrganizationUnitSelector variant="navbar" />
        </div>
      </div>
    </div>
  );
};

export default BranchRequiredNotice;
