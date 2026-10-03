import React, { useState, useEffect, useMemo } from 'react';
import {
  HardDrive,
  RefreshCw,
  Search,
  Filter,
  ShieldCheck,
  Lock,
  LockOpen,
  Radio,
  Eye,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { PageHeader } from '../../../components/common/PageHeader';
import { CopyableIdBadge } from '../../../components/common/CopyableIdBadge';
import {
  branchBoxService,
  type BranchBoxDto,
} from '../../../api/services/devices/branchBoxService';
import type { CutoverAuthorizationDto } from '../../../api/services/sync/cutoverAuthorizationService';
import { parseApiError } from '../../../utils/apiErrorHandler';
import BranchBoxStatusBadge from './components/BranchBoxStatusBadge';
import BranchBoxChannelStateBadge from './components/BranchBoxChannelStateBadge';
import type { BranchBoxHealthSummaryDto } from '../../../api/services/devices/branchBoxChannelHealthTypes';
import BranchBoxDetailDrawer from './components/BranchBoxDetailDrawer';
import CutoverApprovalModal from './components/CutoverApprovalModal';
import CutoverRevokeModal from './components/CutoverRevokeModal';
import AbortCutoverModal from './components/AbortCutoverModal';

export const BranchBoxPortalView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canView = isGranted('Devices.BranchBoxes');
  const canApprove = isGranted('Devices.BranchBoxes.ApproveCutover');
  const canRevoke = isGranted('Devices.BranchBoxes.RevokeCutoverApproval');
  const canAbort = isGranted('Devices.BranchBoxes.AbortCutover');

  const [boxes, setBoxes] = useState<BranchBoxDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Selected Box for Drawer & Modals
  const [selectedBox, setSelectedBox] = useState<BranchBoxDto | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Modals state
  const [approvalModalBox, setApprovalModalBox] = useState<BranchBoxDto | null>(null);
  const [revokeModalState, setRevokeModalState] = useState<{ isOpen: boolean; authId: string | null; boxName?: string }>({
    isOpen: false,
    authId: null,
  });
  const [abortModalState, setAbortModalState] = useState<{ isOpen: boolean; boxId: string | null; boxName?: string }>({
    isOpen: false,
    boxId: null,
  });

  // Channel Health State (REST-330 / FED-184)
  const [channelHealthMap, setChannelHealthMap] = useState<Record<string, BranchBoxHealthSummaryDto>>({});
  const [channelHealthEnabled, setChannelHealthEnabled] = useState<boolean>(false);

  const lRef = React.useRef(l);
  lRef.current = l;

  const loadBoxes = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const channelHealthPromise = typeof branchBoxService.getChannelHealth === 'function'
        ? Promise.resolve(branchBoxService.getChannelHealth()).catch(() => null)
        : Promise.resolve(null);

      const [data, healthRes] = await Promise.all([
        branchBoxService.getList(),
        channelHealthPromise,
      ]);
      setBoxes(data || []);
      if (healthRes) {
        setChannelHealthEnabled(Boolean(healthRes.isEnabled));
        const map: Record<string, BranchBoxHealthSummaryDto> = {};
        (healthRes.items || []).forEach((item) => {
          map[item.branchBoxId] = item;
        });
        setChannelHealthMap(map);
      } else {
        setChannelHealthEnabled(false);
        setChannelHealthMap({});
      }
    } catch (err: any) {
      const parsed = parseApiError(err, lRef.current('FailedToLoadBranchBoxes', 'Şube kutuları yüklenirken bir hata oluştu.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoxes();
  }, [loadBoxes]);

  const handleOpenDetail = (box: BranchBoxDto) => {
    setSelectedBox(box);
    setIsDrawerOpen(true);
  };

  const handleOpenApprove = (box: BranchBoxDto) => {
    setApprovalModalBox(box);
  };

  const handleOpenRevoke = (authId: string, boxName?: string) => {
    setRevokeModalState({ isOpen: true, authId, boxName });
  };

  const handleOpenAbort = (boxId: string, boxName?: string) => {
    setAbortModalState({ isOpen: true, boxId, boxName });
  };

  const handleApprovalSuccess = (_auth: CutoverAuthorizationDto) => {
    loadBoxes();
  };

  const handleRevokeSuccess = () => {
    loadBoxes();
  };

  const handleAbortSuccess = () => {
    loadBoxes();
  };

  // Filtered boxes (FED-186: boxId & organizationUnitId arama desteği dahil)
  const filteredBoxes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boxes.filter((box) => {
      const matchesSearch =
        q === '' ||
        box.name.toLowerCase().includes(q) ||
        box.id.toLowerCase().includes(q) ||
        (box.organizationUnitName && box.organizationUnitName.toLowerCase().includes(q)) ||
        (box.organizationUnitId && box.organizationUnitId.toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'all' || box.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [boxes, searchQuery, statusFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = boxes.length;
    const active = boxes.filter((b) => b.status === 'Active').length;
    const syncing = boxes.filter((b) => b.status === 'Syncing').length;
    const ready = boxes.filter((b) => b.status === 'Ready').length;
    const locked = boxes.filter((b) => b.isCutoverLocked).length;
    return { total, active, syncing, ready, locked };
  }, [boxes]);

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return dateStr;
    }
  };

  if (!canView) {
    return (
      <div className="p-8 text-center text-slate-500">
        <p>{l('UnauthorizedAccess', 'Bu sayfayı görüntülemek için yetkiniz bulunmamaktadır.')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="branch-box-portal-view">
      {/* Page Header */}
      <PageHeader
        title={l('BranchBoxesPortalTitle', 'Şube Kutuları ve Geçiş Yönetimi')}
        description={l(
          'BranchBoxesPortalDescription',
          'Şubenizin BranchBox cihaz durumlarını izleyin, veri aktarım hazırlığını denetleyin ve geçiş onaylarını yönetin.'
        )}
        icon={HardDrive}
        actions={
          <button
            type="button"
            onClick={loadBoxes}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs transition-colors flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>{l('Refresh', 'Yenile')}</span>
          </button>
        }
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{l('TotalBranchBoxes', 'Toplam Şube Kutusu')}</span>
            <HardDrive size={16} />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5">{stats.total}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
            <span className="text-xs font-medium">{l('ActiveBranchBoxes', 'Aktif Şube Kutusu')}</span>
            <CheckCircle2 size={16} />
          </div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1.5">{stats.active}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
            <span className="text-xs font-medium">{l('SyncingBranchBoxes', 'Aktarım Sürecinde')}</span>
            <Layers size={16} />
          </div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1.5">{stats.syncing}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{l('BranchBoxCutoverLocked', 'Kilitli Şubeler')}</span>
            <Lock size={16} className={stats.locked > 0 ? 'text-amber-600' : ''} />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5">{stats.locked}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={l('SearchBranchBoxPlaceholder', 'Kutu adı veya şube ile ara...')}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-slate-600"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter size={15} className="text-slate-400 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="all">{l('AllStatuses', 'Tüm Durumlar')}</option>
            <option value="Pending">{l('BranchBoxStatus_Pending', 'Kurulum Bekliyor')}</option>
            <option value="Enrolled">{l('BranchBoxStatus_Enrolled', 'Bağlandı')}</option>
            <option value="Syncing">{l('BranchBoxStatus_Syncing', 'Aktarım Sürüyor')}</option>
            <option value="Ready">{l('BranchBoxStatus_Ready', 'Hazır')}</option>
            <option value="Active">{l('BranchBoxStatus_Active', 'Aktif')}</option>
            <option value="Failed">{l('BranchBoxStatus_Failed', 'Aktarım Başarısız')}</option>
            <option value="RecoveryRequired">{l('BranchBoxStatus_RecoveryRequired', 'Kurtarma Gerekli')}</option>
          </select>
        </div>
      </div>

      {/* Error Notice */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Boxes List / Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filteredBoxes.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs space-y-2">
          <HardDrive size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {l('NoBranchBoxesFound', 'Erişebildiğiniz şubelerde kayıtlı bir şube kutusu bulunamadı.')}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {l('NoBranchBoxesFoundDesc', 'Kutular teknik kurulum ekibi (Host) tarafından açılır ve yetkilendirilir.')}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                <tr>
                  <th className="px-5 py-3.5">{l('BranchBoxName', 'Kutu Adı')}</th>
                  <th className="px-5 py-3.5">{l('BranchBoxBranch', 'Şube')}</th>
                  <th className="px-5 py-3.5">{l('BranchBoxStatus', 'Durum')}</th>
                  {channelHealthEnabled && (
                    <th className="px-5 py-3.5">{l('ChannelHealth', 'Kanal Sağlığı')}</th>
                  )}
                  <th className="px-5 py-3.5">{l('BranchBoxOnlineStatus', 'Bağlantı')}</th>
                  <th className="px-5 py-3.5">{l('BranchBoxLastStateChange', 'Son Durum Değişikliği')}</th>
                  <th className="px-5 py-3.5">{l('BranchBoxCutoverLocked', 'Geçiş Kilidi')}</th>
                  <th className="px-5 py-3.5 text-right">{l('BranchBoxActions', 'İşlemler')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBoxes.map((box) => (
                  <tr
                    key={box.id}
                    data-testid={`box-row-${box.id}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <HardDrive size={15} className="text-slate-400 shrink-0" />
                        <div className="flex flex-col gap-0.5">
                          <span className="font-bold text-slate-900 dark:text-white">{box.name}</span>
                          <CopyableIdBadge id={box.id} prefix="ID:" />
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {box.organizationUnitName || (box.organizationUnitId ? l('Branch', 'Şube') : '-')}
                        </span>
                        {box.organizationUnitId && (
                          <CopyableIdBadge id={box.organizationUnitId} prefix="OU-ID:" />
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <BranchBoxStatusBadge status={box.status} size="sm" />
                    </td>

                    {channelHealthEnabled && (
                      <td className="px-5 py-4" data-testid={`box-channel-health-${box.id}`}>
                        {channelHealthMap[box.id] ? (
                          <BranchBoxChannelStateBadge
                            state={channelHealthMap[box.id].worstState}
                            size="sm"
                          />
                        ) : (
                          <span className="text-slate-400 text-xs">-</span>
                        )}
                      </td>
                    )}

                    <td className="px-5 py-4">
                      {box.isOnline ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <Radio size={12} className="text-emerald-500" />
                          <span>{l('BranchBoxOnline', 'Çevrimiçi')}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <Radio size={12} />
                          <span>{l('BranchBoxOffline', 'Çevrimdışı')}</span>
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-600 dark:text-slate-400">
                      {formatDate(box.bootstrapStateChangedAt)}
                    </td>

                    <td className="px-5 py-4">
                      {box.isCutoverLocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                          <Lock size={11} />
                          <span>{l('Kilitli', 'Kilitli')}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <LockOpen size={11} />
                          <span>{l('Serbest', 'Serbest')}</span>
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Quick Cutover Approval Button if box is Enrolled and not locked */}
                        {canApprove && box.status === 'Enrolled' && !box.isCutoverLocked && (
                          <button
                            type="button"
                            onClick={() => handleOpenApprove(box)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60 font-semibold text-xs transition-colors flex items-center gap-1 border border-emerald-200 dark:border-emerald-800"
                          >
                            <ShieldCheck size={13} />
                            <span>{l('ApproveCutover', 'Onayla')}</span>
                          </button>
                        )}

                        {/* Quick Abort Button if box is locked */}
                        {canAbort && box.isCutoverLocked && (
                          <button
                            type="button"
                            onClick={() => handleOpenAbort(box.id, box.name)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/60 font-semibold text-xs transition-colors flex items-center gap-1 border border-rose-200 dark:border-rose-800"
                          >
                            <LockOpen size={13} />
                            <span>{l('AbortCutover', 'İptal Et')}</span>
                          </button>
                        )}

                        {/* Details Drawer Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(box)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1.5"
                        >
                          <Eye size={13} />
                          <span>{l('BranchBoxDetailsAndApproval', 'Detay & Onay')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Drawer */}
      <BranchBoxDetailDrawer
        isOpen={isDrawerOpen}
        box={selectedBox}
        channelHealthSummary={selectedBox ? channelHealthMap[selectedBox.id] : undefined}
        channelHealthEnabled={channelHealthEnabled}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedBox(null);
        }}
        canApprove={canApprove}
        canRevoke={canRevoke}
        canAbort={canAbort}
        onOpenApproveModal={handleOpenApprove}
        onOpenRevokeModal={handleOpenRevoke}
        onOpenAbortModal={handleOpenAbort}
        onApprovalChanged={loadBoxes}
      />

      {/* Approval Modal */}
      <CutoverApprovalModal
        isOpen={Boolean(approvalModalBox)}
        box={approvalModalBox}
        onClose={() => setApprovalModalBox(null)}
        onSuccess={handleApprovalSuccess}
      />

      {/* Revoke Modal */}
      <CutoverRevokeModal
        isOpen={revokeModalState.isOpen}
        authId={revokeModalState.authId}
        boxName={revokeModalState.boxName}
        onClose={() => setRevokeModalState({ isOpen: false, authId: null })}
        onSuccess={handleRevokeSuccess}
      />

      {/* Abort Cutover Modal */}
      <AbortCutoverModal
        isOpen={abortModalState.isOpen}
        boxId={abortModalState.boxId}
        boxName={abortModalState.boxName}
        onClose={() => setAbortModalState({ isOpen: false, boxId: null })}
        onSuccess={handleAbortSuccess}
      />
    </div>
  );
};

export default BranchBoxPortalView;
