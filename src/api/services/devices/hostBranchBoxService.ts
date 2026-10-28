import apiClient from '../../apiClient';
import {
  normalizeBranchBoxStatus,
  type BranchBoxDto,
  type BranchBoxListFilterInput,
  type RegisterBranchBoxDto,
  type BranchBoxEnrollmentTokenDto,
  type EmergencyRevokeBranchBoxDto,
  type CompleteRecoveryBranchBoxDto,
} from './branchBoxService';
import type { BootstrapCutoverReadinessDto, CutoverAuthorizationDto } from '../sync/cutoverAuthorizationService';

export { normalizeBranchBoxStatus };
export type {
  BranchBoxDto,
  BranchBoxListFilterInput,
  RegisterBranchBoxDto,
  BranchBoxEnrollmentTokenDto,
  EmergencyRevokeBranchBoxDto,
  CompleteRecoveryBranchBoxDto,
};

export interface HostBranchBoxSecretDto {
  boxId: string;
  secret: string;
  expiresAt?: string | null;
}

export interface BranchBoxOrganizationUnitLookupDto {
  id: string;
  displayName: string;
  code?: string | null;
  parentId?: string | null;
}

export interface BranchBoxInstallFileDto {
  formatVersion: number;
  tenantId?: string | null;
  organizationUnitId: string;
  boxId: string;
  boxName: string;
  cloudBaseUrl: string;
  enrollmentToken?: string | null;
  enrollmentTokenExpiresAt?: string | null;
  issuedAt: string;
}

/** Kutu kurulum paketinde seçilebilen sürüm: geri çekilmemiş ve kurulum paketi var. */
export interface BranchBoxInstallableReleaseDto {
  id: string;
  version: string;
  publishedAt: string;
}

/** Geçişi başlatın yürüttüğü adım: 1 = paket hazırlandı, 2 = aktive edildi. */
export interface StartCutoverResultDto {
  step: number;
  packageId?: string | null;
}

/** Kurulum betiğinin paket klasöründe aradığı ad. */
export const INSTALL_FILE_NAME = 'branchbox-install.json';

export interface BranchBoxLifecycleAuditLogDto {
  id: string;
  branchBoxId: string;
  organizationUnitId: string;
  operation: number;
  isSuccessful: boolean;
  failureCode?: string | null;
  reason?: string | null;
  actorSide: number;
  cutoverAuthorizationId?: string | null;
  bootstrapPackageId?: string | null;
  creationTime: string;
  creatorId?: string | null;
}

const HOST_BRANCH_BOXES_ENDPOINT = '/host/devices/branch-boxes';
const HOST_BOOTSTRAP_ENDPOINT = '/host/sync/bootstrap';
const HOST_CUTOVER_AUTH_ENDPOINT = '/host/sync/cutover-authorizations';

/**
 * hostBranchBoxService (REST-322 / FED-183)
 *
 * Host tarafı şube kutusu uçları.
 * Backend: HostBranchBoxController (/api/host/devices/branch-boxes)
 *         ve HostBranchBootstrapController (/api/host/sync/bootstrap)
 */
export const hostBranchBoxService = {
  async getList(filter?: BranchBoxListFilterInput): Promise<BranchBoxDto[]> {
    const { data } = await apiClient.get<BranchBoxDto[]>(HOST_BRANCH_BOXES_ENDPOINT, {
      params: filter,
    });
    return (data || []).map((box) => ({
      ...box,
      status: normalizeBranchBoxStatus(box.status),
    }));
  },

  async get(id: string): Promise<BranchBoxDto> {
    const { data } = await apiClient.get<BranchBoxDto>(`${HOST_BRANCH_BOXES_ENDPOINT}/${id}`);
    return {
      ...data,
      status: normalizeBranchBoxStatus(data.status),
    };
  },

  async getOpenCutoverAuthorization(boxId: string): Promise<CutoverAuthorizationDto | null> {
    const { data } = await apiClient.get<CutoverAuthorizationDto | null>(
      `${HOST_CUTOVER_AUTH_ENDPOINT}/by-box/${boxId}/open`
    );
    return data;
  },

  /**
   * Kutu kaydında seçilebilecek şubeler. Kiracının kendi OU ucu `__tenant` başlığıyla
   * çağrılamaz: host kullanıcısının kiracısı başlığı ezer ve host'un (boş) listesi döner.
   */
  async getTenantOrganizationUnits(tenantId: string): Promise<BranchBoxOrganizationUnitLookupDto[]> {
    const { data } = await apiClient.get<BranchBoxOrganizationUnitLookupDto[]>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/tenants/${tenantId}/organization-units`
    );
    return data || [];
  },

  async create(input: RegisterBranchBoxDto): Promise<BranchBoxDto> {
    const { data } = await apiClient.post<BranchBoxDto>(HOST_BRANCH_BOXES_ENDPOINT, input);
    return data;
  },

  async update(id: string, input: { name: string }): Promise<BranchBoxDto> {
    const { data } = await apiClient.put<BranchBoxDto>(`${HOST_BRANCH_BOXES_ENDPOINT}/${id}`, input);
    return data;
  },

  /**
   * Kurulum dosyasını alır ve tarayıcıya indirtir. Kutu Pending ise her indirme yeni token üretir
   * ve öncekini geçersiz kılar.
   */
  async downloadInstallFile(boxId: string): Promise<BranchBoxInstallFileDto> {
    const { data } = await apiClient.post<BranchBoxInstallFileDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/install-file`
    );
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = INSTALL_FILE_NAME;
    link.click();
    URL.revokeObjectURL(url);
    return data;
  },

  /** Kutu kurulum paketinde seçilebilen sürümler; en yeni yayın başta. */
  async getInstallableReleases(): Promise<BranchBoxInstallableReleaseDto[]> {
    const { data } = await apiClient.get<BranchBoxInstallableReleaseDto[]>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/install-package/releases`
    );
    return data;
  },

  /**
   * Kutu kurulum paketini (zip) indirtir. Kutu Pending ise içindeki kurulum dosyası yeni token taşır
   * ve öncekini geçersiz kılar. Dosya adı sunucunun verdiği addır (kutu adı + sürüm).
   */
  async downloadInstallPackage(boxId: string, releaseId: string): Promise<void> {
    const response = await apiClient.post<Blob>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/install-package`,
      { releaseId },
      { responseType: 'blob' }
    );
    const disposition = String(response.headers['content-disposition'] ?? '');
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = match ? decodeURIComponent(match[1]) : 'BranchBox-Installer.zip';
    link.click();
    URL.revokeObjectURL(url);
  },

  async rotateCredential(boxId: string): Promise<HostBranchBoxSecretDto> {
    const { data } = await apiClient.post<HostBranchBoxSecretDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/rotate-credential`
    );
    return data;
  },

  async revoke(boxId: string, input: { reason: string }): Promise<BranchBoxDto> {
    const { data } = await apiClient.post<BranchBoxDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/revoke`,
      input
    );
    return data;
  },

  async getReadiness(boxId: string): Promise<BootstrapCutoverReadinessDto> {
    const { data } = await apiClient.get<BootstrapCutoverReadinessDto>(`${HOST_BOOTSTRAP_ENDPOINT}/readiness/${boxId}`);
    return data;
  },

  /** Kutunun durumuna göre paketi hazırlar (Enrolled/Failed) ya da aktivasyonu yeniden dener (Ready). */
  async startCutover(boxId: string): Promise<StartCutoverResultDto> {
    const { data } = await apiClient.post<StartCutoverResultDto>(`${HOST_BOOTSTRAP_ENDPOINT}/start-cutover`, {
      boxId,
    });
    return data;
  },

  async abortCutover(boxId: string, reason: string): Promise<void> {
    await apiClient.post(`${HOST_BOOTSTRAP_ENDPOINT}/abort-cutover`, { boxId, reason });
  },

  async emergencyRevoke(boxId: string, input: EmergencyRevokeBranchBoxDto): Promise<BranchBoxDto> {
    const { data } = await apiClient.post<BranchBoxDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/emergency-revoke`,
      input
    );
    return data;
  },

  async completeRecovery(boxId: string, input: CompleteRecoveryBranchBoxDto): Promise<BranchBoxDto> {
    const { data } = await apiClient.post<BranchBoxDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/complete-recovery`,
      input
    );
    return data;
  },

  async getLifecycleAuditLogs(boxId: string): Promise<BranchBoxLifecycleAuditLogDto[]> {
    const { data } = await apiClient.get<BranchBoxLifecycleAuditLogDto[]>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/lifecycle-audit-logs`
    );
    return data;
  },

  /**
   * bkz. REST-330 - host tarafı şube kutusu kanal sağlığı listesi (kiracı filtresi destekli).
   */
  async getChannelHealth(
    filter?: import('./branchBoxChannelHealthTypes').GetHostBranchBoxChannelHealthListInput
  ): Promise<import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthListResultDto> {
    const { data } = await apiClient.get<import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthListResultDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/channel-health`,
      { params: filter }
    );
    return data;
  },

  /**
   * bkz. REST-330 - host tarafı kutunun kanal sağlık geçmişi.
   */
  async getChannelHealthHistory(
    boxId: string,
    filter?: import('./branchBoxChannelHealthTypes').GetBranchBoxChannelHealthHistoryInput
  ): Promise<{ totalCount: number; items: import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthHistoryDto[] }> {
    const { data } = await apiClient.get<{ totalCount: number; items: import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthHistoryDto[] }>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/channel-health/history`,
      { params: filter }
    );
    return data;
  },

  /**
   * bkz. REST-331 - kutunun hedef durumunu (desired-state) çeker.
   */
  async getDesiredState(
    boxId: string
  ): Promise<import('./branchBoxRolloutTypes').BranchBoxDesiredStateDto | null> {
    const { data } = await apiClient.get<import('./branchBoxRolloutTypes').BranchBoxDesiredStateDto | null>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state`
    );
    return data;
  },

  /**
   * bkz. REST-331 - kutuya doğrudan sürüm hedefler.
   */
  async assignRelease(
    boxId: string,
    input: import('./branchBoxRolloutTypes').AssignBranchBoxReleaseInput
  ): Promise<import('./branchBoxRolloutTypes').BranchBoxDesiredStateDto> {
    const { data } = await apiClient.put<import('./branchBoxRolloutTypes').BranchBoxDesiredStateDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state`,
      input
    );
    return data;
  },

  /**
   * bkz. REST-331 - kutunun hedef durumunu temizler.
   */
  async clearDesiredState(boxId: string, reason: string): Promise<void> {
    await apiClient.post(`${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state/clear`, {
      reason,
    });
  },

  /**
   * bkz. REST-331 - kutunun dağıtım halkasını değiştirir.
   */
  async setRing(boxId: string, ring: import('./branchBoxRolloutTypes').BranchBoxRing): Promise<void> {
    await apiClient.put(`${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/ring`, { ring });
  },
};

export * from './branchBoxChannelHealthTypes';
export * from './branchBoxRolloutTypes';
export { branchBoxRolloutService } from './branchBoxRolloutService';
export default hostBranchBoxService;
