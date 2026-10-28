import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  HardDrive,
  Plus,
  RefreshCw,
  Search,
  FileDown,
  Play,
  Radio,
  Layers,
  Package,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { HOST_PERMISSIONS } from '../../../auth/hostAuthorization';
import PageHeader from '../../../components/common/PageHeader';
import DataTable, { type Column } from '../../../components/common/DataTable';
import {
  hostBranchBoxService,
  type BranchBoxDto,
} from '../../../api/services/devices/hostBranchBoxService';
import { tenantManagementService, type TenantDto, getTenantDisplayName } from '../../../api/services/tenant/tenantManagementService';
import { CopyableIdBadge } from '../../../components/common/CopyableIdBadge';
import BranchBoxStatusBadge from '../../admin/branch-boxes/components/BranchBoxStatusBadge';
import BranchBoxChannelStateBadge from '../../admin/branch-boxes/components/BranchBoxChannelStateBadge';
import type { BranchBoxHealthSummaryDto } from '../../../api/services/devices/branchBoxChannelHealthTypes';
import {
  branchBoxRolloutService,
  type BranchBoxReleaseDto,
} from '../../../api/services/devices/branchBoxRolloutService';
import BranchBoxRingBadge from '../rollouts/components/BranchBoxRingBadge';
import ChangeRingModal from '../rollouts/components/ChangeRingModal';
import AssignReleaseModal from '../rollouts/components/AssignReleaseModal';
import { RegisterBranchBoxModal } from './RegisterBranchBoxModal';
import { CutoverExecutionDrawer } from './CutoverExecutionDrawer';
import { EmergencyRevokeModal } from './EmergencyRevokeModal';
import { CompleteRecoveryModal } from './CompleteRecoveryModal';
import { InstallPackageModal } from './InstallPackageModal';
import { AbortCutoverModal } from '../../admin/branch-boxes/components/AbortCutoverModal';
import { parseApiError } from '../../../utils/apiErrorHandler';

/**
 * HostBranchBoxPortalView (FED-183)
 *
 * Host Kutu Envanteri, Teknik Telemetri ve Geçişi Yürütme Portalı.
 * Çok kiracılı (multi-tenant) arama/filtreleme desteği, enrollment token üretimi,
 * aktarım izleme ve acil müdahale akışlarını kapsar.
 */
export const HostBranchBoxPortalView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted(HOST_PERMISSIONS.branchBoxes.create);
  const canManageCredentials = isGranted(HOST_PERMISSIONS.branchBoxes.manageCredentials);
  const canAssignBoxes = isGranted(HOST_PERMISSIONS.branchBoxRollouts.assignBoxes);
  const canViewRollouts = isGranted(HOST_PERMISSIONS.branchBoxRollouts.default);
  const navigate = useNavigate();

  const [boxes, setBoxes] = useState<BranchBoxDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Rollout Modals state
  const [ringModalBox, setRingModalBox] = useState<BranchBoxDto | null>(null);
  const [assignModalBox, setAssignModalBox] = useState<BranchBoxDto | null>(null);
  const [releases, setReleases] = useState<BranchBoxReleaseDto[]>([]);
  const [installPackageBox, setInstallPackageBox] = useState<BranchBoxDto | null>(null);

  // Filters
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Drawers state
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [selectedBox, setSelectedBox] = useState<BranchBoxDto | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [abortModalState, setAbortModalState] = useState<{
    isOpen: boolean;
    boxId: string | null;
    boxName?: string;
  }>({
    isOpen: false,
    boxId: null,
  });

  const [emergencyRevokeBox, setEmergencyRevokeBox] = useState<BranchBoxDto | null>(null);
  const [recoveryBox, setRecoveryBox] = useState<BranchBoxDto | null>(null);

  // Channel Health State (REST-330 / FED-184)
  const [channelHealthMap, setChannelHealthMap] = useState<Record<string, BranchBoxHealthSummaryDto>>({});

  const lRef = useRef(l);
  lRef.current = l;

  // Kiracıları yükle (filtreleme için)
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

  // Kutuları yükle
  const loadBoxes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const filter = selectedTenantId !== 'all' ? { tenantId: selectedTenantId } : undefined;
      const channelHealthPromise = typeof hostBranchBoxService.getChannelHealth === 'function'
        ? Promise.resolve(hostBranchBoxService.getChannelHealth(filter)).catch(() => null)
        : Promise.resolve(null);

      const [data, healthRes] = await Promise.all([
        hostBranchBoxService.getList(filter),
        channelHealthPromise,
      ]);
      setBoxes(data || []);
      if (healthRes) {
        const map: Record<string, BranchBoxHealthSummaryDto> = {};
        (healthRes.items || []).forEach((item) => {
          map[item.branchBoxId] = item;
        });
        setChannelHealthMap(map);
      } else {
        setChannelHealthMap({});
      }
    } catch (err: any) {
      const parsed = parseApiError(err, lRef.current('FailedToLoadBranchBoxes', 'Şube kutuları yüklenirken bir hata oluştu.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId]);

  useEffect(() => {
    void loadBoxes();
  }, [loadBoxes]);

  // Kurulum dosyası: kutunun kimliği, bulut adresi ve (Pending ise) tek kullanımlık token.
  const handleDownloadInstallFile = async (box: BranchBoxDto) => {
    setInfoMsg(null);
    try {
      const file = await hostBranchBoxService.downloadInstallFile(box.id);
      setInfoMsg(
        file.enrollmentToken
          ? l(
              'InstallFileDownloadedWithToken',
              'Kurulum dosyası indirildi. Dosyayı kutuda INSTALL.cmd\'nin yanına koyun; içindeki token 24 saat geçerlidir ve önceki dosyaları geçersiz kılar.'
            )
          : l('InstallFileDownloaded', 'Kurulum dosyası indirildi. Dosyayı kutuda INSTALL.cmd\'nin yanına koyun.')
      );
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToDownloadInstallFile', 'Kurulum dosyası indirilemedi.'));
      setErrorMsg(parsed.message);
    }
  };

  // Sürüm atama modalı açma
  const handleOpenAssignModal = async (box: BranchBoxDto) => {
    setAssignModalBox(box);
    if (releases.length === 0) {
      try {
        const rels = await branchBoxRolloutService.getReleases();
        setReleases(rels || []);
      } catch {
        // ignore
      }
    }
  };

  // Kiracı haritası (FED-186: tenantId -> TenantDto hızlı erişim)
  const tenantMap = useMemo(() => {
    const map: Record<string, TenantDto> = {};
    tenants.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [tenants]);

  // Filtrelenmiş liste (FED-186: boxId, tenantId, organizationUnitId arama desteği dahil)
  const filteredBoxes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boxes.filter((box) => {
      const tenantObj = box.tenantId ? tenantMap[box.tenantId] : undefined;
      const resolvedTenantName = (
        box.tenantName ||
        (tenantObj ? getTenantDisplayName(tenantObj) : '') ||
        ''
      ).toLowerCase();

      const matchesSearch =
        q === '' ||
        box.name.toLowerCase().includes(q) ||
        box.id.toLowerCase().includes(q) ||
        (box.organizationUnitName && box.organizationUnitName.toLowerCase().includes(q)) ||
        (box.organizationUnitId && box.organizationUnitId.toLowerCase().includes(q)) ||
        (box.tenantId && box.tenantId.toLowerCase().includes(q)) ||
        resolvedTenantName.includes(q);

      const matchesStatus = statusFilter === 'all' || box.status === statusFilter;
      const matchesTenant = selectedTenantId === 'all' || box.tenantId === selectedTenantId;

      return matchesSearch && matchesStatus && matchesTenant;
    });
  }, [boxes, searchQuery, statusFilter, selectedTenantId, tenantMap]);

  // Çekmeceye aktarılacak zenginleştirilmiş kutu bilgisi (FED-186: tenantName çözümlenmiş)
  const enrichedSelectedBox = useMemo(() => {
    if (!selectedBox) return null;
    const tenantObj = selectedBox.tenantId ? tenantMap[selectedBox.tenantId] : undefined;
    const resolvedTenantName =
      selectedBox.tenantName ||
      (tenantObj ? getTenantDisplayName(tenantObj) : null);
    return {
      ...selectedBox,
      tenantName: resolvedTenantName || selectedBox.tenantName,
    };
  }, [selectedBox, tenantMap]);

  // Tablo kolonları
  const columns: Column<BranchBoxDto>[] = [
    {
      key: 'name',
      header: l('BranchBoxName', 'Kutu Adı'),
      render: (box) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/40 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Radio size={16} />
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="font-bold text-slate-900 dark:text-white text-xs">{box.name}</div>
            <CopyableIdBadge id={box.id} prefix="ID:" />
          </div>
        </div>
      ),
    },
    {
      key: 'tenant',
      header: l('Tenant', 'Kiracı'),
      render: (box) => {
        const tenantObj = box.tenantId ? tenantMap[box.tenantId] : undefined;
        const tenantDisplayName =
          box.tenantName || (tenantObj ? getTenantDisplayName(tenantObj) : null);
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {tenantDisplayName || (box.tenantId ? l('TenantDefault', 'Kiracı') : '-')}
            </span>
            {box.tenantId && <CopyableIdBadge id={box.tenantId} prefix="T-ID:" />}
          </div>
        );
      },
    },
    {
      key: 'organizationUnitName',
      header: l('Branch', 'Şube'),
      render: (box) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {box.organizationUnitName || (box.organizationUnitId ? l('Branch', 'Şube') : '-')}
          </span>
          {box.organizationUnitId && <CopyableIdBadge id={box.organizationUnitId} prefix="OU-ID:" />}
        </div>
      ),
    },
    {
      key: 'status',
      header: l('Status', 'Durum'),
      render: (box) => <BranchBoxStatusBadge status={box.status} size="sm" />,
    },
    {
      key: 'ring',
      header: l('Ring', 'Halka'),
      render: (box) => (
        <BranchBoxRingBadge
          ring={box.ring}
          size="sm"
          interactive={canAssignBoxes}
          onClick={() => {
            if (canAssignBoxes) {
              setRingModalBox(box);
            }
          }}
        />
      ),
    },
    {
      key: 'channelHealth',
      header: l('ChannelHealth', 'Kanal Sağlığı'),
      render: (box) => {
        const summary = channelHealthMap[box.id];
        if (!summary) return <span className="text-slate-400 text-xs">-</span>;
        return <BranchBoxChannelStateBadge state={summary.worstState} size="sm" />;
      },
    },
    {
      key: 'telemetry',
      header: l('Telemetry', 'Telemetri (Bağlantı/Kuyruk)'),
      render: (box) => (
        <div className="text-xs space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${box.isOnline ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
            <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
              {box.isOnline ? l('Online', 'Çevrimiçi') : l('Offline', 'Çevrimdışı')}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {l('Queue', 'Kuyruk')}: {box.pendingCommandCount ?? 0}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: l('Actions', 'İşlemler'),
      align: 'right',
      width: '250px',
      render: (box) => {
        const canDownloadInstallFile = box.status !== 'Revoked';
        return (
          <div className="flex items-center justify-end gap-2">
            {/* Kurulum dosyası (iptal edilmemiş her kutu) */}
            {canDownloadInstallFile && (
              <button
                type="button"
                data-testid="download-install-file"
                onClick={() => void handleDownloadInstallFile(box)}
                title={l('DownloadInstallFile', 'Kurulum Dosyasını İndir')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 transition-colors shadow-2xs cursor-pointer"
              >
                <FileDown size={14} />
                <span>{l('InstallFile', 'Kurulum Dosyası')}</span>
              </button>
            )}

            {/* Kutu kurulum paketi: genel paket + kurulum dosyası, tek zip */}
            {canDownloadInstallFile && canManageCredentials && (
              <button
                type="button"
                data-testid="download-install-package"
                onClick={() => {
                  setInfoMsg(null);
                  setInstallPackageBox(box);
                }}
                title={l('DownloadInstallPackage', 'Kurulum Paketini İndir')}
                className="p-1.5 text-amber-600 hover:text-amber-700 dark:text-amber-300 rounded-xl hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 transition-colors cursor-pointer"
              >
                <Package size={14} />
              </button>
            )}

            {/* Sürüm Ata (Doğrudan Atama) */}
            {canAssignBoxes && (
              <button
                type="button"
                onClick={() => void handleOpenAssignModal(box)}
                title={l('AssignRelease', 'Sürüm Ata')}
                className="p-1.5 text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <Layers size={14} />
              </button>
            )}

            {/* Geçiş & Telemetri İncele */}
            <button
              type="button"
              onClick={() => {
                setSelectedBox(box);
                setIsDrawerOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 dark:hover:bg-teal-900/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/40 transition-colors shadow-2xs cursor-pointer"
            >
              <Play size={14} />
              <span>{l('CutoverDrawerOpen', 'Yönet & İncele')}</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title={l('HostBranchBoxesTitle', 'Host Şube Kutuları (BranchBox) & Geçiş')}
        description={l(
          'HostBranchBoxesSubtitle',
          'Çok kiracılı donanım envanterini denetleyin, kurulum tokenı üretin, aktarım telemetrisini izleyin ve geçişi yürütün.'
        )}
        icon={HardDrive}
        iconColor="text-teal-600 dark:text-teal-400"
        badgeBgClass="bg-teal-500/10"
        badgeBorderClass="border-teal-500/20"
        actions={
          <div className="flex items-center gap-2">
            {canViewRollouts && (
              <button
                type="button"
                onClick={() => void navigate({ to: '/host/branch-box-rollouts' as any })}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors"
              >
                <Layers size={14} className="text-teal-600" />
                <span>{l('GoToRollouts', 'Yazılım Dağıtımı (Rollout)')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadBoxes}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{l('Refresh', 'Yenile')}</span>
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white transition-colors shadow-xs"
              >
                <Plus size={15} />
                <span>{l('RegisterNewBox', 'Yeni Kutu Kaydet')}</span>
              </button>
            )}
          </div>
        }
      />

      {infoMsg && (
        <div
          data-testid="install-file-info"
          className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 p-4 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-3"
        >
          <span>{infoMsg}</span>
          <button type="button" onClick={() => setInfoMsg(null)} className="font-bold underline text-xs">
            {l('Dismiss', 'Kapat')}
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 p-4 text-xs text-rose-700 dark:text-rose-400 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold underline text-xs">
            {l('Dismiss', 'Kapat')}
          </button>
        </div>
      )}

      {/* Filtre Çubuğu */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={l('SearchBranchBoxes', 'Kutu, şube veya kiracı ara...')}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Kiracı Filtresi */}
          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">{l('AllTenants', 'Tüm Kiracılar')}</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {getTenantDisplayName(t)}
              </option>
            ))}
          </select>

          {/* Durum Filtresi */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">{l('AllStatuses', 'Tüm Durumlar')}</option>
            <option value="Pending">{l('BranchBoxStatus_Pending', 'Kurulum Bekliyor')}</option>
            <option value="Enrolled">{l('BranchBoxStatus_Enrolled', 'Bağlandı')}</option>
            <option value="Syncing">{l('BranchBoxStatus_Syncing', 'Aktarım Sürüyor')}</option>
            <option value="Ready">{l('BranchBoxStatus_Ready', 'Hazır')}</option>
            <option value="Active">{l('BranchBoxStatus_Active', 'Aktif')}</option>
            <option value="Failed">{l('BranchBoxStatus_Failed', 'Aktarım Başarısız')}</option>
            <option value="Revoked">{l('BranchBoxStatus_Revoked', 'İptal Edildi')}</option>
            <option value="RecoveryRequired">{l('BranchBoxStatus_RecoveryRequired', 'Kurtarma Gerekli')}</option>
          </select>
        </div>
      </div>

      {/* Tablo */}
      <DataTable
        columns={columns}
        data={filteredBoxes}
        keyExtractor={(box) => box.id}
        loading={loading}
        emptyText={l('NoBranchBoxesFound', 'Kayıtlı BranchBox cihazı bulunamadı.')}
      />

      {/* Modallar ve Çekmeceler */}
      <RegisterBranchBoxModal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        onSuccess={(newBox) => {
          loadBoxes();
          void handleDownloadInstallFile(newBox);
        }}
      />

      <CutoverExecutionDrawer
        isOpen={isDrawerOpen}
        box={enrichedSelectedBox}
        channelHealthSummary={selectedBox ? channelHealthMap[selectedBox.id] : undefined}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedBox(null);
        }}
        onRefresh={() => {
          loadBoxes();
          if (selectedBox) {
            void hostBranchBoxService.get(selectedBox.id).then((fresh) => setSelectedBox(fresh));
          }
        }}
        onOpenAbortModal={(boxId, boxName) => {
          setAbortModalState({ isOpen: true, boxId, boxName });
        }}
        onOpenEmergencyRevokeModal={(box) => {
          setEmergencyRevokeBox(box);
        }}
        onOpenCompleteRecoveryModal={(box) => {
          setRecoveryBox(box);
        }}
      />

      <AbortCutoverModal
        isOpen={abortModalState.isOpen}
        boxId={abortModalState.boxId}
        boxName={abortModalState.boxName}
        onClose={() => setAbortModalState({ isOpen: false, boxId: null })}
        onAbort={async (boxId, reason) => {
          await hostBranchBoxService.abortCutover(boxId, reason);
        }}
        onSuccess={() => {
          loadBoxes();
          if (selectedBox) {
            void hostBranchBoxService.get(selectedBox.id).then((fresh) => setSelectedBox(fresh));
          }
        }}
      />

      <EmergencyRevokeModal
        isOpen={Boolean(emergencyRevokeBox)}
        box={emergencyRevokeBox}
        onClose={() => setEmergencyRevokeBox(null)}
        onSuccess={() => {
          loadBoxes();
          if (selectedBox) {
            void hostBranchBoxService.get(selectedBox.id).then((fresh) => setSelectedBox(fresh));
          }
        }}
      />

      <CompleteRecoveryModal
        isOpen={Boolean(recoveryBox)}
        box={recoveryBox}
        onClose={() => setRecoveryBox(null)}
        onSuccess={() => {
          loadBoxes();
          if (selectedBox) {
            void hostBranchBoxService.get(selectedBox.id).then((fresh) => setSelectedBox(fresh));
          }
        }}
      />

      <ChangeRingModal
        isOpen={Boolean(ringModalBox)}
        box={ringModalBox}
        onClose={() => setRingModalBox(null)}
        onSuccess={(newRing) => {
          setBoxes((prev) =>
            prev.map((b) => (b.id === ringModalBox?.id ? { ...b, ring: newRing } : b))
          );
          setRingModalBox(null);
        }}
      />

      <InstallPackageModal
        isOpen={Boolean(installPackageBox)}
        box={installPackageBox}
        onClose={() => setInstallPackageBox(null)}
        onDownloaded={(message) => setInfoMsg(message)}
      />

      <AssignReleaseModal
        isOpen={Boolean(assignModalBox)}
        box={assignModalBox}
        releases={releases}
        onClose={() => setAssignModalBox(null)}
        onSuccess={() => {
          loadBoxes();
          setAssignModalBox(null);
        }}
      />
    </div>
  );
};

export default HostBranchBoxPortalView;
