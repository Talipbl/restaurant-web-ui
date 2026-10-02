import React from 'react';
import { WifiOff, ArrowRight, Monitor, UtensilsCrossed } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/button';

interface OfflineDisabledNoticeProps {
  routeName?: string;
}

export const OfflineDisabledNotice: React.FC<OfflineDisabledNoticeProps> = ({ routeName }) => {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95">
      <div className="flex size-20 items-center justify-center rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-500 shadow-xl shadow-amber-500/10 mb-6">
        <WifiOff className="size-10" />
      </div>

      <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl mb-3">
        {t('OfflineScreenDisabledTitle', 'Bu Ekran Çevrimdışı Kullanılamaz')}
      </h2>

      {routeName && (
        <span className="inline-block rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mb-4">
          {routeName}
        </span>
      )}

      <p className="max-w-md text-sm text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
        {t(
          'OfflineScreenDisabledDesc',
          'Şu anda şube sunucusu çevrimdışı satış modunda çalışmaktadır. Raporlama ve yönetim ekranları internet bağlantısı gerektirir. Satış işlemlerinizi POS ve Masa ekranlarından kesintisiz sürdürebilirsiniz.'
        )}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/pos">
          <Button className="flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-sky-600/20">
            <Monitor className="size-4" />
            <span>{t('GoToPosScreen', 'POS Satış Ekranına Dön')}</span>
            <ArrowRight className="size-4" />
          </Button>
        </Link>
        <Link to="/kds">
          <Button variant="outline" className="flex items-center gap-2 border-slate-300 dark:border-slate-700 font-semibold px-4 py-2.5 rounded-xl">
            <UtensilsCrossed className="size-4" />
            <span>{t('KitchenDisplay', 'Mutfak Ekranı')}</span>
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default OfflineDisabledNotice;
