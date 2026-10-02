import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface BlockedCommandDto {
  seq: number;
  commandId: string;
  commandType: string;
  enqueuedAt: string;
}

export interface SyncExceptionDto {
  id: string;
  inboxId: string;
  commandId: string;
  aggregateId: string;
  aggregateType?: string;
  organizationUnitId: string;
  branchName?: string;
  errorCode: string;
  errorMessage?: string;
  firstAttemptAt: string;
  lastAttemptAt: string;
  attemptCount: number;
  resolved: boolean;
  resolvedAt?: string | null;
  resolvedByUserId?: string | null;
  resolvedByUserName?: string | null;
  resolutionReason?: string | null;
  selectedAction?: string | null;
  payloadJson: string;
  blockedChainCount: number;
  blockedCommands: BlockedCommandDto[];
}

export interface SyncExceptionListInput {
  branchId?: string;
  errorCode?: string;
  minAgeHours?: number;
  resolved?: boolean;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface ResolveSyncExceptionInput {
  action: string;
  reason: string;
  remapProductId?: string;
  notes?: string;
}

const SYNC_EXCEPTIONS_ENDPOINT = '/sync/exceptions';

export const syncExceptionService = {
  async getList(input: SyncExceptionListInput = {}): Promise<PagedResultDto<SyncExceptionDto>> {
    const { data } = await apiClient.get<PagedResultDto<SyncExceptionDto>>(SYNC_EXCEPTIONS_ENDPOINT, {
      params: input,
    });
    return data;
  },

  async get(id: string): Promise<SyncExceptionDto> {
    const { data } = await apiClient.get<SyncExceptionDto>(`${SYNC_EXCEPTIONS_ENDPOINT}/${id}`);
    return data;
  },

  async resolve(id: string, input: ResolveSyncExceptionInput): Promise<SyncExceptionDto> {
    const { data } = await apiClient.post<SyncExceptionDto>(`${SYNC_EXCEPTIONS_ENDPOINT}/${id}/resolve`, input);
    return data;
  },
};

export default syncExceptionService;

