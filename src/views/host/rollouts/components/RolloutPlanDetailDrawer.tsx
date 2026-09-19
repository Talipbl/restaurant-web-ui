import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Layers,
  Play,
  FastForward,
  Pause,
  RotateCw,
  XCircle,
  AlertOctagon,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../../context/AbpContext';
import { HOST_PERMISSIONS } from '../../../../auth/hostAuthorization';
import {
  branchBoxRolloutService,
  BranchBoxRing,
  BranchBoxRolloutStatus,
  type BranchBoxRolloutPlanDto,
  type BranchBoxDesiredStateDto,
} from '../../../../api/services/devices/branchBoxRolloutService';
import BranchBoxRingBadge from './BranchBoxRingBadge';
import BranchBoxRolloutStatusBadge from './BranchBoxRolloutStatusBadge';
import BranchBoxSoftwareUpdateStateBadge from './BranchBoxSoftwareUpdateStateBadge';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface RolloutPlanDetailDrawerProps {
  isOpen: boolean;
  planId: string | null;
  onClose: () => void;
  onRefreshList: () => void;
  onActionRequested: (
    action: 'start' | 'advance' | 'pause' | 'resume' | 'cancel',
    plan: BranchBoxRolloutPlanDto
  ) => void;
}

export const RolloutPlanDetailDrawer: React.FC<RolloutPlanDetailDrawerProps> = ({
  isOpen,
  planId,
  onClose,
  onRefreshList,
  onActionRequested,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canManagePlans = isGranted(HOST_PERMISSIONS.branchBoxRollouts.managePlans);

  const [plan, setPlan] = useState<BranchBoxRolloutPlanDto | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [assignments, setAssignments] = useState<BranchBoxDesiredStateDto[]>([]);
  const [totalAssignments, setTotalAssignments] = useState(0);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPlanDetails = useCallback(async () => {
    if (!planId) return;
    setLoadingPlan(true);
    setErrorMsg(null);
    try {
      const data = await branchBoxRolloutService.getPlan(planId);
      setPlan(data);
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToLoadPlan', 'Plan detayları yüklenemedi.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoadingPlan(false);
    }
  }, [planId, l]);

  const loadAssignments = useCallback(async () => {
    if (!planId) return;
    setLoadingAssignments(true);
    try {
      const res = await branchBoxRolloutService.getAssignments(planId, {
        skipCount: (page - 1) * pageSize,
        maxResultCount: pageSize,
      });
      setAssignments(res.items || []);
      setTotalAssignments(res.totalCount || 0);
    } catch {
      setAssignments([]);
    } finally {
      setLoadingAssignments(false);
    }
  }, [planId, page, pageSize]);

  useEffect(() => {
    if (isOpen && planId) {
      void loadPlanDetails();
      void loadAssignments();
    } else {
      setPlan(null);
      setAssignments([]);
      setPage(1);
      setErrorMsg(null);
    }
  }, [isOpen, planId, loadPlanDetails, loadAssignments]);

  if (!isOpen) return null;

  const totalPages = Math.ceil(totalAssignments / pageSize);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 shadow-2xl flex flex-col h-full border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-300">
        {/* Çekmece Başlığı */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Layers size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {plan?.name || l('PlanDetails', 'Plan Detayları')}
                </h2>
                {plan && <BranchBoxRolloutStatusBadge status={plan.status} size="sm" />}
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {l('TargetVersion', 'Hedef Sürüm')}: v{plan?.targetVersion || '-'} | ID: {planId?.substring(0, 8)}...
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadPlanDetails();
                void loadAssignments();
                onRefreshList();
              }}
              title={l('Refresh', 'Yenile')}
              className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <RotateCw size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Gövde */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loadingPlan && !plan ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 size={32} className="animate-spin text-teal-600" />
              <span className="text-xs">{l('Loading', 'Yükleniyor...')}</span>
            </div>
          ) : plan ? (
            <>
              {/* Durduruldu Uyarısı (Eşik aşımı) */}
              {plan.status === BranchBoxRolloutStatus.Halted && (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <AlertOctagon size={16} className="text-rose-600" />
                    <span>{l('PlanHaltedWarning', 'Plan Eşik Aşımı Sebebiyle Otomatik Durduruldu')}</span>
                  </div>
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    {l('HaltReason', 'Durdurma Nedeni')}: {plan.haltReason || l('ThresholdExceeded', 'Başarısızlık eşiği aşıldı.')}
                  </p>
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                    {l('HaltResumeNote', 'Başlamamış kutuların hedefi geri çekildi. İnceleme tamamlandıktan sonra zorunlu gerekçe ile "Sürdür" işlemi yapılabilir.')}
                  </p>
                </div>
              )}

              {/* Halka İlerlemesi (Canary -> Early -> General) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {l('RingProgression', 'Kademeli Halka Dağıtım İlerlemesi')}
                  </span>
                  <span className="text-xs text-slate-500">
                    {l('FailureThreshold', 'Eşik')}: %{plan.failureThresholdPercent}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { ring: BranchBoxRing.Canary, label: l('RingCanary', 'Kanarya (Canary)') },
                    { ring: BranchBoxRing.Early, label: l('RingEarly', 'Erken (Early)') },
                    { ring: BranchBoxRing.General, label: l('RingGeneral', 'Genel (General)') },
                  ].map((step) => {
                    const isCurrent = plan.currentRing === step.ring;
                    const isPassed = plan.currentRing && plan.currentRing > step.ring;
                    return (
                      <div
                        key={step.ring}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          isCurrent
                            ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/30 font-bold shadow-xs'
                            : isPassed
                            ? 'border-slate-300 bg-slate-100/60 dark:bg-slate-800/40 text-slate-500'
                            : 'border-slate-200 dark:border-slate-800 opacity-60'
                        }`}
                      >
                        <div className="text-[11px] uppercase tracking-wider mb-1">
                          {step.label}
                        </div>
                        <div className="flex justify-center">
                          <BranchBoxRingBadge ring={step.ring} size="sm" />
                        </div>
                        {isCurrent && (
                          <div className="mt-2 text-[10px] text-teal-600 dark:text-teal-400 font-semibold">
                            ● {l('ActiveRing', 'Aktif Halka')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* İlerleme Sayaçları */}
              <div className="grid grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-center">
                  <div className="text-[11px] text-slate-500">{l('Assigned', 'Atanan')}</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {plan.progress.assigned}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-900/40 text-center">
                  <div className="text-[11px] text-sky-700 dark:text-sky-300">{l('UpdateStatePending', 'Bekliyor')}</div>
                  <div className="text-lg font-bold text-sky-800 dark:text-sky-200 mt-0.5">
                    {plan.progress.pending}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/40 text-center">
                  <div className="text-[11px] text-purple-700 dark:text-purple-300">{l('UpdateStateApplying', 'Uygulanıyor')}</div>
                  <div className="text-lg font-bold text-purple-800 dark:text-purple-200 mt-0.5">
                    {plan.progress.applying}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 text-center">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">{l('UpdateStateHealthy', 'Sağlıklı')}</div>
                  <div className="text-lg font-bold text-emerald-800 dark:text-emerald-200 mt-0.5">
                    {plan.progress.healthy}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 text-center">
                  <div className="text-[11px] text-rose-700 dark:text-rose-300">{l('UpdateStateFailed', 'Başarısız')}</div>
                  <div className="text-lg font-bold text-rose-800 dark:text-rose-200 mt-0.5">
                    {plan.progress.failed}
                  </div>
                </div>
              </div>

              {/* Son Halka Açılışında Atlananlar (Materialization Breakdown) */}
              {plan.progress.lastMaterialization && (
                <div className="p-4 rounded-2xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                    <Info size={16} />
                    <span>{l('LastMaterialization', 'Son Halka Açılışı Dökümü')}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div className="bg-white/80 dark:bg-slate-800/80 p-2 rounded-lg border border-amber-100 dark:border-amber-900/30">
                      <div className="text-slate-500 text-[11px]">{l('SkippedAlreadyCurrent', 'Zaten Güncel')}</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {plan.progress.lastMaterialization.alreadyCurrent}
                      </div>
                    </div>
                    <div className="bg-white/80 dark:bg-slate-800/80 p-2 rounded-lg border border-amber-100 dark:border-amber-900/30">
                      <div className="text-slate-500 text-[11px]">{l('SkippedDirect', 'Doğrudan Atamalı')}</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {plan.progress.lastMaterialization.skippedDirect}
                      </div>
                    </div>
                    <div className="bg-white/80 dark:bg-slate-800/80 p-2 rounded-lg border border-amber-100 dark:border-amber-900/30">
                      <div className="text-slate-500 text-[11px]">{l('SkippedIncompatible', 'Uyumsuz')}</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {plan.progress.lastMaterialization.skippedIncompatible}
                      </div>
                    </div>
                    <div className="bg-white/80 dark:bg-slate-800/80 p-2 rounded-lg border border-amber-100 dark:border-amber-900/30">
                      <div className="text-slate-500 text-[11px]">{l('SkippedNoAgent', 'Elle Kurulmalı')}</div>
                      <div className="font-bold text-rose-600 dark:text-rose-400">
                        {plan.progress.lastMaterialization.skippedNoAgent}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Plan Eylem Butonları */}
              {canManagePlans && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {/* Başlat (Draft iken) */}
                  {plan.status === BranchBoxRolloutStatus.Draft && (
                    <button
                      type="button"
                      onClick={() => onActionRequested('start', plan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Play size={14} />
                      <span>{l('StartRollout', 'Planı Başlat (Kanarya)')}</span>
                    </button>
                  )}

                  {/* İlerlet (Running iken ve henüz son halkada değilse) */}
                  {plan.status === BranchBoxRolloutStatus.Running &&
                    plan.currentRing !== BranchBoxRing.General && (
                      <button
                        type="button"
                        onClick={() => onActionRequested('advance', plan)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <FastForward size={14} />
                        <span>{l('AdvanceRollout', 'Sonraki Halkaya İlerlet')}</span>
                      </button>
                    )}

                  {/* Duraklat (Running iken) */}
                  {plan.status === BranchBoxRolloutStatus.Running && (
                    <button
                      type="button"
                      onClick={() => onActionRequested('pause', plan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Pause size={14} />
                      <span>{l('PauseRollout', 'Duraklat')}</span>
                    </button>
                  )}

                  {/* Sürdür (Paused veya Halted iken) */}
                  {(plan.status === BranchBoxRolloutStatus.Paused ||
                    plan.status === BranchBoxRolloutStatus.Halted) && (
                    <button
                      type="button"
                      onClick={() => onActionRequested('resume', plan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <Play size={14} />
                      <span>{l('ResumeRollout', 'Sürdür (Gerekçe ile)')}</span>
                    </button>
                  )}

                  {/* İptal Et */}
                  {(plan.status === BranchBoxRolloutStatus.Running ||
                    plan.status === BranchBoxRolloutStatus.Paused ||
                    plan.status === BranchBoxRolloutStatus.Halted) && (
                    <button
                      type="button"
                      onClick={() => onActionRequested('cancel', plan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <XCircle size={14} />
                      <span>{l('CancelRollout', 'Planı İptal Et')}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Kutu Atamaları Tablosu */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    {l('BoxAssignments', 'Kutu Atamaları')} ({totalAssignments})
                  </h3>
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1 text-xs">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="px-2 text-slate-500">
                        {page} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>

                {loadingAssignments ? (
                  <div className="py-8 flex justify-center">
                    <Loader2 size={24} className="animate-spin text-teal-600" />
                  </div>
                ) : assignments.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {l('NoAssignmentsFound', 'Bu plan için henüz bir kutu ataması oluşmadı.')}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                          <th className="p-2.5">{l('BranchBox', 'Kutu ID')}</th>
                          <th className="p-2.5">{l('Sequence', 'Teslimat Sırası')}</th>
                          <th className="p-2.5">{l('TargetVersion', 'Hedef Sürüm')}</th>
                          <th className="p-2.5">{l('Status', 'Durum')}</th>
                          <th className="p-2.5">{l('ReportedError', 'Hata')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {assignments.map((item) => (
                          <tr key={item.branchBoxId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                            <td className="p-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {item.branchBoxId.substring(0, 13)}...
                            </td>
                            <td className="p-2.5 font-mono text-slate-500">
                              #{item.sequence}
                            </td>
                            <td className="p-2.5 font-semibold text-slate-900 dark:text-white">
                              v{item.targetVersion || '-'}
                            </td>
                            <td className="p-2.5">
                              <BranchBoxSoftwareUpdateStateBadge state={item.reportedState} size="sm" />
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-rose-600 dark:text-rose-400">
                              {item.reportedErrorCode || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default RolloutPlanDetailDrawer;
