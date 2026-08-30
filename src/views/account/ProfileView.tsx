import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Lock,
  LockKeyhole,
  Save,
  ShieldCheck,
  UserRound,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Shield,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  branchSecuritySettingsService,
  profileService,
  userPinService,
  type ProfileDto,
} from '../../api/services';
import FormField from '../../components/common/FormField';
import PageHeader from '../../components/common/PageHeader';
import PinDigitsInput from '../../components/common/PinDigitsInput';
import Toast from '../../components/common/Toast';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { parseApiError } from '../../utils/apiErrorHandler';
import queryClient from '../../api/queryClient';

type ToastState = { message: string; type: 'success' | 'error' } | null;
export type ProfileTabId = 'account' | 'password' | 'security';

/** Profil güncellemesi sonrası kullanıcı adı cache invalidation anahtarı. */
const CURRENT_USER_QUERY_KEY = ['currentUser'];

interface ProfileFormState {
  userName: string;
  name: string;
  surname: string;
  email: string;
  phoneNumber: string;
}

const toFormState = (profile: ProfileDto): ProfileFormState => ({
  userName: profile.userName ?? '',
  name: profile.name ?? '',
  surname: profile.surname ?? '',
  email: profile.email ?? '',
  phoneNumber: profile.phoneNumber ?? '',
});

// ──────────────────────────────────────────────
// Profil Kimlik & Özet Kartı
// ──────────────────────────────────────────────
const ProfileIdentityCard: React.FC<{
  profile: ProfileDto;
  l: (key: string, fallback: string) => string;
}> = ({ profile, l }) => {
  const fullName = [profile.name, profile.surname].filter(Boolean).join(' ') || profile.userName;
  const initial = (profile.name?.[0] || profile.userName?.[0] || 'U').toUpperCase();

  return (
    <div className="card p-6 space-y-6">
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-3">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-indigo-400 text-white font-extrabold text-3xl flex items-center justify-center shadow-lg shadow-blue-500/25 ring-4 ring-white dark:ring-slate-800">
            {initial}
          </div>
          <span
            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-800 flex items-center justify-center text-white"
            title={l('ActiveAccount', 'Aktif Hesap')}
          >
            <CheckCircle2 size={12} />
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {fullName}
        </h3>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
          @{profile.userName}
        </p>

        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80">
          <Sparkles size={13} className="text-blue-500" />
          <span>{profile.isExternal ? l('ExternalAccount', 'Harici Hesap') : l('StandardAccount', 'Sistem Kullanıcısı')}</span>
        </div>
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-3.5">
        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
            <Mail size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{l('Email', 'E-Posta')}</div>
            <div className="truncate font-semibold text-slate-700 dark:text-slate-200">{profile.email || '—'}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
            <Phone size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{l('Phone', 'Telefon')}</div>
            <div className="truncate font-semibold text-slate-700 dark:text-slate-200">{profile.phoneNumber || '—'}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
            <Shield size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">{l('SecurityStatus', 'Güvenlik Durumu')}</div>
            <div className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 size={13} />
              <span>{profile.hasPassword ? l('PasswordDefined', 'Parola Tanımlı') : l('PasswordNotDefined', 'Parola Tanımsız')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ──────────────────────────────────────────────
// Hesap Bilgileri
// ──────────────────────────────────────────────
const AccountInfoSection: React.FC<{
  l: (key: string, fallback: string) => string;
  profile: ProfileDto;
  onSaved: (next: ProfileDto) => void;
  onResult: (toast: ToastState) => void;
}> = ({ l, profile, onSaved, onResult }) => {
  const [form, setForm] = useState<ProfileFormState>(() => toFormState(profile));
  const [saving, setSaving] = useState(false);

  const setField = (key: keyof ProfileFormState) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.userName.trim()) {
      onResult({
        message: l('UsernameIsRequired', 'Kullanıcı adı zorunludur.'),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await profileService.updateProfile({
        userName: form.userName.trim(),
        name: form.name.trim() || undefined,
        surname: form.surname.trim() || undefined,
        email: form.email.trim() || undefined,
        phoneNumber: form.phoneNumber.trim() || undefined,
        concurrencyStamp: profile.concurrencyStamp,
      });

      await queryClient.invalidateQueries({ queryKey: CURRENT_USER_QUERY_KEY });
      onSaved(updated);
      onResult({
        message: l('ProfileUpdatedSuccessfully', 'Hesap bilgileriniz güncellendi.'),
        type: 'success',
      });
    } catch (error: unknown) {
      onResult({
        message: parseApiError(error, l('ProfileCouldNotBeUpdated', 'Hesap bilgileri güncellenemedi.'), l)
          .message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card p-6">
      <div className="mb-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <UserRound size={18} className="text-blue-600 dark:text-blue-400" />
          <span>{l('MyAccountInformation', 'Hesap Bilgilerim')}</span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {l(
            'MyAccountInformationExplanation',
            'Adınız, iletişim bilgileriniz ve kullanıcı adınız. Bu bilgiler yalnızca kendi hesabınız içindir.',
          )}
        </p>
      </div>

      {profile.isExternal && (
        <div className="mb-5 flex items-center gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300">
          <ShieldCheck size={18} className="shrink-0 text-slate-500 dark:text-slate-400" />
          <span>
            {l(
              'ExternalAccountManagedElsewhere',
              'Hesabınız dış bir kimlik sağlayıcısı üzerinden yönetiliyor; bazı alanlar burada değiştirilemez.',
            )}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label={l('Username', 'Kullanıcı adı')} htmlFor="profile-username" required>
            <input
              id="profile-username"
              className="form-input w-full disabled:bg-slate-100 dark:disabled:bg-slate-800/80 disabled:text-slate-500 disabled:cursor-not-allowed"
              value={form.userName}
              disabled={profile.isExternal}
              onChange={(event) => setField('userName')(event.target.value)}
            />
          </FormField>

          <FormField label={l('EmailAddress', 'E-posta adresi')} htmlFor="profile-email">
            <input
              id="profile-email"
              type="email"
              className="form-input w-full disabled:bg-slate-100 dark:disabled:bg-slate-800/80 disabled:text-slate-500 disabled:cursor-not-allowed"
              value={form.email}
              disabled={profile.isExternal}
              onChange={(event) => setField('email')(event.target.value)}
            />
          </FormField>

          <FormField label={l('FirstName', 'Ad')} htmlFor="profile-name">
            <input
              id="profile-name"
              className="form-input w-full"
              value={form.name}
              onChange={(event) => setField('name')(event.target.value)}
            />
          </FormField>

          <FormField label={l('LastName', 'Soyad')} htmlFor="profile-surname">
            <input
              id="profile-surname"
              className="form-input w-full"
              value={form.surname}
              onChange={(event) => setField('surname')(event.target.value)}
            />
          </FormField>

          <FormField label={l('PhoneNumber', 'Telefon Numarası')} htmlFor="profile-phone" className="sm:col-span-2">
            <input
              id="profile-phone"
              className="form-input w-full"
              value={form.phoneNumber}
              onChange={(event) => setField('phoneNumber')(event.target.value)}
            />
          </FormField>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{l('Saving', 'Kaydediliyor...')}</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{l('SaveChanges', 'Değişiklikleri Kaydet')}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};

// ──────────────────────────────────────────────
// Parola Değiştirme
// ──────────────────────────────────────────────
const ChangePasswordSection: React.FC<{
  l: (key: string, fallback: string) => string;
  hasPassword: boolean;
  onChanged: () => void;
  onResult: (toast: ToastState) => void;
}> = ({ l, hasPassword, onChanged, onResult }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      onResult({
        message: l('PasswordsDoNotMatch', 'Girdiğiniz parolalar eşleşmiyor.'),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await profileService.changePassword({
        currentPassword: hasPassword ? currentPassword : undefined,
        newPassword,
      });
      resetForm();
      onChanged();
      onResult({
        message: l('PasswordChangedSuccessfully', 'Parolanız başarıyla değiştirildi.'),
        type: 'success',
      });
    } catch (error: unknown) {
      onResult({
        message: parseApiError(error, l('PasswordCouldNotBeChanged', 'Parola değiştirilemedi.'), l).message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const isSubmitDisabled =
    saving || !newPassword || !confirmPassword || (hasPassword && !currentPassword);

  return (
    <section className="card p-6">
      <div className="mb-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <KeyRound size={18} className="text-amber-500" />
          <span>{l('ChangePassword', 'Parola Değiştir')}</span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {hasPassword
            ? l(
                'ChangePasswordExplanation',
                'Giriş yaparken kullandığınız parolayı değiştirmek için mevcut ve yeni parolanızı girin.',
              )
            : l(
                'SetPasswordExplanation',
                'Hesabınızda henüz bir parola tanımlı değil. Yeni parolanızı belirleyin.',
              )}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
        {hasPassword && (
          <FormField
            label={l('CurrentPassword', 'Mevcut Parola')}
            htmlFor="current-password"
            required
          >
            <div className="relative">
              <input
                id="current-password"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                className="form-input w-full pr-10"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                onClick={() => setShowCurrent(!showCurrent)}
                tabIndex={-1}
                aria-label={showCurrent ? l('HidePassword', 'Gizle') : l('ShowPassword', 'Göster')}
              >
                {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </FormField>
        )}

        <FormField label={l('NewPassword', 'Yeni Parola')} htmlFor="new-password" required>
          <div className="relative">
            <input
              id="new-password"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              className="form-input w-full pr-10"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              onClick={() => setShowNew(!showNew)}
              tabIndex={-1}
              aria-label={showNew ? l('HidePassword', 'Gizle') : l('ShowPassword', 'Göster')}
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>

        <FormField
          label={l('ConfirmNewPassword', 'Yeni Parola (Tekrar)')}
          htmlFor="confirm-new-password"
          required
          error={
            confirmPassword && newPassword !== confirmPassword
              ? l('PasswordsDoNotMatch', 'Girdiğiniz parolalar eşleşmiyor.')
              : null
          }
        >
          <div className="relative">
            <input
              id="confirm-new-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              className="form-input w-full pr-10"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              onClick={() => setShowConfirm(!showConfirm)}
              tabIndex={-1}
              aria-label={showConfirm ? l('HidePassword', 'Gizle') : l('ShowPassword', 'Göster')}
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </FormField>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="btn btn-primary"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{l('Saving', 'Kaydediliyor...')}</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{l('UpdatePassword', 'Parolayı Güncelle')}</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-300">
        <ShieldCheck size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          {l(
            'PasswordChangeSignsOutOtherSessions',
            'Parolanızı değiştirdiğinizde diğer cihazlardaki oturumlarınız kapanır. PIN kodunuz bu işlemden etkilenmez.',
          )}
        </span>
      </div>
    </section>
  );
};

// ──────────────────────────────────────────────
// Güvenlik & PIN Bölümü
// ──────────────────────────────────────────────
const AccountSecuritySection: React.FC<{
  l: (key: string, fallback: string) => string;
  onResult: (toast: ToastState) => void;
}> = ({ l, onResult }) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!/^[0-9]{4}$/.test(newPin)) {
      onResult({
        message: l('PinMustBeFourDigits', 'PIN 4 haneli rakamlardan oluşmalıdır.'),
        type: 'error',
      });
      return;
    }
    if (newPin !== confirmPin) {
      onResult({
        message: l('PinsDoNotMatch', "Girdiğiniz PIN'ler eşleşmiyor."),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await userPinService.changePin({ currentPin, newPin });
      resetForm();
      onResult({
        message: l('PinChangedSuccessfully', 'PIN başarıyla değiştirildi.'),
        type: 'success',
      });
    } catch (error: unknown) {
      onResult({
        message: parseApiError(error, l('PinCouldNotBeChanged', 'PIN değiştirilemedi.'), l).message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const isSubmitDisabled = saving || !currentPin || !newPin || !confirmPin;

  return (
    <section className="card p-6">
      <div className="mb-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <ShieldCheck size={18} className="text-emerald-500" />
          <span>{l('TerminalPinAndSecurity', 'Terminal PIN & Güvenlik')}</span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {l(
            'ChangePinExplanation',
            "Oturum kilidini açmak için kullandığınız 4 haneli PIN'i değiştirmek için mevcut ve yeni PIN'inizi girin.",
          )}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
        <div className="space-y-1.5">
          <label htmlFor="profile-current-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {l('CurrentPin', 'Mevcut PIN')}
          </label>
          <PinDigitsInput
            id="profile-current-pin"
            value={currentPin}
            onChange={setCurrentPin}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-new-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {l('NewPin', 'Yeni PIN')}
          </label>
          <PinDigitsInput id="profile-new-pin" value={newPin} onChange={setNewPin} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-confirm-new-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {l('ConfirmPin', 'PIN (Tekrar)')}
          </label>
          <PinDigitsInput id="profile-confirm-new-pin" value={confirmPin} onChange={setConfirmPin} />
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="btn btn-primary"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{l('Saving', 'Kaydediliyor...')}</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{l('UpdatePin', 'PIN Kodunu Güncelle')}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};

// ──────────────────────────────────────────────
// Şube Hareketsizlik Kilidi Ayarları
// ──────────────────────────────────────────────
const BranchSecuritySection: React.FC<{
  l: (key: string, fallback: string) => string;
  onResult: (toast: ToastState) => void;
}> = ({ l, onResult }) => {
  const { can } = usePermission();
  const { isBranchSelected } = useRestaurant();
  const canManageSecurity = can('Shared.SessionLock.ManageSettings');

  const [inactivityMinutes, setInactivityMinutes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isBranchSelected || !canManageSecurity) return;

    setLoading(true);
    branchSecuritySettingsService
      .getSettings()
      .then((data) => {
        if (active && data) {
          setInactivityMinutes(String(data.inactivityLockTimeoutMinutes));
        }
      })
      .catch((err) => {
        if (active) {
          const parsed = parseApiError(err, l('InactivityLockSettingsCouldNotBeLoaded', 'Hareketsizlik kilidi ayarları yüklenemedi.'), l);
          onResult({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isBranchSelected, canManageSecurity, l, onResult]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(inactivityMinutes);
    if (!Number.isInteger(value) || value < 1 || value > 120) {
      onResult({
        message: l(
          'InactivityTimeoutRangeError',
          'Hareketsizlik kilidi süresi 1 ile 120 dakika arasında tam sayı olmalıdır.',
        ),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await branchSecuritySettingsService.updateSettings({
        inactivityLockTimeoutMinutes: value,
      });
      setInactivityMinutes(String(updated.inactivityLockTimeoutMinutes));
      onResult({
        message: l('InactivityLockUpdated', 'Hareketsizlik kilidi süresi güncellendi.'),
        type: 'success',
      });
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('InactivityLockCouldNotBeUpdated', 'Hareketsizlik kilidi süresi güncellenemedi.'), l);
      onResult({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card p-6">
      <div className="mb-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <LockKeyhole size={18} className="text-emerald-500" />
          <span>{l('InactivityLock', 'Hareketsizlik Kilidi')}</span>
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {l(
            'InactivityLockExplanation',
            'Terminal bu süre boyunca kullanılmazsa oturum otomatik kilitlenir.',
          )}
        </p>
      </div>

      {!isBranchSelected ? (
        <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            {l(
              'BranchRequiredForSecuritySettings',
              'Hareketsizlik kilidi şube bazında yapılandırılır. Ayarları görüntülemek veya değiştirmek için lütfen bir şube seçin.',
            )}
          </span>
        </div>
      ) : !canManageSecurity ? (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300">
          {l(
            'NoPermissionSecuritySettings',
            'Hareketsizlik kilidi süresini görüntüleme veya değiştirme izniniz yok.',
          )}
        </div>
      ) : loading ? (
        <div className="py-6 flex items-center gap-2 text-xs text-slate-500">
          <Loader2 size={16} className="animate-spin text-emerald-600" />
          <span>{l('Loading', 'Yükleniyor...')}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
          <div className="space-y-1.5">
            <label
              htmlFor="inactivity-lock-timeout"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {l('InactivityTimeoutLabel', 'Süre (1–120 dakika)')}
            </label>
            <div className="relative">
              <input
                id="inactivity-lock-timeout"
                type="number"
                min="1"
                max="120"
                step="1"
                value={inactivityMinutes}
                onChange={(event) => setInactivityMinutes(event.target.value)}
                className="form-input w-full pr-12 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                dk
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="submit"
              disabled={saving || !inactivityMinutes}
              className="btn btn-primary"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>{l('Saving', 'Kaydediliyor...')}</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>{l('Save', 'Kaydet')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

// ──────────────────────────────────────────────
// Profil Ekranı
// ──────────────────────────────────────────────
export const ProfileView: React.FC = () => {
  const { l } = useLocalization();
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabId>('account');

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProfile(await profileService.getProfile());
    } catch (err: unknown) {
      setError(parseApiError(err, l('ProfileCouldNotBeLoaded', 'Hesap bilgileri yüklenemedi.'), l));
    } finally {
      setLoading(false);
    }
  }, [l]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const tabs: Array<{
    id: ProfileTabId;
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    activeColor: string;
  }> = [
    {
      id: 'account',
      label: l('MyAccountInformation', 'Hesap Bilgilerim'),
      icon: UserRound,
      activeColor: 'bg-blue-600 shadow-blue-600/20 text-white',
    },
    {
      id: 'password',
      label: l('ChangePassword', 'Parola Değiştir'),
      icon: KeyRound,
      activeColor: 'bg-amber-600 shadow-amber-600/20 text-white',
    },
    {
      id: 'security',
      label: l('TerminalPinAndSecurity', 'Güvenlik & PIN'),
      icon: ShieldCheck,
      activeColor: 'bg-emerald-600 shadow-emerald-600/20 text-white',
    },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      <PageHeader
        title={l('MyProfile', 'Profilim')}
        description={l(
          'MyProfileDescription',
          'Hesap bilgilerinizi güncelleyin ve giriş parolanızı değiştirin.',
        )}
        icon={UserRound}
        iconColor="text-blue-600 dark:text-blue-400"
        badgeBgClass="bg-blue-500/10"
        badgeBorderClass="border-blue-500/20"
      />

      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <LoadingSkeleton height={340} className="rounded-2xl" />
          </div>
          <div className="lg:col-span-8 space-y-6">
            <LoadingSkeleton height={320} className="rounded-2xl" />
          </div>
        </div>
      )}

      {!loading && error && (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void fetchProfile()}
        />
      )}

      {!loading && !error && profile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <ProfileIdentityCard profile={profile} l={l} />
          </div>
          <div className="lg:col-span-8 space-y-6">
            {/* Modern Tabs Navigation */}
            <div
              role="tablist"
              aria-label={l('ProfileTabs', 'Profil sekmeleri')}
              className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                      selected
                        ? `${tab.activeColor} shadow-md`
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
                    }`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <Icon size={16} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'account' && (
              <AccountInfoSection
                key={profile.concurrencyStamp ?? profile.userName}
                l={l}
                profile={profile}
                onSaved={setProfile}
                onResult={setToast}
              />
            )}

            {activeTab === 'password' && (
              <ChangePasswordSection
                l={l}
                hasPassword={profile.hasPassword}
                onChanged={() => void fetchProfile()}
                onResult={setToast}
              />
            )}

            {activeTab === 'security' && (
              <div className="space-y-6">
                <AccountSecuritySection
                  l={l}
                  onResult={setToast}
                />
                <BranchSecuritySection
                  l={l}
                  onResult={setToast}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileView;
