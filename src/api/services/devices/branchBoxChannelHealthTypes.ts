import type { BranchBoxStatus } from './branchBoxService';

/**
 * BranchBox senkron kanalları sabit kimlikleri (REST-330).
 * Kalıcıdır; tel üzerinde ve veritabanında sayısal değer taşır.
 */
export enum BranchBoxChannel {
  Catalog = 1,
  Identity = 2,
  Configuration = 3,
  Definitions = 4,
  StockCommands = 5,
  SoftwareRollout = 6,
  CertificateRotation = 7,
  BootstrapRecovery = 8,
}

export const BRANCH_BOX_CHANNELS: BranchBoxChannel[] = [
  BranchBoxChannel.Catalog,
  BranchBoxChannel.Identity,
  BranchBoxChannel.Configuration,
  BranchBoxChannel.Definitions,
  BranchBoxChannel.StockCommands,
  BranchBoxChannel.SoftwareRollout,
  BranchBoxChannel.CertificateRotation,
  BranchBoxChannel.BootstrapRecovery,
];

/**
 * Bulutun hesapladığı kanal durumu (REST-330).
 * Değerler kötüden iyiye sıralıdır.
 */
export enum BranchBoxChannelState {
  Unknown = 0,
  Blocked = 1,
  Failed = 2,
  Stale = 3,
  CatchingUp = 4,
  Healthy = 5,
}

export const CHANNEL_STATE_NAMES: Record<number, keyof typeof BranchBoxChannelState> = {
  0: 'Unknown',
  1: 'Blocked',
  2: 'Failed',
  3: 'Stale',
  4: 'CatchingUp',
  5: 'Healthy',
};

export const CHANNEL_NAMES: Record<number, keyof typeof BranchBoxChannel> = {
  1: 'Catalog',
  2: 'Identity',
  3: 'Configuration',
  4: 'Definitions',
  5: 'StockCommands',
  6: 'SoftwareRollout',
  7: 'CertificateRotation',
  8: 'BootstrapRecovery',
};

export interface BranchBoxChannelHealthDto {
  channel: BranchBoxChannel | number;
  state: BranchBoxChannelState | number;
  isDisabled: boolean;
  fullResyncRequired: boolean;
  capabilityVersion: number;
  targetVersion?: string | null;
  targetSequence?: number | null;
  appliedVersion?: string | null;
  appliedSequence?: number | null;
  sequenceLag?: number | null;
  lastAttemptAt?: string | null;
  lastSuccessAt?: string | null;
  ageSeconds?: number | null;
  consecutiveFailureCount: number;
  errorCode?: string | null;
  errorSummary?: string | null;
  correlationId?: string | null;
  errorSince?: string | null;
  pendingCount: number;
  oldestPendingAgeSeconds?: number | null;
  deadLetterCount: number;
  reportedAt?: string | null;
}

export interface BranchBoxHealthSummaryDto {
  branchBoxId: string;
  tenantId?: string | null;
  organizationUnitId: string;
  name: string;
  status: BranchBoxStatus | number;
  isOnline: boolean;
  lastSeenAt?: string | null;
  reportedVersion?: string | null;
  worstState: BranchBoxChannelState | number;
  channels: BranchBoxChannelHealthDto[];
}

export interface BranchBoxChannelHealthListResultDto {
  isEnabled: boolean;
  totalCount: number;
  items: BranchBoxHealthSummaryDto[];
}

export interface BranchBoxChannelHealthHistoryDto {
  id: string;
  branchBoxId: string;
  channel: BranchBoxChannel | number;
  occurredAt: string;
  previousErrorCode?: string | null;
  errorCode?: string | null;
  errorSummary?: string | null;
  correlationId?: string | null;
  deadLetterCount: number;
  fullResyncRequired: boolean;
}

export interface GetBranchBoxChannelHealthListInput {
  organizationUnitId?: string;
  branchBoxId?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface GetHostBranchBoxChannelHealthListInput extends GetBranchBoxChannelHealthListInput {
  tenantId?: string;
}

export interface GetBranchBoxChannelHealthHistoryInput {
  channel?: BranchBoxChannel | number;
  skipCount?: number;
  maxResultCount?: number;
}
