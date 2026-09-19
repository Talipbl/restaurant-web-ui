import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Layers,
  UploadCloud,
  FileArchive,
  ShieldCheck,
  AlertTriangle,
  RotateCw,
  HardDrive,
  ShieldAlert,
  ArrowRight,
  Search,
  ExternalLink,
  ChevronRight,
  Eye,
  AlertOctagon,
  FileText,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { HOST_PERMISSIONS } from '../../../auth/hostAuthorization';
import { tenantManagementService, type TenantDto } from '../../../api/services/tenant/tenantManagementService';
import {
  branchBoxRolloutService,
  BranchBoxRolloutStatus,
  type BranchBoxReleaseDto,
  type BranchBoxRolloutPlanDto,
  type BranchBoxRolloutComplianceDto,
  type BranchBoxRolloutAuditLogDto,
} from '../../../api/services/devices/branchBoxRolloutService';
import BranchBoxRingBadge from './components/BranchBoxRingBadge';
import BranchBoxRolloutStatusBadge from './components/BranchBoxRolloutStatusBadge';
import BranchBoxSoftwareUpdateStateBadge from './components/BranchBoxSoftwareUpdateStateBadge';
import UploadReleaseModal from './components/UploadReleaseModal';
import CreateRolloutPlanModal from './components/CreateRolloutPlanModal';
import RolloutReasonModal from './components/RolloutReasonModal';
import RolloutPlanDetailDrawer from './components/RolloutPlanDetailDrawer';
import { parseApiError } from '../../../utils/apiErrorHandler';

type TabType = 'plans' | 'releases' | 'compliance' | 'audit';

export const HostBranchBoxRolloutPortalView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const navigate = useNavigate();

  const canManageReleases = isGranted(HOST_PERMISSIONS.branchBoxRollouts.manageReleases);
  const canManagePlans = isGranted(HOST_PERMISSIONS.branchBoxRollouts.managePlans);

  const [activeTab, setActiveTab] = useState<TabType>('plans');

  // Veriler
  const [plans, setPlans] = useState<BranchBoxRolloutPlanDto[]>([]);
  const [releases, setReleases] = useState<BranchBoxReleaseDto[]>([]);
  const [compliance, setCompliance] = useState<BranchBoxRolloutComplianceDto | null>(null);
  const [auditLogs, setAuditLogs] = useState<BranchBoxRolloutAuditLogDto[]>([]);
  const [tenants, setTenants] = useState<TenantDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modallar
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isCreatePlanModalOpen, setIsCreatePlanModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [isPlanDrawerOpen, setIsPlanDrawerOpen] = useState(false);

  // Gerekçe Modalı State
  const [reasonModalState, setReasonModalState] = useState<{
    isOpen: boolean;
    title: string;
    description?: string;
    confirmLabel?: string;
    isDanger?: boolean;
    isReasonRequired?: boolean;
    onConfirm: (reason: string) => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    onConfirm: async () => {},
  });

  // Filtreler
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Kiracıları yükle
  useEffect(() => {
    let isMounted = true;
    const fetchTenants = async () => {
      try {
        const res = await tenantManagementService.getTenants({ maxResultCount: 200 });
        if (isMounted) setTenants(res.items || []);
      } catch {
        if (isMounted) setTenants([]);
      }
    };
    void fetchTenants();
    return () => {
      isMounted = false;
    };
  }, []);

  // Ana verileri yükle
  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [plansData, releasesData, complianceData] = await Promise.all([
        branchBoxRolloutService.getPlans().catch(() => []),
        branchBoxRolloutService.getReleases().catch(() => []),
        branchBoxRolloutService.getCompliance().catch(() => null),
      ]);
      setPlans(plansData);
      setReleases(releasesData);
      setCompliance(complianceData);

      // Denetim günlüğünü ayrı yükle
      try {
        const logsRes = await branchBoxRolloutService.getAuditLogs({ maxResultCount: 50 });
        setAuditLogs(logsRes.items || []);
      } catch {
        setAuditLogs([]);
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Dağıtım verileri yüklenemedi.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Filtrelenmiş planlar
  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      const matchesSearch =
        searchQuery.trim() === '' ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.targetVersion.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || String(p.status) === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [plans, searchQuery, statusFilter]);

  // Plan aksiyonu tetikleme
  const handlePlanAction = (
    action: 'start' | 'advance' | 'pause' | 'resume' | 'cancel',
    plan: BranchBoxRolloutPlanDto
  ) => {
    switch (action) {
      case 'start':
        void (async () => {
          try {
            await branchBoxRolloutService.startPlan(plan.id);
            setSuccessMsg(l('PlanStartedSuccess', 'Plan başarıyla başlatıldı (Kanarya halkası açıldı).'));
            void loadData();
          } catch (err) {
            const parsed = parseApiError(err, l('OperationFailed', 'İşlem başarısız oldu.'));
            setErrorMsg(parsed.message);
          }
        })();
        break;
      case 'advance':
        void (async () => {
          try {
            await branchBoxRolloutService.advancePlan(plan.id);
            setSuccessMsg(l('PlanAdvancedSuccess', 'Plan bir sonraki halkaya ilerletildi.'));
            void loadData();
          } catch (err) {
            const parsed = parseApiError(err, l('OperationFailed', 'İşlem başarısız oldu.'));
            setErrorMsg(parsed.message);
          }
        })();
        break;
      case 'pause':
        setReasonModalState({
          isOpen: true,
          title: l('PauseRollout', 'Planı Duraklat'),
          description: l('PauseRolloutDesc', 'Plan duraklatıldığında bekleyen kutular hedef almaz; uygulanmakta olan kutular etkilenmez.'),
          confirmLabel: l('Pause', 'Duraklat'),
          isReasonRequired: false,
          onConfirm: async (reason) => {
            await branchBoxRolloutService.pausePlan(plan.id, reason);
            setSuccessMsg(l('PlanPausedSuccess', 'Plan duraklatıldı.'));
            void loadData();
          },
        });
        break;
      case 'resume':
        setReasonModalState({
          isOpen: true,
          title: l('ResumeRollout', 'Planı Sürdür'),
          description: l(
            'ResumeRolloutDesc',
            'Durdurulan veya duraklatılan planı devam ettirmek için zorunlu gerekçe girilmelidir. Geri çekilen kutular yeni sırayla yeniden hedef alır.'
          ),
          confirmLabel: l('Resume', 'Sürdür'),
          isReasonRequired: true,
          onConfirm: async (reason) => {
            await branchBoxRolloutService.resumePlan(plan.id, reason);
            setSuccessMsg(l('PlanResumedSuccess', 'Plan yeniden sürdürüldü.'));
            void loadData();
          },
        });
        break;
      case 'cancel':
        setReasonModalState({
          isOpen: true,
          title: l('CancelRollout', 'Planı İptal Et'),
          description: l('CancelRolloutDesc', 'İptal edilen planda bekleyen tüm teslimatlar geri çekilir. Zorunlu gerekçe girilmelidir.'),
          confirmLabel: l('CancelPlan', 'Planı İptal Et'),
          isDanger: true,
          isReasonRequired: true,
          onConfirm: async (reason) => {
            await branchBoxRolloutService.cancelPlan(plan.id, reason);
            setSuccessMsg(l('PlanCancelledSuccess', 'Plan iptal edildi.'));
            void loadData();
          },
        });
        break;
    }
  };

  // Sürüm aksiyonları
  const handleWithdrawRelease = (release: BranchBoxReleaseDto) => {
    setReasonModalState({
      isOpen: true,
      title: `${l('WithdrawRelease', 'Sürümü Geri Çek')}: v${release.version}`,
      description: l(
        'WithdrawReleaseDesc',
        'Sürüm geri çekildiğinde açık planlar durur ve bekleyen hedefler geri çekilir. Bu işlem otomatik eski sürüme dönüş DEĞİLDİR.'
      ),
      confirmLabel: l('Withdraw', 'Geri Çek'),
      isDanger: true,
      isReasonRequired: true,
      onConfirm: async (reason) => {
        await branchBoxRolloutService.withdrawRelease(release.id, reason);
        setSuccessMsg(l('ReleaseWithdrawnSuccess', 'Sürüm başarıyla geri çekildi.'));
        void loadData();
      },
    });
  };

  const handleToggleSecurity = (release: BranchBoxReleaseDto) => {
    const targetState = !release.isSecurityRequired;
    setReasonModalState({
      isOpen: true,
      title: targetState
        ? `${l('MarkSecurityRequired', 'Güvenlik Zorunlu İşaretle')}: v${release.version}`
        : `${l('UnmarkSecurityRequired', 'Güvenlik Zorunluluğunu Kaldır')}: v${release.version}`,
      description: targetState
        ? l(
            'MarkSecurityRequiredDesc',
            'Bu sürüm filonun asgari güvenli sürümü olacak. Altındaki kutular bakım penceresini beklemeden otomatik güvenlik hedefi alacaktır.'
          )
        : l('UnmarkSecurityRequiredDesc', 'Güvenlik zorunluluğu kaldırılacaktır.'),
      confirmLabel: l('Save', 'Kaydet'),
      isReasonRequired: true,
      onConfirm: async (reason) => {
        await branchBoxRolloutService.setSecurityRequired(release.id, {
          isSecurityRequired: targetState,
          reason,
        });
        setSuccessMsg(l('SecurityUpdatedSuccess', 'Güvenlik zorunluluğu güncellendi.'));
        void loadData();
      },
    });
  };

  // İstatistik hesaplamaları
  const activePlansCount = plans.filter(
    (p) =>
      p.status === BranchBoxRolloutStatus.Running ||
      p.status === BranchBoxRolloutStatus.Paused ||
      p.status === BranchBoxRolloutStatus.Halted
  ).length;

  const nonCompliantBoxes = compliance?.boxes || [];
  const manualInstallCount = nonCompliantBoxes.filter((b) => !b.CanSelfUpdate && !b.canSelfUpdate).length;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto animate-in fade-in duration-150">
      {/* Üst Bar: Başlık ve Butonlar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>{l('HostPanel', 'Host Paneli')}</span>
            <ChevronRight size={14} />
            <span className="font-semibold text-teal-600 dark:text-teal-400">
              {l('HostBranchBoxRolloutsTitle', 'Filo Yazılım Dağıtımı')}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Layers className="text-teal-600" size={26} />
            <span>{l('HostBranchBoxRolloutsTitle', 'Filo Yazılım Dağıtımı')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {l(
              'RolloutPageSubtitle',
              'Kutu filosuna yazılım paketleri yükleyin, kademeli halka dağıtımı yönetin ve uyum raporunu izleyin.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void navigate({ to: '/host/branch-boxes' as any })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs transition-colors"
          >
            <HardDrive size={14} />
            <span>{l('GoToBranchBoxes', 'Kutu Listesi')}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors border border-slate-200 dark:border-slate-800"
            title={l('Refresh', 'Yenile')}
          >
            <RotateCw size={16} />
          </button>

          {canManageReleases && (
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xs transition-colors"
            >
              <UploadCloud size={15} />
              <span>{l('UploadRelease', 'Yeni Sürüm Yükle')}</span>
            </button>
          )}

          {canManagePlans && (
            <button
              type="button"
              onClick={() => setIsCreatePlanModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Layers size={15} />
              <span>{l('CreateRolloutPlan', 'Yeni Plan Aç')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mesaj Bildirimleri */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
          <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* İstatistik Kartları */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">{l('ActivePlansCount', 'Aktif Dağıtım Planı')}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>{activePlansCount}</span>
            <Layers className="text-teal-600 opacity-80" size={24} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">{l('ReleasesCount', 'Toplam Sürüm')}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>{releases.length}</span>
            <FileArchive className="text-sky-600 opacity-80" size={24} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">{l('MinimumSafeVersion', 'Asgari Güvenli Sürüm')}</div>
          <div className="text-xl font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>{compliance?.minimumSafeVersion ? `v${compliance.minimumSafeVersion}` : l('NoPolicy', 'Belirlenmedi')}</span>
            <ShieldCheck className="text-amber-600 opacity-80" size={24} />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">{l('NonCompliantCount', 'Uyumsuz Kutu')}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span className={nonCompliantBoxes.length > 0 ? 'text-amber-600' : 'text-emerald-600'}>
              {nonCompliantBoxes.length}
            </span>
            {manualInstallCount > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold border border-rose-300">
                {manualInstallCount} {l('ManualShort', 'elle')}
              </span>
            )}
            <ShieldAlert className={nonCompliantBoxes.length > 0 ? 'text-amber-500' : 'text-slate-400'} size={24} />
          </div>
        </div>
      </div>

      {/* Sekmeler (Tabs) */}
      <div className="border-b border-slate-200 dark:border-slate-800 flex items-center gap-6 text-xs font-bold">
        {[
          { key: 'plans', label: l('RolloutPlans', 'Dağıtım Planları'), count: plans.length },
          { key: 'releases', label: l('RolloutReleases', 'Sürümler'), count: releases.length },
          { key: 'compliance', label: l('RolloutCompliance', 'Uyum Raporu'), count: nonCompliantBoxes.length },
          { key: 'audit', label: l('RolloutAuditLogs', 'Denetim Günlüğü'), count: auditLogs.length },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as TabType)}
            className={`pb-3 px-1 border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === t.key
                ? 'border-teal-600 text-teal-600 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>{t.label}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-400">
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* =========================================================================
       * SEKME 1: DAĞITIM PLANLARI
       * ========================================================================= */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={l('SearchPlansPlaceholder', 'Plan veya sürüm ara...')}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="all">{l('AllStatuses', 'Tüm Durumlar')}</option>
                <option value="1">{l('RolloutStatusDraft', 'Taslak')}</option>
                <option value="2">{l('RolloutStatusRunning', 'Dağıtılıyor')}</option>
                <option value="3">{l('RolloutStatusPaused', 'Duraklatıldı')}</option>
                <option value="4">{l('RolloutStatusHalted', 'Durduruldu (Eşik)')}</option>
                <option value="5">{l('RolloutStatusCompleted', 'Tamamlandı')}</option>
                <option value="6">{l('RolloutStatusCancelled', 'İptal Edildi')}</option>
              </select>
            </div>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 space-y-2">
              <Layers size={32} className="mx-auto text-slate-400" />
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('NoPlansFound', 'Kayıtlı dağıtım planı bulunamadı.')}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-3">
                      <BranchBoxRolloutStatusBadge status={plan.status} />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {plan.name}
                        </h3>
                        <div className="text-xs text-slate-500 font-mono">
                          {l('TargetVersion', 'Hedef')}: <span className="font-bold text-teal-600 dark:text-teal-400">v{plan.targetVersion}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {plan.currentRing && (
                        <div className="flex items-center gap-1 text-xs">
                          <span className="text-slate-400">{l('Ring', 'Halka')}:</span>
                          <BranchBoxRingBadge ring={plan.currentRing} size="sm" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlanId(plan.id);
                          setIsPlanDrawerOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        <Eye size={13} />
                        <span>{l('ViewPlanDetail', 'Detay & İlerleme')}</span>
                      </button>
                    </div>
                  </div>

                  {/* İlerleme ve sayaçlar */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs pt-1">
                    <div className="text-slate-500">
                      {l('Assigned', 'Atanan')}: <span className="font-bold text-slate-800 dark:text-slate-200">{plan.progress.assigned}</span>
                    </div>
                    <div className="text-sky-700 dark:text-sky-400">
                      {l('UpdateStatePending', 'Bekliyor')}: <span className="font-bold">{plan.progress.pending}</span>
                    </div>
                    <div className="text-purple-700 dark:text-purple-400">
                      {l('UpdateStateApplying', 'Uygulanıyor')}: <span className="font-bold">{plan.progress.applying}</span>
                    </div>
                    <div className="text-emerald-700 dark:text-emerald-400">
                      {l('UpdateStateHealthy', 'Sağlıklı')}: <span className="font-bold">{plan.progress.healthy}</span>
                    </div>
                    <div className="text-rose-700 dark:text-rose-400">
                      {l('UpdateStateFailed', 'Başarısız')}: <span className="font-bold">{plan.progress.failed}</span>
                    </div>
                  </div>

                  {/* Durduruldu Uyarısı */}
                  {plan.status === BranchBoxRolloutStatus.Halted && plan.haltReason && (
                    <div className="p-2.5 rounded-xl bg-rose-50 text-rose-800 text-xs border border-rose-200 flex items-center gap-2">
                      <AlertOctagon size={14} className="text-rose-600 shrink-0" />
                      <span>{l('HaltReason', 'Durdurma Nedeni')}: {plan.haltReason}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
       * SEKME 2: SÜRÜMLER (RELEASES)
       * ========================================================================= */}
      {activeTab === 'releases' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                  <th className="p-3.5">{l('Version', 'Sürüm')}</th>
                  <th className="p-3.5">{l('Status', 'Durum')}</th>
                  <th className="p-3.5">{l('PackageSize', 'Boyut')}</th>
                  <th className="p-3.5">{l('SigningKeyId', 'İmza Anahtarı')}</th>
                  <th className="p-3.5">{l('RuntimeIdentifier', 'RID / Şema')}</th>
                  <th className="p-3.5">{l('PublishedAt', 'Yayınlanma')}</th>
                  <th className="p-3.5 text-right">{l('Actions', 'İşlemler')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {releases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      {l('NoReleasesFound', 'Henüz yüklenmiş bir sürüm bulunmuyor.')}
                    </td>
                  </tr>
                ) : (
                  releases.map((rel) => (
                    <tr key={rel.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">v{rel.version}</span>
                          {rel.isSecurityRequired && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                              {l('SecurityRequired', 'Güvenlik')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">{rel.packageId}</div>
                      </td>
                      <td className="p-3.5">
                        {rel.status === 1 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {l('Available', 'Kullanılabilir')}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            {l('Withdrawn', 'Geri Çekildi')}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-slate-600 dark:text-slate-400">
                        {(rel.packageSizeBytes / (1024 * 1024)).toFixed(1)} MB
                      </td>
                      <td className="p-3.5 font-mono text-slate-600 dark:text-slate-400">
                        {rel.signingKeyId}
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-400">
                        <div>{rel.runtimeIdentifier}</div>
                        <div className="text-[11px] text-slate-400">v{rel.targetSchemaVersion}</div>
                      </td>
                      <td className="p-3.5 text-slate-500">
                        {new Date(rel.publishedAt || rel.creationTime).toLocaleDateString()}
                      </td>
                      <td className="p-3.5 text-right">
                        {canManageReleases && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleSecurity(rel)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
                            >
                              {rel.isSecurityRequired
                                ? l('RemoveSecurity', 'Zorunluluğu Kaldır')
                                : l('MakeSecurity', 'Güvenlik Zorunlu Yap')}
                            </button>
                            {rel.status === 1 && (
                              <button
                                type="button"
                                onClick={() => handleWithdrawRelease(rel)}
                                className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors font-medium"
                              >
                                {l('Withdraw', 'Geri Çek')}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
       * SEKME 3: UYUM RAPORU (COMPLIANCE)
       * ========================================================================= */}
      {activeTab === 'compliance' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 space-y-1">
            <div className="flex items-center gap-2 font-bold text-xs">
              <ShieldAlert size={16} className="text-amber-600" />
              <span>{l('FleetComplianceTitle', 'Filo Asgari Güvenli Sürüm Uyum Raporu')}</span>
            </div>
            <p className="text-xs">
              {compliance?.minimumSafeVersion
                ? l('ComplianceDescActive', 'Aktif asgari güvenli sürüm: v{ver}. Bu sürümün altındaki kutular otomatik olarak hedeflenir.', { ver: compliance.minimumSafeVersion })
                : l('NoSecurityPolicy', 'Güvenlik zorunlu sürüm bulunmuyor (politika kapalı).')}
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                  <th className="p-3.5">{l('BranchBox', 'Kutu Adı / ID')}</th>
                  <th className="p-3.5">{l('ReportedVersion', 'Raporlanan Sürüm')}</th>
                  <th className="p-3.5">{l('CanSelfUpdate', 'Güncelleme Yeteneği')}</th>
                  <th className="p-3.5">{l('TargetVersion', 'Hedef Sürüm')}</th>
                  <th className="p-3.5">{l('Status', 'Güncelleme Durumu')}</th>
                  <th className="p-3.5">{l('ReportedError', 'Hata')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {nonCompliantBoxes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-emerald-600 dark:text-emerald-400 font-medium">
                      ✓ {l('AllBoxesCompliant', 'Filodaki tüm şube kutuları asgari güvenli sürümle uyumludur.')}
                    </td>
                  </tr>
                ) : (
                  nonCompliantBoxes.map((box) => {
                    const canSelf = Boolean(box.canSelfUpdate ?? box.CanSelfUpdate);
                    return (
                      <tr key={box.branchBoxId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900 dark:text-white">{box.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {box.branchBoxId.substring(0, 13)}...
                          </div>
                        </td>
                        <td className="p-3.5 font-semibold text-rose-600 dark:text-rose-400">
                          {box.reportedVersion ? `v${box.reportedVersion}` : l('Unknown', 'Bilinmiyor')}
                        </td>
                        <td className="p-3.5">
                          {canSelf ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {l('CanSelfUpdate', 'Kendini günceller')}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 w-fit">
                              <AlertTriangle size={12} />
                              <span>{l('ManualInstallRequired', 'Elle kurulmalı (no-agent)')}</span>
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {box.targetVersion ? `v${box.targetVersion}` : '-'}
                          </div>
                          {box.targetSource && (
                            <span className="text-[10px] text-slate-400">
                              Kaynak: {box.targetSource === 3 ? 'Güvenlik' : box.targetSource === 1 ? 'Doğrudan' : 'Plan'}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <BranchBoxSoftwareUpdateStateBadge state={box.reportedState} size="sm" />
                        </td>
                        <td className="p-3.5 font-mono text-[11px] text-rose-600 dark:text-rose-400">
                          {box.reportedErrorCode || '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
       * SEKME 4: DENETİM GÜNLÜĞÜ (AUDIT LOGS)
       * ========================================================================= */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                  <th className="p-3.5">{l('Operation', 'Operasyon')}</th>
                  <th className="p-3.5">{l('Reason', 'Gerekçe')}</th>
                  <th className="p-3.5">{l('Detail', 'Ayrıntı')}</th>
                  <th className="p-3.5">{l('Date', 'Tarih')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      {l('NoAuditLogsFound', 'Kayıtlı denetim izi bulunamadı.')}
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="p-3.5 font-semibold text-slate-900 dark:text-white">
                        #{log.operation}
                      </td>
                      <td className="p-3.5 text-slate-700 dark:text-slate-300">
                        {log.reason || '-'}
                      </td>
                      <td className="p-3.5 text-slate-500 font-mono text-[11px]">
                        {log.detail || '-'}
                      </td>
                      <td className="p-3.5 text-slate-400">
                        {new Date(log.creationTime).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modallar ve Çekmeceler */}
      <UploadReleaseModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          setSuccessMsg(l('ReleaseUploadedSuccess', 'Yeni sürüm paketi yüklendi ve doğrulandı.'));
          void loadData();
        }}
      />

      <CreateRolloutPlanModal
        isOpen={isCreatePlanModalOpen}
        releases={releases}
        tenants={tenants}
        onClose={() => setIsCreatePlanModalOpen(false)}
        onSuccess={() => {
          setSuccessMsg(l('PlanCreatedSuccess', 'Yeni dağıtım planı oluşturuldu.'));
          void loadData();
        }}
      />

      <RolloutPlanDetailDrawer
        isOpen={isPlanDrawerOpen}
        planId={selectedPlanId}
        onClose={() => {
          setIsPlanDrawerOpen(false);
          setSelectedPlanId(null);
        }}
        onRefreshList={loadData}
        onActionRequested={(action, plan) => {
          handlePlanAction(action, plan);
        }}
      />

      <RolloutReasonModal
        isOpen={reasonModalState.isOpen}
        title={reasonModalState.title}
        description={reasonModalState.description}
        confirmLabel={reasonModalState.confirmLabel}
        isDanger={reasonModalState.isDanger}
        isReasonRequired={reasonModalState.isReasonRequired}
        onClose={() => setReasonModalState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={reasonModalState.onConfirm}
      />
    </div>
  );
};

export default HostBranchBoxRolloutPortalView;
