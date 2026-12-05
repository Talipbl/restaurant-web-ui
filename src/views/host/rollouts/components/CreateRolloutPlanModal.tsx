import React, { useState } from 'react';
import { Layers, X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  branchBoxRolloutService,
  type BranchBoxReleaseDto,
  type BranchBoxRolloutPlanDto,
} from '../../../../api/services/devices/branchBoxRolloutService';
import type { TenantDto } from '../../../../api/services/tenant/tenantManagementService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface CreateRolloutPlanModalProps {
  isOpen: boolean;
  releases: BranchBoxReleaseDto[];
  tenants: TenantDto[];
  onClose: () => void;
  onSuccess: (plan: BranchBoxRolloutPlanDto) => void;
}

export const CreateRolloutPlanModal: React.FC<CreateRolloutPlanModalProps> = ({
  isOpen,
  releases,
  tenants,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();

  const [name, setName] = useState('');
  const [releaseId, setReleaseId] = useState('');
  const [scopeTenantId, setScopeTenantId] = useState<string>('');
  const [failureThresholdPercent, setFailureThresholdPercent] = useState<number>(20);
  const [applyDeadline, setApplyDeadline] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Yalnızca Available olan sürümler plana atanabilir
  const availableReleases = releases.filter((r) => r.status === 1); // Available = 1

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg(l('PlanNameRequired', 'Plan adı zorunludur.'));
      return;
    }
    if (!releaseId) {
      setErrorMsg(l('PleaseSelectRelease', 'Lütfen dağıtılacak sürümü seçin.'));
      return;
    }
    if (failureThresholdPercent < 1 || failureThresholdPercent > 100) {
      setErrorMsg(l('InvalidThreshold', 'Başarısızlık eşiği 1 ile 100 arasında olmalıdır.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const plan = await branchBoxRolloutService.createPlan({
        name: name.trim(),
        releaseId,
        scopeTenantId: scopeTenantId || null,
        failureThresholdPercent,
        applyDeadline: applyDeadline ? new Date(applyDeadline).toISOString() : null,
      });
      onSuccess(plan);
      handleClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToCreatePlan', 'Dağıtım planı oluşturulamadı.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setName('');
    setReleaseId('');
    setScopeTenantId('');
    setFailureThresholdPercent(20);
    setApplyDeadline('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        {/* Başlık */}
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Layers size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('CreateRolloutPlan', 'Yeni Dağıtım Planı Aç')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {l('CreateRolloutPlanSubtitle', 'Kademeli dağıtım için hedef sürüm ve eşik parametrelerini belirleyin')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 text-xs">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Plan Adı */}
          <div>
            <label htmlFor="plan-name-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('PlanName', 'Plan Adı')} *
            </label>
            <input
              id="plan-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: 2026-Q3 Pilot Filo Güncellemesi"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
          </div>

          {/* Sürüm Seçimi */}
          <div>
            <label htmlFor="plan-release-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('SelectRelease', 'Sürüm Seçin')} *
            </label>
            <select
              id="plan-release-select"
              required
              value={releaseId}
              onChange={(e) => setReleaseId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            >
              <option value="">{l('SelectReleasePrompt', '-- Bir sürüm seçin --')}</option>
              {availableReleases.map((r) => (
                <option key={r.id} value={r.id}>
                  v{r.version} ({r.packageId}) {r.isSecurityRequired ? `[${l('SecurityRequired', 'Güvenlik Zorunlu')}]` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Kiracı Kapsamı */}
          <div>
            <label htmlFor="plan-tenant-select" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {l('TenantScope', 'Kiracı Kapsamı')}
            </label>
            <select
              id="plan-tenant-select"
              value={scopeTenantId}
              onChange={(e) => setScopeTenantId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            >
              <option value="">{l('AllTenants', 'Tüm Kiracılar (Genel Dağıtım)')}</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400 mt-1">
              {l('TenantScopeHelp', 'Boş bırakılırsa tüm kiracıların şube kutuları plan halkalarına dâhil edilir.')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Başarısızlık Eşiği */}
            <div>
              <label htmlFor="plan-failure-threshold-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {l('FailureThreshold', 'Başarısızlık Eşiği (%)')} *
              </label>
              <input
                id="plan-failure-threshold-input"
                type="number"
                min={1}
                max={100}
                required
                value={failureThresholdPercent}
                onChange={(e) => setFailureThresholdPercent(parseInt(e.target.value, 10) || 20)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                {l('FailureThresholdHelp', 'Açık halkalarda bu oran aşılırsa plan durdurulur (Halted).')}
              </p>
            </div>

            {/* Son Kurulum Tarihi */}
            <div>
              <label htmlFor="plan-deadline-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {l('ApplyDeadline', 'Son Kurulum Tarihi')}
              </label>
              <input
                id="plan-deadline-input"
                type="datetime-local"
                value={applyDeadline}
                onChange={(e) => setApplyDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              />
            </div>
          </div>

          {/* Butonlar */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>{l('Creating', 'Oluşturuluyor...')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>{l('CreatePlanButton', 'Planı Oluştur')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateRolloutPlanModal;
