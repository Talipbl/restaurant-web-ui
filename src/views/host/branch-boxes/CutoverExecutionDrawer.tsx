import React, { useState, useEffect } from 'react';
import {
  X,
  Radio,
  Package,
  ShieldCheck,
  AlertTriangle,
  Play,
  RotateCw,
  LockOpen,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  Activity,
  Layers,
  KeyRound,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { HOST_PERMISSIONS } from '../../../auth/hostAuthorization';
import { CopyableIdBadge } from '../../../components/common/CopyableIdBadge';
import {
  hostBranchBoxService,
  type BranchBoxDto,
} from '../../../api/services/devices/hostBranchBoxService';
import type { BranchBoxHealthSummaryDto } from '../../../api/services/devices/branchBoxChannelHealthTypes';
import {
  type CutoverAuthorizationDto,
} from '../../../api/services/sync/cutoverAuthorizationService';
import BranchBoxStatusBadge from '../../admin/branch-boxes/components/BranchBoxStatusBadge';
import BranchBoxChannelStateBadge from '../../admin/branch-boxes/components/BranchBoxChannelStateBadge';
import BranchBoxChannelHealthTable from '../../admin/branch-boxes/components/BranchBoxChannelHealthTable';
import BranchBoxRingBadge from '../rollouts/components/BranchBoxRingBadge';
import BranchBoxSoftwareUpdateStateBadge from '../rollouts/components/BranchBoxSoftwareUpdateStateBadge';
import ChangeRingModal from '../rollouts/components/ChangeRingModal';
import AssignReleaseModal from '../rollouts/components/AssignReleaseModal';
import RolloutReasonModal from '../rollouts/components/RolloutReasonModal';
import {
  branchBoxRolloutService,
  type BranchBoxReleaseDto,
  type BranchBoxDesiredStateDto,
} from '../../../api/services/devices/branchBoxRolloutService';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface CutoverExecutionDrawerProps {
  isOpen: boolean;
  box: BranchBoxDto | null;
  channelHealthSummary?: BranchBoxHealthSummaryDto;
  onClose: () => void;
  onRefresh: () => void;
  onOpenAbortModal: (boxId: string, boxName: string) => void;
  onOpenEmergencyRevokeModal: (box: BranchBoxDto) => void;
  onOpenCompleteRecoveryModal: (box: BranchBoxDto) => void;
}

/**
 * CutoverExecutionDrawer (FED-183)
 *
 * Host tarafı teknik telemetri, durum inceleme ve geçiş yürütme paneli.
 *
 * EN KRİTİK DAVRANIŞ:
 * Kiracının geçerli bir onayı (CutoverAuthorizationDto.isOpen === true) yoksa
 * 'Paketi Hazırla (Prepare)' ve 'Aktive Et (Activate)' butonları KESİNLİKLE KİLİTLİDİR.
 * Üzerine gelindiğinde veya altında "Kiracı onayı bulunmuyor" gerekçesi yazılır.
 */
export const CutoverExecutionDrawer: React.FC<CutoverExecutionDrawerProps> = ({
  isOpen,
  box,
  channelHealthSummary,
  onClose,
  onRefresh,
  onOpenAbortModal,
  onOpenEmergencyRevokeModal,
  onOpenCompleteRecoveryModal,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canPreparePermission = isGranted(HOST_PERMISSIONS.branchBoxes.prepare);
  const canActivatePermission = isGranted(HOST_PERMISSIONS.branchBoxes.activate);
  const canAbortPermission = isGranted(HOST_PERMISSIONS.branchBoxes.abortCutover);
  const canEmergencyRevoke = isGranted(HOST_PERMISSIONS.branchBoxes.emergencyRevoke);
  const canCompleteRecovery = isGranted(HOST_PERMISSIONS.branchBoxes.completeRecovery);
  const canAssignBoxes = isGranted(HOST_PERMISSIONS.branchBoxRollouts.assignBoxes);

  const [auth, setAuth] = useState<CutoverAuthorizationDto | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [healthSummary, setHealthSummary] = useState<BranchBoxHealthSummaryDto | null>(channelHealthSummary || null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [desiredState, setDesiredState] = useState<BranchBoxDesiredStateDto | null>(null);
  const [loadingDesiredState, setLoadingDesiredState] = useState(false);
  const [isRingModalOpen, setIsRingModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [releases, setReleases] = useState<BranchBoxReleaseDto[]>([]);
  const [isExecutingAction, setIsExecutingAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Kiracı onay durumunu ve kanal sağlığını çek
  useEffect(() => {
    if (!isOpen || !box) {
      setAuth(null);
      setHealthSummary(null);
      setErrorMsg(null);
      setSuccessMsg(null);
      return;
    }

    if (channelHealthSummary) {
      setHealthSummary(channelHealthSummary);
    }

    let isMounted = true;
    const fetchAuth = async () => {
      setLoadingAuth(true);
      try {
        const activeAuth = await hostBranchBoxService.getOpenCutoverAuthorization(box.id);
        if (isMounted) setAuth(activeAuth);
      } catch {
        if (isMounted) setAuth(null);
      } finally {
        if (isMounted) setLoadingAuth(false);
      }
    };

    const fetchHealth = async (boxId: string, tenantId?: string | null) => {
      if (typeof hostBranchBoxService.getChannelHealth !== 'function') return;
      setHealthLoading(true);
      try {
        const res = await hostBranchBoxService.getChannelHealth({
          branchBoxId: boxId,
          tenantId: tenantId || undefined,
        });
        if (!res) return;
        const found = res.items.find((i) => i.branchBoxId === boxId) || res.items[0] || null;
        if (isMounted && found) setHealthSummary(found);
      } catch {
        // Fallback
      } finally {
        if (isMounted) setHealthLoading(false);
      }
    };

    const fetchDesiredState = async (boxId: string) => {
      setLoadingDesiredState(true);
      try {
        const ds = await hostBranchBoxService.getDesiredState(boxId);
        if (isMounted) setDesiredState(ds);
      } catch {
        if (isMounted) setDesiredState(null);
      } finally {
        if (isMounted) setLoadingDesiredState(false);
      }
    };

    void fetchAuth();
    void fetchHealth(box.id, box.tenantId);
    void fetchDesiredState(box.id);
    return () => {
      isMounted = false;
    };
  }, [isOpen, box, channelHealthSummary]);

  if (!isOpen || !box) return null;

  // Onay geçerlilik denetimi
  const hasValidTenantApproval = Boolean(auth && auth.isOpen && !auth.revokedAt);

  // Aktarım ilerleme telemetrisi
  const appliedSections = box.bootstrapRunAppliedSectionCount ?? 0;
  const appliedRecords = box.bootstrapRunAppliedRecordCount ?? 0;
  const currentSection = box.bootstrapRunCurrentSectionName;
  const isReady = box.status === 'Ready';
  const isActive = box.status === 'Active';
  const isFailed = box.status === 'Failed';
  const isRecoveryRequired = box.status === 'RecoveryRequired';

  // Buton kontrol kuralları
  const canPrepare = hasValidTenantApproval && canPreparePermission && (box.status === 'Enrolled' || box.status === 'Failed');
  const canRegenerate = hasValidTenantApproval && canPreparePermission && (isFailed || box.status === 'Syncing');
  const canActivate = hasValidTenantApproval && canActivatePermission && isReady;

  const handlePrepare = async () => {
    setIsExecutingAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await hostBranchBoxService.prepareBootstrap(box.id);
      setSuccessMsg(l('PrepareSuccess', 'Geçiş paketi hazırlandı ve aktarım başlatıldı.'));
      onRefresh();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToPrepare', 'Paket hazırlama işlemi başarısız.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsExecutingAction(false);
    }
  };

  const handleRegenerate = async () => {
    setIsExecutingAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await hostBranchBoxService.prepareBootstrap(box.id);
      setSuccessMsg(l('RegenerateSuccess', 'Mevcut onay üzerinden yeni aktarım paketi üretildi.'));
      onRefresh();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToRegenerate', 'Yeniden paket üretimi başarısız.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsExecutingAction(false);
    }
  };

  const handleActivate = async () => {
    setIsExecutingAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await hostBranchBoxService.activate(box.id);
      setSuccessMsg(l('ActivateSuccess', 'Şube kutusu aktive edildi. Şube satış otoritesi kutuya devredildi.'));
      onRefresh();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToActivate', 'Aktivasyon işlemi başarısız.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsExecutingAction(false);
    }
  };

  const handleOpenAssignModal = async () => {
    setIsAssignModalOpen(true);
    if (releases.length === 0) {
      try {
        const rels = await branchBoxRolloutService.getReleases();
        setReleases(rels || []);
      } catch {
        // ignore
      }
    }
  };

  const handleClearDesiredState = async (reason: string) => {
    await hostBranchBoxService.clearDesiredState(box.id, reason);
    setSuccessMsg(l('DesiredStateCleared', 'Kutunun hedef sürümü temizlendi.'));
    setDesiredState(null);
    onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 shadow-2xl flex flex-col h-full border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-200">
        {/* Drawer Başlık */}
        <div className="px-6 py-4.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Radio size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{box.name}</span>
                <BranchBoxStatusBadge status={box.status} size="sm" />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {box.organizationUnitName || box.organizationUnitId} &bull; {box.tenantName || l('Tenant', 'Kiracı')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        {/* İçerik */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 p-3 text-xs text-rose-700 dark:text-rose-400">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 p-3 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Sistem Kimlik Bilgileri (FED-186) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 space-y-3" data-testid="cutover-system-identifiers">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <KeyRound size={14} className="text-teal-600 dark:text-teal-400" />
              <span>{l('SystemIdentifiers', 'Sistem Kimlik Bilgileri')}</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 shadow-2xs">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                  {l('BoxId', 'Kutu ID')}
                </span>
                <CopyableIdBadge id={box.id} showFull className="w-full justify-between" />
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>{l('TenantId', 'Kiracı ID')}</span>
                  {box.tenantName && (
                    <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[130px]" title={box.tenantName}>
                      {box.tenantName}
                    </span>
                  )}
                </div>
                {box.tenantId ? (
                  <CopyableIdBadge id={box.tenantId} showFull className="w-full justify-between" />
                ) : (
                  <span className="text-xs text-slate-400">-</span>
                )}
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 shadow-2xs">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>{l('OrganizationUnitId', 'Şube (OU) ID')}</span>
                  {box.organizationUnitName && (
                    <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[130px]" title={box.organizationUnitName}>
                      {box.organizationUnitName}
                    </span>
                  )}
                </div>
                {box.organizationUnitId ? (
                  <CopyableIdBadge id={box.organizationUnitId} showFull className="w-full justify-between" />
                ) : (
                  <span className="text-xs text-slate-400">-</span>
                )}
              </div>
            </div>
          </div>

          {/* 1. Kiracı Geçiş Onayı Kartı (EN KRİTİK BLOK) */}
          <div
            className={`rounded-2xl border p-4.5 space-y-3 ${
              hasValidTenantApproval
                ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                : 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {hasValidTenantApproval ? (
                  <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400" />
                )}
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {l('TenantCutoverApprovalStatus', 'Kiracı Geçiş Onayı Durumu')}
                </h4>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  hasValidTenantApproval
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/50 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/50 dark:text-amber-300'
                }`}
              >
                {loadingAuth
                  ? l('Checking', 'Kontrol ediliyor...')
                  : hasValidTenantApproval
                  ? l('ApprovedByTenant', 'Kiracı Onayı Geçerli')
                  : l('ApprovalMissing', 'Onay Yok / Süresi Dolmuş')}
              </span>
            </div>

            {hasValidTenantApproval && auth ? (
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-emerald-100 dark:border-emerald-900/40">
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('ApprovedAt', 'Onay Tarihi')}:</span>
                  <span className="font-semibold">{new Date(auth.approvedAt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('ExpiresAt', 'Geçerlilik Bitişi')}:</span>
                  <span className="font-semibold">{new Date(auth.expiresAt).toLocaleString()}</span>
                </div>
                {auth.boundPackageId && (
                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[11px]">{l('BoundPackageId', 'Bağlı Paket')}:</span>
                    <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{auth.boundPackageId}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                {l(
                  'NoApprovalWarningHost',
                  'Kiracı şube müdürü tarafından verilmiş geçerli bir onay bulunmuyor. Mimari gereği kiracı onayı olmadan Host geçiş adımlarını (paket hazırlama, aktivasyon) başlatamaz.'
                )}
              </p>
            )}
          </div>

          {/* 2. Teknik Telemetri & Heartbeat İlerlemesi */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {l('TechnicalTelemetry', 'Teknik Telemetri & Donanım Durumu')}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3">
                <span className="text-[11px] text-slate-400 block">{l('HeartbeatStatus', 'Bağlantı')}</span>
                <span className={`text-xs font-bold ${box.isOnline ? 'text-emerald-500' : 'text-slate-400'}`}>
                  {box.isOnline ? l('Online', 'Çevrimiçi') : l('Offline', 'Çevrimdışı')}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3">
                <span className="text-[11px] text-slate-400 block">{l('PendingQueue', 'Kuyruk Derinliği')}</span>
                <span className="text-xs font-bold font-mono text-slate-700 dark:text-slate-200">
                  {box.pendingCommandCount ?? 0} {l('ItemUnit', 'adet')}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3">
                <span className="text-[11px] text-slate-400 block">{l('CutoverLock', 'Şube Kilidi')}</span>
                <span className={`text-xs font-bold ${box.isCutoverLocked ? 'text-rose-500' : 'text-emerald-500'}`}>
                  {box.isCutoverLocked ? l('Locked', 'Kilitli') : l('Unlocked', 'Açık')}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3">
                <span className="text-[11px] text-slate-400 block">{l('TimeDrift', 'Saat Sağlığı')}</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {box.timeDriftSeconds != null ? `${box.timeDriftSeconds}s` : l('Synced', 'Senkron')}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Aktarım İlerlemesi (Sync Progress) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package size={18} className="text-sky-500" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {l('BootstrapProgress', 'Veri Aktarım İlerlemesi (Bootstrap Run)')}
                </h4>
              </div>
              {box.bootstrapRunStatus && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {box.bootstrapRunStatus}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">{l('AppliedSections', 'Uygulanan Bölümler')}:</span>
                <span className="font-bold text-slate-700 dark:text-slate-200">{appliedSections} bölüm</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">{l('AppliedRecords', 'Uygulanan Kayıtlar')}:</span>
                <span className="font-bold font-mono text-slate-700 dark:text-slate-200">{appliedRecords.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">{l('CurrentSection', 'İşlenen Bölüm')}:</span>
                <span className="font-semibold text-sky-600 dark:text-sky-400">{currentSection || '—'}</span>
              </div>
            </div>

            {box.bootstrapRunLastAppliedAt && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>{l('LastProgressAt', 'Son İlerleme Zamanı')}:</span>
                <span className="font-semibold">{new Date(box.bootstrapRunLastAppliedAt).toLocaleTimeString()}</span>
              </div>
            )}

            {isFailed && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-400 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={15} />
                  <span>{l('BootstrapFailed', 'Aktarım Başarısız Oldu')}</span>
                </div>
                <p>
                  {box.bootstrapRunFailureCode
                    ? `${l('ErrorCode', 'Hata Kodu')}: ${box.bootstrapRunFailureCode}`
                    : l('BootstrapFailedGeneric', 'Paket aktarımı sırasında bir hata oluştu. Yeniden paket üretebilirsiniz.')}
                </p>
              </div>
            )}
          </div>

          {/* 4. Kanal Sağlığı (REST-330 / FED-184) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Activity size={14} className="text-teal-500" />
                <span>{l('BranchBoxChannelHealthTitle', 'Kanal Sağlığı ve Senkronizasyon Durumu')}</span>
              </h4>
              {healthSummary && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{l('WorstState', 'Genel Durum')}:</span>
                  <BranchBoxChannelStateBadge state={healthSummary.worstState} size="sm" />
                </div>
              )}
            </div>

            {healthLoading && !healthSummary ? (
              <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
            ) : (
              <BranchBoxChannelHealthTable
                boxId={box.id}
                boxName={box.name}
                channels={healthSummary?.channels || []}
                isHost={true}
              />
            )}
          </div>

          {/* 5. Filo Yazılım & Kademeli Dağıtım (REST-331 / FED-185) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Layers size={14} className="text-teal-500" />
                <span>{l('HostBranchBoxRolloutsTitle', 'Filo Yazılım Dağıtımı')}</span>
              </h4>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">{l('Ring', 'Halka')}:</span>
                <BranchBoxRingBadge
                  ring={box.ring}
                  size="sm"
                  interactive={canAssignBoxes}
                  onClick={() => {
                    if (canAssignBoxes) setIsRingModalOpen(true);
                  }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('ReportedVersion', 'Raporlanan Sürüm')}:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {box.reportedVersion ? `v${box.reportedVersion}` : box.version ? `v${box.version}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('TargetVersion', 'Hedef Sürüm')}:</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400">
                    {desiredState?.targetVersion ? `v${desiredState.targetVersion}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('Status', 'Durum')}:</span>
                  <BranchBoxSoftwareUpdateStateBadge state={desiredState?.reportedState} size="sm" />
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">{l('TargetSource', 'Hedef Kaynağı')}:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {desiredState?.source === 3
                      ? l('Security', 'Güvenlik')
                      : desiredState?.source === 1
                      ? l('Direct', 'Doğrudan')
                      : desiredState?.source === 2
                      ? l('Rollout', 'Plan')
                      : '—'}
                  </span>
                </div>
              </div>

              {desiredState?.reportedErrorCode && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">
                  <span className="font-bold">{l('ReportedError', 'Hata')}:</span> {desiredState.reportedErrorCode}
                </div>
              )}

              {canAssignBoxes && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => void handleOpenAssignModal()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-2xs transition-colors"
                  >
                    <Layers size={13} />
                    <span>{l('AssignRelease', 'Sürüm Ata')}</span>
                  </button>
                  {desiredState?.releaseId && (
                    <button
                      type="button"
                      onClick={() => setIsClearModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold transition-colors"
                    >
                      <span>{l('ClearDesiredState', 'Hedefi Temizle')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 6. Geçiş Eylemleri (Prepare / Regenerate / Activate / Abort) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {l('CutoverActions', 'Geçiş Yürütme İşlemleri')}
              </h4>
            </div>

            {/* Bilgilendirici İpucu / Durum Açıklaması */}
            {!canPrepare && !canActivate && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 text-amber-500 mt-0.5" />
                <div className="space-y-0.5">
                  {!hasValidTenantApproval ? (
                    <p className="font-semibold text-amber-700 dark:text-amber-400">
                      {l('TenantApprovalRequiredMsg', 'İşlemlerin başlatılabilmesi için kiracının geçiş onayı vermesi gerekir.')}
                    </p>
                  ) : box.status === 'Pending' ? (
                    <p>
                      {l('PendingBoxMsg', 'Cihaz "Kurulum Bekliyor" durumundadır. Cihaza kurulum tokenı girilip bağlantı ("Bağlandı / Enrolled") sağlandıktan sonra paket hazırlama adımı aktifleşecektir.')}
                    </p>
                  ) : box.status === 'Syncing' ? (
                    <p>
                      {l('SyncingBoxMsg', 'Veri aktarımı devam ediyor. Aktarım tamamlandığında ("Hazır / Ready") aktivasyon butonu aktifleşecektir.')}
                    </p>
                  ) : (
                    <p>
                      {l('ActionDisabledHint', 'Mevcut cihaz durumunda yürütülebilecek bir geçiş adımı bulunmamaktadır.')}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Paketi Hazırla */}
              <button
                type="button"
                onClick={handlePrepare}
                disabled={!canPrepare || isExecutingAction}
                title={
                  !hasValidTenantApproval
                    ? l('ApprovalRequiredToPrepare', 'Kiracı onayı olmadan paket hazırlanamaz.')
                    : box.status === 'Pending'
                    ? l('PendingCannotPrepare', 'Cihaz bağlanmadan paket hazırlanamaz.')
                    : undefined
                }
                className="flex items-center justify-center gap-2 p-3 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isExecutingAction ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                <span>{l('PrepareCutover', '1. Paketi Hazırla & Başlat')}</span>
              </button>

              {/* Yeniden Paket Üret */}
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={!canRegenerate || isExecutingAction}
                title={!hasValidTenantApproval ? l('ApprovalRequiredToRegenerate', 'Kiracı onayı olmadan paket üretilemez.') : undefined}
                className="flex items-center justify-center gap-2 p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isExecutingAction ? <Loader2 size={16} className="animate-spin" /> : <RotateCw size={16} />}
                <span>{l('RegeneratePackage', 'Yeniden Paket Üret')}</span>
              </button>

              {/* Aktive Et */}
              <button
                type="button"
                onClick={handleActivate}
                disabled={!canActivate || isExecutingAction}
                title={
                  !hasValidTenantApproval
                    ? l('ApprovalRequiredToActivate', 'Kiracı onayı olmadan aktive edilemez.')
                    : !isReady
                    ? l('NotReadyToActivate', 'Aktarım tamamlanmadan aktive edilemez.')
                    : undefined
                }
                className="flex items-center justify-center gap-2 p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isExecutingAction ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                <span>{l('ActivateCutover', '2. Şubeyi Aktive Et')}</span>
              </button>

              {/* Geçişi İptal Et (Abort) */}
              <button
                type="button"
                onClick={() => onOpenAbortModal(box.id, box.name)}
                disabled={!box.isCutoverLocked || !canAbortPermission}
                className="flex items-center justify-center gap-2 p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <LockOpen size={16} />
                <span>{l('AbortCutover', 'Geçişi İptal Et (Kilidi Aç)')}</span>
              </button>
            </div>
          </div>

          {/* 5. Acil Müdahale & Kurtarma (Emergency Revoke & Recovery) */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              {l('EmergencyAndRecoveryOperations', 'Acil Müdahale & Kurtarma')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Acil İptal */}
              {isActive && canEmergencyRevoke && (
                <button
                  type="button"
                  onClick={() => onOpenEmergencyRevokeModal(box)}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl border border-rose-500 bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors shadow-xs"
                >
                  <ShieldAlert size={16} />
                  <span>{l('EmergencyRevokeAction', 'Aktif Yetkiyi Acil İptal Et')}</span>
                </button>
              )}

              {/* Kurtarmayı Tamamla */}
              {isRecoveryRequired && canCompleteRecovery && (
                <button
                  type="button"
                  onClick={() => onOpenCompleteRecoveryModal(box)}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl border border-purple-500 bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 transition-colors shadow-xs"
                >
                  <CheckCircle2 size={16} />
                  <span>{l('CompleteRecoveryAction', 'Kurtarmayı Onayla & Tamamla')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <ChangeRingModal
        isOpen={isRingModalOpen}
        box={box}
        onClose={() => setIsRingModalOpen(false)}
        onSuccess={() => {
          onRefresh();
          setIsRingModalOpen(false);
        }}
      />

      <AssignReleaseModal
        isOpen={isAssignModalOpen}
        box={box}
        releases={releases}
        onClose={() => setIsAssignModalOpen(false)}
        onSuccess={(newState) => {
          setDesiredState(newState);
          onRefresh();
          setIsAssignModalOpen(false);
        }}
      />

      <RolloutReasonModal
        isOpen={isClearModalOpen}
        title={l('ClearDesiredState', 'Hedefi Temizle')}
        description={l(
          'ClearDesiredStateDesc',
          'Kutunun yazılım hedefi kaldırılır ve kutu kurulu sürümünde kalır. Zorunlu gerekçe girilmelidir.'
        )}
        confirmLabel={l('Clear', 'Temizle')}
        isDanger={true}
        isReasonRequired={true}
        onClose={() => setIsClearModalOpen(false)}
        onConfirm={handleClearDesiredState}
      />
    </div>
  );
};

export default CutoverExecutionDrawer;
