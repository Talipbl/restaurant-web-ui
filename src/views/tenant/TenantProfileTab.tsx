import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clipboard,
  Loader2,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import {
  BusinessType,
  LegalEntityType,
  tenantInviteService,
  tenantProfileService,
  type TenantInviteLinkDto,
  type TenantProfileDto,
} from '../../api/services';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { parseApiError } from '../../utils/apiErrorHandler';

export interface TenantProfileTabProps {
  tenantId: string;
  /** Onboarding tamamlanmışsa davet eylemleri kapalı olmalı. */
  isOnboardingCompleted?: boolean;
}

type ToastState = { message: string; type: 'success' | 'error' } | null;

const BUSINESS_TYPE_LABELS: Record<BusinessType, [string, string]> = {
  [BusinessType.Restaurant]: ['BusinessType:Restaurant', 'Restoran'],
  [BusinessType.Cafe]: ['BusinessType:Cafe', 'Kafe'],
  [BusinessType.Patisserie]: ['BusinessType:Patisserie', 'Pastane'],
  [BusinessType.Bar]: ['BusinessType:Bar', 'Bar'],
  [BusinessType.CloudKitchen]: ['BusinessType:CloudKitchen', 'Bulut mutfak'],
};

const LEGAL_ENTITY_LABELS: Record<LegalEntityType, [string, string]> = {
  [LegalEntityType.SoleProprietorship]: ['LegalEntityType:SoleProprietorship', 'Şahıs şirketi'],
  [LegalEntityType.LimitedCompany]: ['LegalEntityType:LimitedCompany', 'Limited şirket'],
  [LegalEntityType.JointStockCompany]: ['LegalEntityType:JointStockCompany', 'Anonim şirket'],
  [LegalEntityType.Other]: ['LegalEntityType:Other', 'Diğer'],
};

const ReadOnlyField: React.FC<{ label: string; value?: string | null; empty: string }> = ({
  label,
  value,
  empty,
}) => (
  <div className="space-y-1">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
    <p className={value ? 'select-all text-sm font-medium text-slate-800 dark:text-slate-100' : 'text-sm text-slate-400 dark:text-slate-500'}>
      {value || empty}
    </p>
  </div>
);

/** Host yönetici kiracı profili ve ilk giriş daveti sekmesi. */
export const TenantProfileTab: React.FC<TenantProfileTabProps> = ({
  tenantId,
  isOnboardingCompleted,
}) => {
  const { l } = useLocalization();
  const { hasPermission } = usePermission();

  const canViewProfile = hasPermission('Shared.TenantProfiles.ViewAll');
  const canManageInvite = hasPermission('Web.Tenants.ManageInvite');

  const [profile, setProfile] = useState<TenantProfileDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<ToastState>(null);
  const [invite, setInvite] = useState<TenantInviteLinkDto | null>(null);
  const [inviteAction, setInviteAction] = useState<'copy' | 'resend' | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!canViewProfile) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    tenantProfileService
      .getForTenant(tenantId)
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) setToast({ message: parseApiError(error, undefined, l).message, type: 'error' });
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canViewProfile, l, tenantId]);

  const empty = l('NotProvided', 'Belirtilmedi');

  const handleRegenerate = async () => {
    setInviteAction('copy');
    setIsCopied(false);
    try {
      const result = await tenantInviteService.regenerateInviteLink(tenantId);
      setInvite(result);
      try {
        await navigator.clipboard.writeText(result.link);
        setIsCopied(true);
      } catch {
        // Pano erişimi reddedilebilir; link ekranda duruyor, elle kopyalanabilir.
      }
      setToast({
        message: l(
          'Invite:PreviousLinkInvalidated',
          'Yeni bağlantı üretildi. Önceki bağlantı artık geçersiz.',
        ),
        type: 'success',
      });
    } catch (error: unknown) {
      setToast({ message: parseApiError(error, undefined, l).message, type: 'error' });
    } finally {
      setInviteAction(null);
    }
  };

  const handleResend = async () => {
    setInviteAction('resend');
    try {
      const result = await tenantInviteService.resendInvite(tenantId);
      setInvite(result);
      setToast(
        result.emailSent
          ? { message: l('Invite:EmailSent', 'Davet e-postası gönderildi.'), type: 'success' }
          : {
              // Sessizce "gönderildi" DEMİYORUZ: e-posta gitmediyse host admin linki elle
              // iletmek zorunda ve bunu bilmeli.
              message: l(
                'Invite:EmailFailed',
                'Yeni bağlantı üretildi ancak e-posta gönderilemedi. Bağlantıyı elle iletebilirsiniz.',
              ),
              type: 'error',
            },
      );
    } catch (error: unknown) {
      setToast({ message: parseApiError(error, undefined, l).message, type: 'error' });
    } finally {
      setInviteAction(null);
    }
  };

  if (!canViewProfile) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={l('Forbidden', 'Yetkiniz yok')}
        description={l(
          'TenantProfileForbidden',
          'Kiracı profil bilgilerini görüntülemek için yetkiniz bulunmuyor.',
        )}
      />
    );
  }

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 p-6 text-sm text-slate-500">
        <Loader2 size={15} className="animate-spin" />
        {l('Loading', 'Yükleniyor...')}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Davet yönetimi ─────────────────────────────────────────────── */}
      {canManageInvite && (
        <section className="card space-y-4 p-5">
          <header>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {l('Invite:Title', 'İlk giriş daveti')}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {l(
                'Invite:Description',
                'Kiracının ilk giriş bağlantısı tek kullanımlıktır ve sunucuda saklanmaz. Bu yüzden her iki işlem de YENİ bir bağlantı üretir ve öncekini geçersiz kılar.',
              )}
            </p>
          </header>

          {isOnboardingCompleted ? (
            <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
              <Check size={14} className="mt-0.5 shrink-0 text-emerald-500" />
              {l(
                'Invite:AlreadyCompleted',
                'Bu kiracı ilk kurulumu tamamlamış; yeni davet bağlantısı üretilemez.',
              )}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleRegenerate}
                  disabled={inviteAction !== null}
                >
                  {inviteAction === 'copy' ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : isCopied ? (
                    <Check size={15} />
                  ) : (
                    <Clipboard size={15} />
                  )}
                  {l('Invite:CopyLink', 'Yeni bağlantı üret ve kopyala')}
                </button>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleResend}
                  disabled={inviteAction !== null}
                >
                  {inviteAction === 'resend' ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Mail size={15} />
                  )}
                  {l('Invite:Resend', 'Yeniden gönder')}
                </button>
              </div>

              <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                {l(
                  'Invite:RegenerateWarning',
                  'Her iki işlem de yeni bir bağlantı üretir; daha önce paylaşılmış bağlantı çalışmaz hale gelir.',
                )}
              </p>

              {invite && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {l('Invite:Link', 'Davet bağlantısı')}
                  </p>
                  <p className="break-all select-all font-mono text-xs text-slate-800 dark:text-slate-100">
                    {invite.link}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {l('Invite:ExpiresAt', 'Son geçerlilik')}:{' '}
                    {new Date(invite.expiresAt).toLocaleString()}
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ── Profil (salt okunur) ───────────────────────────────────────── */}
      <section className="card space-y-5 p-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {l('BusinessProfile', 'İşletme Profili')}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {l('TenantProfileReadOnlyHint', 'Bu bilgiler kiracı tarafından doldurulur; buradan düzenlenemez.')}
            </p>
          </div>
          {profile && (
            <span
              className={[
                'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold',
                profile.completionPercentage === 100
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : profile.completionPercentage > 0
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
              ].join(' ')}
            >
              %{profile.completionPercentage}
            </span>
          )}
        </header>

        {!profile || profile.completionPercentage === 0 ? (
          <p className="text-sm text-slate-500">
            {l('TenantProfileEmpty', 'Bu kiracı henüz profil bilgisi girmemiş.')}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <ReadOnlyField label={l('FullName', 'Ad soyad')} value={profile.contactFullName} empty={empty} />
            <ReadOnlyField label={l('JobTitle', 'Görev / ünvan')} value={profile.contactTitle} empty={empty} />
            <ReadOnlyField label={l('Email', 'E-posta')} value={profile.contactEmail} empty={empty} />
            <ReadOnlyField label={l('MobilePhone', 'Cep telefonu')} value={profile.contactPhone} empty={empty} />
            <ReadOnlyField label={l('LegalName', 'Ticari ünvan')} value={profile.legalName} empty={empty} />
            <ReadOnlyField
              label={l('LegalEntityType', 'Tüzel kişilik tipi')}
              value={
                profile.legalEntityType
                  ? l(...LEGAL_ENTITY_LABELS[profile.legalEntityType])
                  : null
              }
              empty={empty}
            />
            <ReadOnlyField label={l('TaxOffice', 'Vergi dairesi')} value={profile.taxOffice} empty={empty} />
            <ReadOnlyField label={l('TaxNumber', 'Vergi kimlik no')} value={profile.taxNumber} empty={empty} />
            <ReadOnlyField
              label={l('BusinessType', 'İşletme tipi')}
              value={profile.businessType ? l(...BUSINESS_TYPE_LABELS[profile.businessType]) : null}
              empty={empty}
            />
            <ReadOnlyField label={l('BillingEmail', 'Fatura e-postası')} value={profile.billingEmail} empty={empty} />
            <div className="sm:col-span-2">
              <ReadOnlyField
                label={l('BusinessAddress', 'İşletme adresi')}
                value={
                  [
                    profile.businessAddress?.line,
                    profile.businessAddress?.district,
                    profile.businessAddress?.city,
                  ]
                    .filter(Boolean)
                    .join(', ') || null
                }
                empty={empty}
              />
            </div>
          </div>
        )}
      </section>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default TenantProfileTab;
