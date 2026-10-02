import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { tenantProfileService, type TenantProfileDto } from '../../api/services';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { isBoxEnvironment } from '../../config/env';

/**
 * Ana sayfada işletme profili eksik olan kiracılar için ilerleme ve tamamlama kartı.
 * Profil %100 olduğunda otomatik olarak gizlenir.
 */
export const ProfileCompletionCard: React.FC = () => {
  const { l } = useLocalization();
  const { hasPermission } = usePermission();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<TenantProfileDto | null>(null);

  const canView = hasPermission('Shared.TenantProfiles');

  useEffect(() => {
    // İşletme profili bulut otoritesindedir ve kutuda yayınlanmaz; kutuda bu kartın karşılığı
    // da yoktur. Kontrol olmadan her açılışta boşuna bir 404 isteği gidiyordu.
    if (!canView || isBoxEnvironment()) return;

    let cancelled = false;
    tenantProfileService
      .get()
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch(() => {
        // Yardımcı kart hataları ana sayfa akışını etkilememesi için yutulur.
      });

    return () => {
      cancelled = true;
    };
  }, [canView]);

  if (!profile || profile.completionPercentage >= 100) {
    return null;
  }

  const sections: Array<{ done: boolean; label: string; anchor: string }> = [
    { done: profile.isContactComplete, label: l('Onboarding:Contact:Title', 'Yetkili kişi'), anchor: 'section-contact' },
    { done: profile.isCompanyComplete, label: l('CompanyDetails', 'Firma bilgileri'), anchor: 'section-company' },
    { done: profile.isBusinessComplete, label: l('Onboarding:Business:Title', 'İşletmeniz'), anchor: 'section-business' },
    { done: profile.isBillingComplete, label: l('BillingDetails', 'Fatura bilgileri'), anchor: 'section-billing' },
  ];

  const firstMissing = sections.find((section) => !section.done);

  const goToProfile = (anchor?: string) => {
    void navigate({ to: '/settings/business-profile', hash: anchor });
  };

  return (
    <section className="card p-5 space-y-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
          <Building2 size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {l('CompleteYourBusinessProfile', 'İşletme profilinizi tamamlayın')}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {l(
              'CompleteYourBusinessProfileDescription',
              'Eksik bilgiler fatura ve iletişim süreçlerinde sorun çıkarabilir.',
            )}
          </p>
        </div>
        <span className="shrink-0 text-sm font-bold text-amber-600 dark:text-amber-400">
          %{profile.completionPercentage}
        </span>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        role="progressbar"
        aria-valuenow={profile.completionPercentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-500"
          style={{ width: `${profile.completionPercentage}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {sections
          .filter((section) => !section.done)
          .map((section) => (
            <button
              key={section.anchor}
              type="button"
              onClick={() => goToProfile(section.anchor)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-amber-400 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:text-amber-400"
            >
              {section.label}
            </button>
          ))}
      </div>

      <button
        type="button"
        onClick={() => goToProfile(firstMissing?.anchor)}
        className="btn btn-primary w-full sm:w-auto"
      >
        {l('CompleteProfile', 'Profili tamamla')}
        <ArrowRight size={15} />
      </button>
    </section>
  );
};

export default ProfileCompletionCard;
