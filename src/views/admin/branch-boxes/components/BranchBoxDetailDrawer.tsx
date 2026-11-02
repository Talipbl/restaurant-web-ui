import React, { useEffect, useState } from 'react';
import {
  HardDrive,
  CheckCircle2,
  Layers,
  History,
  Lock,
  LockOpen,
  Undo2,
  ShieldCheck,
  Radio,
  Activity,
  Info,
  KeyRound,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import { Drawer } from '../../../../components/common/Drawer';
import { CopyableIdBadge } from '../../../../components/common/CopyableIdBadge';
import {
  branchBoxService,
  type BranchBoxDto,
  type BranchBoxHealthSummaryDto,
} from '../../../../api/services/devices/branchBoxService';
import {
  cutoverAuthorizationService,
  type CutoverAuthorizationDto,
  type BootstrapCutoverReadinessDto,
} from '../../../../api/services/sync/cutoverAuthorizationService';
import BranchBoxStatusBadge from './BranchBoxStatusBadge';
import BranchBoxChannelStateBadge from './BranchBoxChannelStateBadge';
import BranchBoxChannelHealthTable from './BranchBoxChannelHealthTable';
import CutoverReadinessCard from './CutoverReadinessCard';
import TerminalAddressPanel from './TerminalAddressPanel';

interface BranchBoxDetailDrawerProps {
  isOpen: boolean;
  box: BranchBoxDto | null;
  onClose: () => void;
  canApprove?: boolean;
  canRevoke?: boolean;
  canAbort?: boolean;
  onOpenApproveModal: (box: BranchBoxDto) => void;
  onOpenRevokeModal: (authId: string, boxName?: string) => void;
  onOpenAbortModal: (boxId: string, boxName?: string) => void;
  onApprovalChanged?: () => void;
  channelHealthSummary?: BranchBoxHealthSummaryDto;
  channelHealthEnabled?: boolean;
}

export const BranchBoxDetailDrawer: React.FC<BranchBoxDetailDrawerProps> = ({
  isOpen,
  box,
  onClose,
  canApprove = false,
  canRevoke = false,
  canAbort = false,
  onOpenApproveModal,
  onOpenRevokeModal,
  onOpenAbortModal,
  channelHealthSummary,
  channelHealthEnabled,
}) => {
  const { l } = useLocalization();
  const [openAuth, setOpenAuth] = useState<CutoverAuthorizationDto | null>(null);
  const [authHistory, setAuthHistory] = useState<CutoverAuthorizationDto[]>([]);
  const [readiness, setReadiness] = useState<BootstrapCutoverReadinessDto | null>(null);
  const [healthSummary, setHealthSummary] = useState<BranchBoxHealthSummaryDto | null>(channelHealthSummary || null);
  const [healthEnabled, setHealthEnabled] = useState<boolean>(channelHealthEnabled ?? true);
  const [loading, setLoading] = useState(false);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [healthLoading, setHealthLoading] = useState(false);

  const fetchDetails = async (boxId: string) => {
    setLoading(true);
    try {
      const [open, list] = await Promise.all([
        cutoverAuthorizationService.getOpenForBox(boxId).catch(() => null),
        cutoverAuthorizationService.getListForBox(boxId).catch(() => []),
      ]);
      setOpenAuth(open);
      setAuthHistory(list);
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  };

  const fetchReadiness = async (boxId: string) => {
    setReadinessLoading(true);
    try {
      const data = await cutoverAuthorizationService.getReadiness(boxId);
      setReadiness(data);
    } catch {
      // Backend may not have readiness on tenant endpoint yet; fallback to null
      setReadiness(null);
    } finally {
      setReadinessLoading(false);
    }
  };

  const fetchHealth = async (boxId: string) => {
    if (typeof branchBoxService.getChannelHealth !== 'function') return;
    setHealthLoading(true);
    try {
      const res = await branchBoxService.getChannelHealth({ branchBoxId: boxId });
      if (!res) return;
      setHealthEnabled(Boolean(res.isEnabled));
      const found = res.items.find((i) => i.branchBoxId === boxId) || res.items[0] || null;
      if (found) {
        setHealthSummary(found);
      }
    } catch {
      // Fallback to prop or null
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && box?.id) {
      if (channelHealthSummary) {
        setHealthSummary(channelHealthSummary);
      }
      if (channelHealthEnabled !== undefined) {
        setHealthEnabled(channelHealthEnabled);
      }
      fetchDetails(box.id);
      fetchReadiness(box.id);
      fetchHealth(box.id);
    } else {
      setOpenAuth(null);
      setAuthHistory([]);
      setReadiness(null);
      setHealthSummary(null);
    }
  }, [isOpen, box?.id, channelHealthSummary, channelHealthEnabled]);

  if (!box) return null;

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return dateStr;
    }
  };

  const isSyncing = box.status === 'Syncing';
  const isFailed = box.status === 'Failed';
  const isReady = box.status === 'Ready';
  const isActive = box.status === 'Active';

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('BranchBoxDetails', 'Şube Kutusu & Geçiş Detayları')}
      subtitle={box.organizationUnitName ? `${box.organizationUnitName} • ${box.name}` : box.name}
      icon={HardDrive}
      widthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Sistem Kimlik Bilgileri (FED-186) */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3" data-testid="detail-system-identifiers">
          <div className="flex items-center gap-2">
            <KeyRound size={14} className="text-teal-600 dark:text-teal-400" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {l('SystemIdentifiers', 'Sistem Kimlik Bilgileri')}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                {l('BoxId', 'Kutu ID')}
              </span>
              <CopyableIdBadge id={box.id} showFull className="w-full justify-between" />
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>{l('OrganizationUnitId', 'Şube (OU) ID')}</span>
                {box.organizationUnitName && (
                  <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[140px]" title={box.organizationUnitName}>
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

        {/* 1. Operational Overview Card */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {l('OperationalSummary', 'Operasyonel Özet')}
            </span>
            <div className="flex items-center gap-2">
              {box.isOnline ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  <Radio size={10} className="text-emerald-500" />
                  {l('BranchBoxOnline', 'Çevrimiçi')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                  <Radio size={10} />
                  {l('BranchBoxOffline', 'Çevrimdışı')}
                </span>
              )}
              <BranchBoxStatusBadge status={box.status} size="sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {l('BranchBoxLastStateChange', 'Son Durum Değişikliği')}
              </span>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {formatDate(box.bootstrapStateChangedAt)}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {l('BranchBoxCutoverLocked', 'Geçiş Kilidi')}
              </span>
              <div className="flex items-center gap-1 font-semibold">
                {box.isCutoverLocked ? (
                  <span className="text-amber-600 flex items-center gap-1">
                    <Lock size={12} />
                    {l('Kilitli', 'Kilitli')}
                  </span>
                ) : (
                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                    <LockOpen size={12} />
                    {l('Serbest', 'Açık / Satışta')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Recovery Required Alert */}
          {box.isRecoveryRequired && (
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs text-purple-900 dark:text-purple-200">
              <span className="font-bold">{l('BranchBoxStatus_RecoveryRequired', 'Kurtarma Gerekli')}:</span>{' '}
              {box.recoveryReason || l('AcilIptalSonrasi', 'Acil iptal sonrasında şube kurtarma bekliyor. Bulut yazması kapalı.')}
            </div>
          )}
        </div>

        {/* 2. Transfer / Progress Monitoring */}
        {(isSyncing || isFailed || isReady || isActive) && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers size={14} />
              <span>{l('CutoverProgress', 'Aktarım İlerlemesi')}</span>
            </h4>

            {isSyncing && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40">
                    <span className="text-[11px] text-amber-800 dark:text-amber-400">
                      {l('AppliedSections', 'Uygulanan Bölümler')}
                    </span>
                    <div className="text-base font-bold text-amber-900 dark:text-amber-200 mt-0.5">
                      {box.bootstrapRunAppliedSectionCount}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40">
                    <span className="text-[11px] text-amber-800 dark:text-amber-400">
                      {l('AppliedRecords', 'Uygulanan Kayıt Sayısı')}
                    </span>
                    <div className="text-base font-bold text-amber-900 dark:text-amber-200 mt-0.5">
                      {box.bootstrapRunAppliedRecordCount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {box.bootstrapRunCurrentSectionName && (
                  <div className="text-xs flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>{l('CurrentSection', 'İşlenen Bölüm')}:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                      {box.bootstrapRunCurrentSectionName}
                    </span>
                  </div>
                )}

                {box.bootstrapRunLastAppliedAt && (
                  <div className="text-xs flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>{l('LastProgressAt', 'Son İlerleme Zamanı')}:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {formatDate(box.bootstrapRunLastAppliedAt)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {isFailed && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 space-y-2">
                <p className="leading-relaxed">
                  {l(
                    'SyncFailedMessage',
                    'Veri aktarımı sırasında bir sorun oluştu. Sistem yöneticisi (Host) yeni bir aktarım paketi hazırlayacaktır. Gerekirse dükkânınızı tekrar satışa açmak için \'Geçişi İptal Et\' butonunu kullanabilirsiniz.'
                  )}
                </p>
                {(box.bootstrapFailureCode || box.bootstrapRunFailureCode) && (
                  <div className="font-mono text-[11px] text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-900/50 px-2 py-1 rounded inline-block">
                    {box.bootstrapFailureCode || box.bootstrapRunFailureCode}
                  </div>
                )}
              </div>
            )}

            {isReady && (
              <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/50 text-xs text-teal-900 dark:text-teal-200">
                <p className="leading-relaxed">
                  {l(
                    'SyncReadyMessage',
                    'Şubenin tüm verileri başarıyla kutuya aktarıldı ve doğrulandı. Şube kutusu aktivasyon için hazır durumdadır. Geçiş host ekibi tarafından tamamlanacaktır.'
                  )}
                </p>
              </div>
            )}

            {isActive && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>
                  {l('BranchActiveMessage', 'Şubenin yazma otoritesi BranchBox üzerindedir. Satış yerelde kesintisiz çalışmaktadır.')}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. Cutover Readiness Card */}
        {readiness && (
          <CutoverReadinessCard
            readiness={readiness}
            loading={readinessLoading}
            onRefresh={() => fetchReadiness(box.id)}
            canApprove={canApprove}
            hasOpenApproval={Boolean(openAuth)}
            onApproveClick={() => onOpenApproveModal(box)}
          />
        )}

        {/* Terminal adresi ve QR kodu */}
        <TerminalAddressPanel addresses={box.terminalAddresses} />

        {/* 4. Channel Health Section (REST-330 / FED-184) */}
        {!healthEnabled ? (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2.5">
            <Info size={16} className="text-slate-400 shrink-0" />
            <span>
              {l(
                'ChannelHealthNotEnabledTenant',
                'Şube kutusu kanal sağlığı izleme özelliği bu kiracı için henüz aktif edilmemiştir.'
              )}
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity size={15} className="text-sky-600 dark:text-sky-400" />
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
                isHost={false}
              />
            )}
          </div>
        )}

        {/* 5. Active Approval Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>{l('ActiveApproval', 'Geçerli Geçiş Onayı')}</span>
          </h4>

          {loading ? (
            <div className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
          ) : openAuth ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">{l('ApprovedAt', 'Onay Zamanı')}:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatDate(openAuth.approvedAt)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{l('ExpiresAt', 'Son Geçerlilik')}:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatDate(openAuth.expiresAt)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{l('BoundToPackage', 'Aktarım Paketi')}:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {openAuth.boundPackageId ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">
                        {l('BoundToPackage', 'Bağlandı')}
                      </span>
                    ) : (
                      <span className="text-slate-500 text-[11px]">
                        {l('NotBoundYet', 'Henüz Pakete Bağlanmadı')}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Action Buttons for Open Approval */}
              <div className="flex items-center gap-2">
                {/* Before package bound: can revoke */}
                {!openAuth.boundPackageId && canRevoke && (
                  <button
                    type="button"
                    onClick={() => onOpenRevokeModal(openAuth.id, box.name)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors"
                  >
                    <Undo2 size={13} />
                    <span>{l('RevokeCutoverApproval', 'Onayı Geri Al')}</span>
                  </button>
                )}

                {/* After package bound or if box is cutover locked: can abort */}
                {(openAuth.boundPackageId || box.isCutoverLocked) && canAbort && (
                  <button
                    type="button"
                    onClick={() => onOpenAbortModal(box.id, box.name)}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 transition-colors"
                  >
                    <LockOpen size={13} />
                    <span>{l('AbortCutover', 'Geçişi İptal Et')}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {l('NoActiveApproval', 'Bu kutu için verilmiş aktif bir geçiş onayı bulunmamaktadır.')}
              </p>

              {canApprove && (
                <button
                  type="button"
                  onClick={() => onOpenApproveModal(box)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <ShieldCheck size={14} />
                  <span>{l('ApproveCutover', 'Geçişi Onayla')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 5. Approval History */}
        {authHistory.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <History size={13} />
              <span>{l('ApprovalHistory', 'Geçmiş Onaylar')}</span>
            </h4>
            <div className="space-y-2">
              {authHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/20 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {formatDate(item.approvedAt)}
                    </span>
                    {item.consumedAt ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {l('Consumed', 'Kullanıldı')}
                      </span>
                    ) : item.revokedAt ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                        {l('GeriAlindi', 'Geri Alındı')}
                      </span>
                    ) : item.isOpen ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                        {l('Acik', 'Açık')}
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {l('SuresiDoldu', 'Süresi Doldu')}
                      </span>
                    )}
                  </div>
                  {item.revokeReason && (
                    <p className="text-[11px] text-slate-500 italic">
                      {l('Gerekce', 'Gerekçe')}: {item.revokeReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default BranchBoxDetailDrawer;
