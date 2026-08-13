import React from 'react';
import { Link } from '@tanstack/react-router';
import { Sparkles, ArrowLeft, Construction, Clock } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';

interface ComingSoonViewProps {
  title?: string;
  description?: string;
  moduleName?: string;
}

export const ComingSoonView: React.FC<ComingSoonViewProps> = ({
  title,
  description,
  moduleName,
}) => {
  const { l } = useLocalization();

  const displayTitle = title || l('ComingSoonTitle', 'Bu Sayfa Yapım Aşamasında');
  const displayDescription =
    description ||
    l(
      'ComingSoonDesc',
      'Bu modül ve raporlama araçları şu anda geliştirilmektedir. Çok yakında hizmetinizde olacaktır.'
    );

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 text-center">
      <div className="relative mb-6">
        <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shadow-sm mx-auto">
          <Construction size={40} className="animate-pulse" />
        </div>
        <div className="absolute -top-2 -right-2 bg-amber-500 text-white rounded-full p-1.5 shadow-md">
          <Sparkles size={14} />
        </div>
      </div>

      {moduleName && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase tracking-wider mb-3 border border-slate-200">
          <Clock size={12} className="text-amber-500" />
          {moduleName}
        </span>
      )}

      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
        {displayTitle}
      </h1>

      <p className="text-slate-500 max-w-md text-sm sm:text-base mb-8 leading-relaxed">
        {displayDescription}
      </p>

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

export default ComingSoonView;
