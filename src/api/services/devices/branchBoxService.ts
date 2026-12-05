import apiClient from '../../apiClient';

export type BranchBoxStatus =
  | 'Pending'
  | 'Enrolled'
  | 'Syncing'
  | 'Ready'
  | 'Active'
  | 'Failed'
  | 'Revoked'
  | 'RecoveryRequired';

export const BRANCH_BOX_STATUS_MAP: Record<string, BranchBoxStatus> = {
  // Backend: Restaurant.Devices.Enums.BranchBoxStatus (bkz. REST-281, REST-319)
  '1': 'Pending',
  Pending: 'Pending',
  '2': 'Active',
  Active: 'Active',
  '3': 'Revoked',
  Revoked: 'Revoked',
  '4': 'Enrolled',
  Enrolled: 'Enrolled',
  '5': 'Syncing',
  Syncing: 'Syncing',
  '6': 'Ready',
  Ready: 'Ready',
  '7': 'Failed',
  Failed: 'Failed',
  // Domain recovery extension
  '8': 'RecoveryRequired',
  RecoveryRequired: 'RecoveryRequired',
  // 0 fallback
  '0': 'Pending',
};

export function normalizeBranchBoxStatus(status: any): BranchBoxStatus {
  if (status !== null && status !== undefined) {
    const key = String(status);
    if (key in BRANCH_BOX_STATUS_MAP) {
      return BRANCH_BOX_STATUS_MAP[key];
    }
  }
  return status as BranchBoxStatus;
}

export type BranchBoxBootstrapRunStatus =
  | 'Running'
  | 'Completed'
  | 'Failed';

export interface BranchBoxDto {
  id: string;
  tenantId?: string | null;
  tenantName?: string | null;
  organizationUnitId: string;
  organizationUnitName?: string | null;
  name: string;
  status: BranchBoxStatus;
  activatedAt?: string | null;
  bootstrapFailureCode?: string | null;
  bootstrapStateChangedAt?: string | null;
  bootstrapRunPackageId?: string | null;
  bootstrapRunStatus?: BranchBoxBootstrapRunStatus | null;
  bootstrapRunAppliedSectionCount: number;
  bootstrapRunAppliedRecordCount: number;
  bootstrapRunCurrentSectionName?: string | null;
  bootstrapRunStartedAt?: string | null;
  bootstrapRunLastAppliedAt?: string | null;
  bootstrapRunWatermark?: string | null;
  bootstrapRunFailureCode?: string | null;
  isOnline: boolean;
  lastSeenAt?: string | null;
  isCutoverLocked: boolean;
  isBranchAuthorityHeld: boolean;
  isRecoveryRequired: boolean;
  recoveryRequiredAt?: string | null;
  recoveryReason?: string | null;
  // Teknik Telemetri (FED-183 & FED-179)
  version?: string | null;
  reportedVersion?: string | null;
  operatingSystem?: string | null;
  lastTerminalCount?: number;
  lastQueueDepth?: number;
  lastErrorSummary?: string | null;
  ring?: number; // BranchBoxRing: 1=Canary, 2=Early, 3=General
  pendingCommandCount?: number;
  boxTime?: string | null;
  timeDriftSeconds?: number | null;
  /** Terminal tarayıcısının açacağı adresler; ekran QR kodunu ilkinden çizer. */
  terminalAddresses?: string[];
}

export interface BranchBoxListFilterInput {
  tenantId?: string;
  organizationUnitId?: string;
  status?: BranchBoxStatus | 'all';
  search?: string;
}

export interface RegisterBranchBoxDto {
  tenantId: string;
  organizationUnitId: string;
  name: string;
}

export interface BranchBoxEnrollmentTokenDto {
  branchBoxId: string;
  token: string;
  expiresAt: string;
}

export interface EmergencyRevokeBranchBoxDto {
  reason: string;
}

export interface CompleteRecoveryBranchBoxDto {
  reason: string;
}

const BRANCH_BOXES_ENDPOINT = '/devices/branch-boxes';
const BOOTSTRAP_ENDPOINT = '/sync/bootstrap';

export const branchBoxService = {
  async getList(filter?: BranchBoxListFilterInput): Promise<BranchBoxDto[]> {
    const { data } = await apiClient.get<BranchBoxDto[]>(BRANCH_BOXES_ENDPOINT, {
      params: filter,
    });
    return (data || []).map((box) => ({
      ...box,
      status: normalizeBranchBoxStatus(box.status),
    }));
  },

  async get(id: string): Promise<BranchBoxDto> {
    const { data } = await apiClient.get<BranchBoxDto>(`${BRANCH_BOXES_ENDPOINT}/${id}`);
    return {
      ...data,
      status: normalizeBranchBoxStatus(data.status),
    };
  },

  async register(input: RegisterBranchBoxDto): Promise<BranchBoxDto> {
    const { data } = await apiClient.post<BranchBoxDto>(BRANCH_BOXES_ENDPOINT, input);
    return data;
  },

  async createEnrollmentToken(boxId: string): Promise<BranchBoxEnrollmentTokenDto> {
    const { data } = await apiClient.post<BranchBoxEnrollmentTokenDto>(
      `${BRANCH_BOXES_ENDPOINT}/${boxId}/enrollment-token`
    );
    return data;
  },

  async prepareBootstrap(boxId: string): Promise<void> {
    await apiClient.post(`${BOOTSTRAP_ENDPOINT}/prepare`, { boxId });
  },

  async regeneratePackage(boxId: string): Promise<void> {
    await apiClient.post(`${BOOTSTRAP_ENDPOINT}/regenerate-package`, { boxId });
  },

  async activate(boxId: string): Promise<void> {
    await apiClient.post(`${BRANCH_BOXES_ENDPOINT}/${boxId}/activate`);
  },

  async emergencyRevoke(boxId: string, input: EmergencyRevokeBranchBoxDto): Promise<void> {
    await apiClient.post(`${BRANCH_BOXES_ENDPOINT}/${boxId}/emergency-revoke`, input);
  },

  async completeRecovery(boxId: string, input: CompleteRecoveryBranchBoxDto): Promise<void> {
    await apiClient.post(`${BRANCH_BOXES_ENDPOINT}/${boxId}/complete-recovery`, input);
  },

  /**
   * bkz. REST-330 - kiracının kutularının kanal sağlığı listesi.
   */
  async getChannelHealth(filter?: import('./branchBoxChannelHealthTypes').GetBranchBoxChannelHealthListInput): Promise<import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthListResultDto> {
    const { data } = await apiClient.get<import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthListResultDto>(
      `${BRANCH_BOXES_ENDPOINT}/channel-health`,
      { params: filter }
    );
    return data;
  },

  /**
   * bkz. REST-330 - kutunun kanal sağlık değişim/hata geçmişi.
   */
  async getChannelHealthHistory(
    boxId: string,
    filter?: import('./branchBoxChannelHealthTypes').GetBranchBoxChannelHealthHistoryInput
  ): Promise<{ totalCount: number; items: import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthHistoryDto[] }> {
    const { data } = await apiClient.get<{ totalCount: number; items: import('./branchBoxChannelHealthTypes').BranchBoxChannelHealthHistoryDto[] }>(
      `${BRANCH_BOXES_ENDPOINT}/${boxId}/channel-health/history`,
      { params: filter }
    );
    return data;
  },
};

export * from './branchBoxChannelHealthTypes';
export default branchBoxService;
