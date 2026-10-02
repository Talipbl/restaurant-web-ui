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
import type { CutoverAuthorizationDto } from '../sync/cutoverAuthorizationService';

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

  async issueEnrollmentToken(boxId: string): Promise<BranchBoxEnrollmentTokenDto> {
    const { data } = await apiClient.post<HostBranchBoxSecretDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/enrollment-token`
    );
    return {
      branchBoxId: data.boxId,
      token: data.secret,
      expiresAt: data.expiresAt || '',
    };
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

  async prepareBootstrap(boxId: string): Promise<void> {
    await apiClient.post(`${HOST_BOOTSTRAP_ENDPOINT}/prepare`, { boxId });
  },

  async activate(boxId: string): Promise<void> {
    await apiClient.post(`${HOST_BOOTSTRAP_ENDPOINT}/activate`, { boxId });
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
