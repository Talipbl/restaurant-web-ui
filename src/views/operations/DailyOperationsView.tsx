import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  LockKeyhole,
  Play,
  RefreshCw,
  Settings2,
  UserRound,
  Calendar,
} from 'lucide-react';
import {
  branchSecuritySettingsService,
  businessDayService,
  BusinessDayStatus,
  type BranchDaySettingsDto,
  type BranchSecuritySettingsDto,
  type BusinessDayDto,
} from '../../api/services';
import { useAbp, useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable, { type Column } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';

type PendingAction = 'open' | 'close' | null;

interface ClosureBlocker {
  openOrderCount?: number;
  openCashSessionCount?: number;
}

const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const displayUser = (name?: string | null, id?: string | null) =>
  name?.trim() || (id ? `${id.slice(0, 8)}…` : '—');

export const DailyOperationsView: React.FC = () => {
  const { l } = useLocalization();
  const { config, isGranted } = useAbp();
  const { isBranchSelected, currentOu } = useRestaurant();
  const navigate = useNavigate();

  const [currentDay, setCurrentDay] = useState<BusinessDayDto | null>(null);
  const [days, setDays] = useState<BusinessDayDto[]>([]);
  const [settings, setSettings] = useState<BranchDaySettingsDto | null>(null);
  const [securitySettings, setSecuritySettings] = useState<BranchSecuritySettingsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSecuritySettings, setSavingSecuritySettings] = useState(false);
  const [dayStartHour, setDayStartHour] = useState('');
  const [inactivityLockTimeoutMinutes, setInactivityLockTimeoutMinutes] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [closureBlocker, setClosureBlocker] = useState<ClosureBlocker | null>(null);

  const allowed = (permission: string) => !config || isGranted(permission);
  const canView = allowed('Shared.BusinessDay.View');
  const canOpen = allowed('Shared.BusinessDay.Open');
  const canClose = allowed('Shared.BusinessDay.Close');
  const canManageSettings = allowed('Shared.BusinessDay.ManageSettings');
  const canManageSecuritySettings = allowed('Shared.SessionLock.ManageSettings');

  const load = useCallback(async () => {
    if (!isBranchSelected || !canView) return;
    setLoading(true);
    setError(null);
    try {
      const requests: [
        Promise<BusinessDayDto | null>,
        Promise<{ items: BusinessDayDto[] }>,
        Promise<BranchDaySettingsDto | null>,
        Promise<BranchSecuritySettingsDto | null>
      ] = [
        businessDayService.getCurrent(),
        businessDayService.getList({ maxResultCount: 20, sorting: 'businessDate DESC' }),
        canManageSettings ? businessDayService.getSettings() : Promise.resolve(null),
        canManageSecuritySettings ? branchSecuritySettingsService.getSettings() : Promise.resolve(null),
      ];
      const [current, history, branchSettings, branchSecurity] = await Promise.all(requests);
      setCurrentDay(current);
      setDays(history.items || []);
      setSettings(branchSettings);
      setDayStartHour(branchSettings ? String(branchSettings.dayStartHour) : '');
      setSecuritySettings(branchSecurity);
      setInactivityLockTimeoutMinutes(branchSecurity ? String(branchSecurity.inactivityLockTimeoutMinutes) : '');
    } catch (err) {
      setError(parseApiError(err, 'İş günü bilgileri yüklenemedi.'));
    } finally {
      setLoading(false);
    }
  }, [canManageSecuritySettings, canManageSettings, canView, isBranchSelected]);

  useEffect(() => {
    load();
  }, [load]);

  const getClosureBlocker = (err: any): ClosureBlocker | null => {
    const data = err?.response?.data?.error?.data ?? err?.data ?? {};
    const openOrderCount = data.openOrderCount ?? data.OpenOrderCount;
    const openCashSessionCount = data.openCashSessionCount ?? data.OpenCashSessionCount;
    return openOrderCount !== undefined || openCashSessionCount !== undefined
      ? { openOrderCount, openCashSessionCount }
      : null;
  };

  const submitAction = async () => {
    if (!pendingAction) return;
    setSubmitting(true);
    setClosureBlocker(null);
    try {
      if (pendingAction === 'open') {
        await businessDayService.open();
        setToast({ message: 'İş günü başarıyla açıldı.', type: 'success' });
      } else {
        await businessDayService.close();
        setToast({ message: 'İş günü kapatıldı. Gün sonu Z raporu oluşturuldu.', type: 'success' });
      }
      setPendingAction(null);
      await load();
    } catch (err: any) {
      const blocker = pendingAction === 'close' ? getClosureBlocker(err) : null;
      if (blocker) setClosureBlocker(blocker);
      const parsed = parseApiError(
        err,
        pendingAction === 'open' ? 'İş günü açılamadı.' : 'İş günü kapatılamadı.'
      );
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
      setPendingAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const saveSettings = async () => {
    const value = Number(dayStartHour);
    if (!Number.isInteger(value) || value < 0 || value > 23) {
      setToast({
        message: 'Gün başlangıç saati 0 ile 23 arasında tam sayı olmalıdır.',
        type: 'error',
      });
      return;
    }
    setSavingSettings(true);
    try {
      const updated = await businessDayService.updateSettings({ dayStartHour: value });
      setSettings(updated);
      setDayStartHour(String(updated.dayStartHour));
      setToast({ message: 'Gün başlangıç saati güncellendi.', type: 'success' });
    } catch (err) {
      const parsed = parseApiError(err, 'Gün başlangıç saati güncellenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setSavingSettings(false);
    }
  };

  // bkz. REST-232 - hareketsizlik kilidi süresi şube bazında ayarlanabilir.
  const saveSecuritySettings = async () => {
    const value = Number(inactivityLockTimeoutMinutes);
    if (!Number.isInteger(value) || value < 1 || value > 120) {
      setToast({
        message: 'Hareketsizlik kilidi süresi 1 ile 120 dakika arasında tam sayı olmalıdır.',
        type: 'error',
      });
      return;
    }
    setSavingSecuritySettings(true);
    try {
      const updated = await branchSecuritySettingsService.updateSettings({ inactivityLockTimeoutMinutes: value });
      setSecuritySettings(updated);
      setInactivityLockTimeoutMinutes(String(updated.inactivityLockTimeoutMinutes));
      setToast({ message: 'Hareketsizlik kilidi süresi güncellendi.', type: 'success' });
    } catch (err) {
      const parsed = parseApiError(err, 'Hareketsizlik kilidi süresi güncellenemedi.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setSavingSecuritySettings(false);
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName={l('DailyOperations', 'Günlük Operasyon')} />;
  }

  if (!canView) {
    return (
      <ErrorState
        title="Günlük operasyon erişimi gerekli"
        message="Bu ekranı görüntülemek için iş günü görüntüleme iznine sahip olmalısınız."
      />
    );
  }

  const columns: Column<BusinessDayDto>[] = [
    {
      key: 'businessDate',
      title: 'İş Günü',
      sortable: true,
      render: (day) => (
        <div className="flex items-center gap-2">
          <Calendar size={15} className="text-slate-400" />
          <span className="font-bold text-slate-900">{day.businessDate}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Durum',
      render: (day) => {
        const isOpen = Number(day.status) === BusinessDayStatus.Open;
        return (
          <StatusBadge
            status={isOpen ? 'warning' : 'active'}
            label={isOpen ? 'Açık' : 'Kapandı'}
          />
        );
      },
    },
    {
      key: 'openedAt',
      title: 'Açılış',
      render: (day) => <div className="text-xs text-slate-600">{formatDateTime(day.openedAt)}</div>,
    },
    {
      key: 'openedByUserId',
      title: 'Açan Kullanıcı',
      render: (day) => (
        <span className="text-xs text-slate-600" title={day.openedByUserId}>
          {displayUser(day.openedByUserName, day.openedByUserId)}
        </span>
      ),
    },
    {
      key: 'closedAt',
      title: 'Kapanış',
      render: (day) => <div className="text-xs text-slate-600">{formatDateTime(day.closedAt)}</div>,
    },
    {
      key: 'closedByUserId',
      title: 'Kapatan Kullanıcı',
      render: (day) => (
        <span className="text-xs text-slate-600" title={day.closedByUserId || undefined}>
          {displayUser(day.closedByUserName, day.closedByUserId)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        title={l('DailyOperations', 'Günlük Operasyon')}
        description={`${currentOu?.displayName || 'Seçili şube'} için iş günü açılışı, kapanışı ve denetim geçmişi.`}
        icon={CalendarDays}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        actions={
          <button
            type="button"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>{l('Refresh', 'Yenile')}</span>
          </button>
        }
      />

      {closureBlocker && (
        <section
          className="rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-xs"
          aria-live="polite"
        >
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-amber-700" size={22} />
            <div className="min-w-0">
              <h2 className="font-bold text-amber-950 text-base">Gün Sonu Henüz Alınamaz</h2>
              <p className="mt-1 text-sm text-amber-900">
                Sunucu, gün kapanışı için aşağıdaki açık operasyonların tamamlanmasını gerektiriyor:
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-950 font-medium">
                {closureBlocker.openOrderCount !== undefined && (
                  <li>{closureBlocker.openOrderCount} adet açık adisyon var.</li>
                )}
                {closureBlocker.openCashSessionCount !== undefined && (
                  <li>{closureBlocker.openCashSessionCount} adet açık kasa oturumu var.</li>
                )}
              </ul>
              <div className="mt-4 flex flex-wrap gap-4">
                {closureBlocker.openOrderCount ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-950 underline underline-offset-4"
                    onClick={() => navigate({ to: '/reports/orders' })}
                  >
                    Açık adisyonlara git <span aria-hidden>→</span>
                  </button>
                ) : null}
                {closureBlocker.openCashSessionCount ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-950 underline underline-offset-4"
                    onClick={() => navigate({ to: '/cash-sessions' })}
                  >
                    Kasa oturumlarına git <span aria-hidden>→</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-56 animate-pulse rounded-2xl bg-slate-100 lg:col-span-2" />
          <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : error ? (
        <ErrorState title={error.title} message={error.message} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Current Day Status Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
              {currentDay ? (
                <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
                  <div>
                    <div className="mb-3 flex items-center gap-2">
                      <StatusBadge status="warning" label="İş Günü Açık" />
                      <span className="text-xs font-semibold text-slate-600">{currentDay.businessDate}</span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-950">
                      Bugünün Operasyonu Devam Ediyor
                    </h2>
                    <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                      <span className="inline-flex items-center gap-2">
                        <Clock3 size={15} className="text-slate-400" />
                        {formatDateTime(currentDay.openedAt)}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <UserRound size={15} className="text-slate-400" />
                        <span title={currentDay.openedByUserId}>
                          {displayUser(currentDay.openedByUserName, currentDay.openedByUserId)}
                        </span>
                      </span>
                    </div>
                  </div>
                  {canClose ? (
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 active:bg-rose-700 transition-all shadow-md shadow-rose-600/20 shrink-0"
                      onClick={() => setPendingAction('close')}
                    >
                      <LockKeyhole size={16} />
                      <span>Gün Sonunu Al</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">Gün sonu alma izniniz yok.</span>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="Açık İş Günü Bulunmuyor"
                  description="Satış ve stok etkili işlemlerden önce şube için iş gününü açın."
                  action={
                    canOpen ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20"
                        onClick={() => setPendingAction('open')}
                      >
                        <Play size={16} />
                        <span>Günü Aç</span>
                      </button>
                    ) : undefined
                  }
                />
              )}
            </section>

            {/* Day Start Hour Setting Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <Settings2 size={18} className="text-slate-500" />
                <h2 className="font-bold text-slate-900">İş Günü Başlangıcı</h2>
              </div>
              {canManageSettings && settings ? (
                <>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    Gece yarısından sonraki satışların hangi iş gününe ait sayılacağını belirler.
                  </p>
                  <label
                    className="mt-4 block text-xs font-bold uppercase tracking-wider text-slate-700"
                    htmlFor="day-start-hour"
                  >
                    Başlangıç Saati (0–23)
                  </label>
                  <input
                    id="day-start-hour"
                    type="number"
                    min="0"
                    max="23"
                    step="1"
                    value={dayStartHour}
                    onChange={(event) => setDayStartHour(event.target.value)}
                    className="mt-1.5 w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 shadow-2xs transition-all"
                  />
                  <button
                    type="button"
                    className="mt-3.5 w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
                    onClick={saveSettings}
                    disabled={savingSettings}
                  >
                    {savingSettings ? <Loader2 size={15} className="animate-spin" /> : null}
                    <span>Kaydet</span>
                  </button>
                </>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Gün başlangıç saati ayarını görüntüleme veya değiştirme izniniz yok.
                </p>
              )}
            </section>

            {/* bkz. REST-232 - Hareketsizlik Kilidi Süresi Ayar Kartı */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <LockKeyhole size={18} className="text-slate-500" />
                <h2 className="font-bold text-slate-900">Hareketsizlik Kilidi</h2>
              </div>
              {canManageSecuritySettings && securitySettings ? (
                <>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    Terminal bu süre boyunca kullanılmazsa oturum otomatik kilitlenir.
                  </p>
                  <label
                    className="mt-4 block text-xs font-bold uppercase tracking-wider text-slate-700"
                    htmlFor="inactivity-lock-timeout"
                  >
                    Süre (1–120 dakika)
                  </label>
                  <input
                    id="inactivity-lock-timeout"
                    type="number"
                    min="1"
                    max="120"
                    step="1"
                    value={inactivityLockTimeoutMinutes}
                    onChange={(event) => setInactivityLockTimeoutMinutes(event.target.value)}
                    className="mt-1.5 w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 shadow-2xs transition-all"
                  />
                  <button
                    type="button"
                    className="mt-3.5 w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
                    onClick={saveSecuritySettings}
                    disabled={savingSecuritySettings}
                  >
                    {savingSecuritySettings ? <Loader2 size={15} className="animate-spin" /> : null}
                    <span>Kaydet</span>
                  </button>
                </>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Hareketsizlik kilidi süresini görüntüleme veya değiştirme izniniz yok.
                </p>
              )}
            </section>
          </div>

          {/* Day History DataTable */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600" />
              <h2 className="font-bold text-slate-900">İş Günü Geçmişi</h2>
            </div>
            <DataTable
              data={days}
              columns={columns}
              keyExtractor={(day) => day.id}
              loading={false}
              emptyText="Henüz iş günü kaydı bulunmuyor."
            />
          </section>
        </>
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={pendingAction !== null}
        title={pendingAction === 'open' ? 'İş Gününü Aç' : 'Gün Sonunu Al'}
        message={
          pendingAction === 'open'
            ? 'Seçili şube için yeni iş günü açılacaktır. Devam etmek istiyor musunuz?'
            : 'Seçili iş günü kapatılacak ve resmi gün sonu Z raporu oluşturulacaktır. Açık adisyon veya kasa oturumu varsa sunucu kapanışı reddeder.'
        }
        confirmText={pendingAction === 'open' ? 'Günü Aç' : 'Gün Sonunu Al'}
        cancelText="Vazgeç"
        variant={pendingAction === 'open' ? 'info' : 'warning'}
        loading={submitting}
        onConfirm={submitAction}
        onClose={() => !submitting && setPendingAction(null)}
      />
    </div>
  );
};

export default DailyOperationsView;
