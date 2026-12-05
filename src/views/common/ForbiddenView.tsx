import React from 'react';
import { Link } from '@tanstack/react-router';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

interface ForbiddenViewProps {
  requiredPermission?: string;
  title?: string;
  description?: string;
}

export const ForbiddenView: React.FC<ForbiddenViewProps> = ({
  requiredPermission,
  title,
  description,
}) => {
  const { l } = useLocalization();

  const displayTitle = title || l('ForbiddenTitle', '403 - Yetkisiz Erişim');
  const displayDescription =
    description ||
    l(
      'ForbiddenDesc',
      'Bu sayfayı görüntülemek veya bu işlemi gerçekleştirmek için gerekli güvenlik iznine sahip değilsiniz. Lütfen sistem yöneticinizle iletişime geçiniz.'
    );

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 text-center">
      <div className="relative mb-6">
        <div className="w-20 h-20 rounded-2xl bg-rose-500/10 border-2 border-rose-500/30 flex items-center justify-center text-rose-600 shadow-md mx-auto animate-pulse">
          <ShieldAlert size={40} />
        </div>
        <div className="absolute -top-2 -right-2 bg-rose-600 text-white rounded-full p-1.5 shadow-md">
          <Lock size={14} />
        </div>
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
        {displayTitle}
      </h1>

      <p className="text-slate-500 max-w-md text-sm sm:text-base mb-6 leading-relaxed">
        {displayDescription}
      </p>

      {requiredPermission && (
        <div className="mb-8 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-mono text-slate-700">
          <span className="text-slate-400 font-sans font-medium">{l('RequiredPermission', 'Gerekli İzin:')}</span>
          <span className="font-semibold text-rose-600">{requiredPermission}</span>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-all duration-150 shadow-sm"
        >
          <ArrowLeft size={16} />
          <span>{l('BackToDashboard', 'Genel Bakışa Dön')}</span>
        </Link>
      </div>
    </div>
  );
};

export default ForbiddenView;
