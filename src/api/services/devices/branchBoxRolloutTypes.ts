/**
 * branchBoxRolloutTypes.ts (REST-331 / FED-185)
 *
 * BranchBox Filo Yazılım Dağıtımı (Rollout) Tip ve Sözleşme Tanımları.
 */

/**
 * Kutunun kademeli dağıtım halkası.
 * Canary -> Early -> General sırasıyla açılır.
 */
export enum BranchBoxRing {
  Canary = 1,
  Early = 2,
  General = 3,
}

/**
 * Sürümün kullanılabilirlik durumu.
 */
export enum BranchBoxReleaseStatus {
  Available = 1,
  Withdrawn = 2,
}

/**
 * Dağıtım planının yaşam döngüsü.
 */
export enum BranchBoxRolloutStatus {
  Draft = 1,
  Running = 2,
  Paused = 3,
  Halted = 4,
  Completed = 5,
  Cancelled = 6,
}

/**
 * Kutunun bildirdiği güncelleme durumu.
 */
export enum BranchBoxSoftwareUpdateState {
  Pending = 1,
  Downloading = 2,
  Validating = 3,
  Scheduled = 4,
  Applying = 5,
  Healthy = 6,
  RolledBack = 7,
  Failed = 8,
  Blocked = 9,
}

/**
 * Hedef durumun kaynağı.
 */
export enum BranchBoxDesiredStateSource {
  Direct = 1,
  Rollout = 2,
  Security = 3,
}

/**
 * Dağıtım operasyon denetim türleri.
 */
export enum BranchBoxRolloutOperation {
  ReleaseRegistered = 1,
  ReleaseWithdrawn = 2,
  ReleaseSecurityFlagChanged = 3,
  PlanCreated = 10,
  PlanStarted = 11,
  PlanAdvanced = 12,
  PlanPaused = 13,
  PlanResumed = 14,
  PlanHalted = 15,
  PlanCancelled = 16,
  PlanCompleted = 17,
  DirectAssigned = 20,
  AssignmentCleared = 21,
  RingChanged = 22,
  SecurityAssigned = 23,
  BoxOutcomeReported = 30,
}

/**
 * Kutu ve agent hata kodları (REST-331).
 */
export const BranchBoxRolloutErrorCodes = {
  DownloadFailed: 'Rollout:DownloadFailed',
  PackageHashMismatch: 'Rollout:PackageHashMismatch',
  SignatureInvalid: 'Rollout:SignatureInvalid',
  SigningKeyMissing: 'Rollout:SigningKeyMissing',
  VersionMismatch: 'Rollout:VersionMismatch',
  Incompatible: 'Rollout:Incompatible',
  ReleaseVersionExists: 'Devices:Rollout:ReleaseVersionExists',
  ReleaseWithdrawn: 'Devices:Rollout:ReleaseWithdrawn',
  InvalidPackage: 'Devices:Rollout:InvalidPackage',
  PackageTooLarge: 'Devices:Rollout:PackageTooLarge',
  SigningKeysNotConfigured: 'Devices:Rollout:SigningKeysNotConfigured',
  InvalidTransition: 'Devices:Rollout:InvalidTransition',
  OverlappingPlan: 'Devices:Rollout:OverlappingPlan',
  InvalidThreshold: 'Devices:Rollout:InvalidThreshold',
  IncompatibleBox: 'Devices:Rollout:IncompatibleBox',
  BoxCannotSelfUpdate: 'Devices:Rollout:BoxCannotSelfUpdate',
  BelowMinimumVersion: 'Devices:Rollout:BelowMinimumVersion',
  ReasonRequired: 'Devices:Rollout:ReasonRequired',
} as const;

export const BranchBoxRolloutConsts = {
  MaxPackageBytes: 512 * 1024 * 1024, // 512 MiB
  DefaultFailureThresholdPercent: 20,
};

/* ==========================================================================
 * DTO Tanımları
 * ========================================================================== */

export interface BranchBoxReleaseDto {
  id: string;
  version: string;
  packageId: string;
  runtimeIdentifier: string;
  minimumCurrentVersion?: string | null;
  maximumCurrentVersion?: string | null;
  targetSchemaVersion: string;
  payloadSha256: string;
  packageSha256: string;
  packageSizeBytes: number;
  signingKeyId: string;
  publishedAt: string;
  minimumSyncProtocolVersion?: string | null;
  status: BranchBoxReleaseStatus;
  isSecurityRequired: boolean;
  notes?: string | null;
  creationTime: string;
}

export interface UploadBranchBoxReleaseInput {
  package: File;
  isSecurityRequired?: boolean;
  notes?: string;
}

export interface SetBranchBoxReleaseSecurityInput {
  isSecurityRequired: boolean;
  reason: string;
}

export interface BranchBoxRolloutReasonInput {
  reason: string;
}

export interface PauseBranchBoxRolloutInput {
  reason?: string;
}

export interface CreateBranchBoxRolloutPlanInput {
  name: string;
  releaseId: string;
  scopeTenantId?: string | null;
  failureThresholdPercent?: number;
  applyDeadline?: string | null;
}

export interface BranchBoxRolloutMaterializationDto {
  assigned: number;
  alreadyAssigned: number;
  alreadyCurrent: number;
  skippedDirect: number;
  skippedIncompatible: number;
  skippedNoAgent: number;
}

export interface BranchBoxRolloutProgressDto {
  assigned: number;
  pending: number;
  applying: number;
  healthy: number;
  failed: number;
  lastMaterialization?: BranchBoxRolloutMaterializationDto | null;
}

export interface BranchBoxRolloutPlanDto {
  id: string;
  name: string;
  releaseId: string;
  targetVersion: string;
  scopeTenantId?: string | null;
  status: BranchBoxRolloutStatus;
  currentRing?: BranchBoxRing | null;
  failureThresholdPercent: number;
  applyDeadline?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  haltedAt?: string | null;
  haltReason?: string | null;
  creationTime: string;
  progress: BranchBoxRolloutProgressDto;
}

export interface BranchBoxComplianceItemDto {
  branchBoxId: string;
  tenantId?: string | null;
  name: string;
  reportedVersion?: string | null;
  canSelfUpdate: boolean;
  targetVersion?: string | null;
  targetSource?: BranchBoxDesiredStateSource | null;
  reportedState?: BranchBoxSoftwareUpdateState | null;
  reportedErrorCode?: string | null;
}

export interface BranchBoxRolloutComplianceDto {
  minimumSafeVersion?: string | null;
  boxes: BranchBoxComplianceItemDto[];
}

export interface BranchBoxDesiredStateDto {
  branchBoxId: string;
  tenantId?: string | null;
  organizationUnitId: string;
  sequence: number;
  releaseId?: string | null;
  targetVersion?: string | null;
  source?: BranchBoxDesiredStateSource | null;
  rolloutPlanId?: string | null;
  isSecurityRequired: boolean;
  applyDeadline?: string | null;
  changedAt: string;
  reportedState?: BranchBoxSoftwareUpdateState | null;
  reportedErrorCode?: string | null;
  reportedAt?: string | null;
}

export interface GetBranchBoxRolloutAssignmentsInput {
  skipCount?: number;
  maxResultCount?: number;
}

export interface AssignBranchBoxReleaseInput {
  releaseId: string;
  reason: string;
  applyDeadline?: string | null;
}

export interface SetBranchBoxRingInput {
  ring: BranchBoxRing;
}

export interface BranchBoxRolloutAuditLogDto {
  id: string;
  operation: BranchBoxRolloutOperation;
  releaseId?: string | null;
  rolloutPlanId?: string | null;
  branchBoxId?: string | null;
  boxTenantId?: string | null;
  reason?: string | null;
  detail?: string | null;
  creationTime: string;
  creatorId?: string | null;
}

export interface GetBranchBoxRolloutAuditLogsInput {
  rolloutPlanId?: string;
  releaseId?: string;
  branchBoxId?: string;
  skipCount?: number;
  maxResultCount?: number;
}
