import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';
import type {
  BranchBoxReleaseDto,
  UploadBranchBoxReleaseInput,
  SetBranchBoxReleaseSecurityInput,
  BranchBoxRolloutPlanDto,
  CreateBranchBoxRolloutPlanInput,
  BranchBoxRolloutComplianceDto,
  BranchBoxDesiredStateDto,
  GetBranchBoxRolloutAssignmentsInput,
  AssignBranchBoxReleaseInput,
  SetBranchBoxRingInput,
  BranchBoxRolloutAuditLogDto,
  GetBranchBoxRolloutAuditLogsInput,
} from './branchBoxRolloutTypes';

export * from './branchBoxRolloutTypes';

const HOST_RELEASES_ENDPOINT = '/host/devices/branch-box-releases';
const HOST_ROLLOUTS_ENDPOINT = '/host/devices/branch-box-rollouts';
const HOST_BRANCH_BOXES_ENDPOINT = '/host/devices/branch-boxes';

/**
 * branchBoxRolloutService (REST-331 / FED-185)
 *
 * BranchBox Filo Yazılım Dağıtımı (Rollout) API Servisi.
 * Sürümler, Planlar, Uyum Raporu, Denetim Kayıtları ve Kutu Hedef Durumu.
 */
export const branchBoxRolloutService = {
  /* ========================================
   * SÜRÜMLER (RELEASES)
   * ======================================== */

  async getReleases(): Promise<BranchBoxReleaseDto[]> {
    const { data } = await apiClient.get<BranchBoxReleaseDto[]>(HOST_RELEASES_ENDPOINT);
    return data || [];
  },

  async getRelease(id: string): Promise<BranchBoxReleaseDto> {
    const { data } = await apiClient.get<BranchBoxReleaseDto>(`${HOST_RELEASES_ENDPOINT}/${id}`);
    return data;
  },

  async uploadRelease(
    input: UploadBranchBoxReleaseInput,
    onProgress?: (percent: number) => void
  ): Promise<BranchBoxReleaseDto> {
    const formData = new FormData();
    formData.append('package', input.package);
    if (input.isSecurityRequired != null) {
      formData.append('isSecurityRequired', String(input.isSecurityRequired));
    }
    if (input.notes) {
      formData.append('notes', input.notes);
    }

    const { data } = await apiClient.post<BranchBoxReleaseDto>(HOST_RELEASES_ENDPOINT, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      },
    });
    return data;
  },

  async withdrawRelease(id: string, reason: string): Promise<BranchBoxReleaseDto> {
    const { data } = await apiClient.post<BranchBoxReleaseDto>(
      `${HOST_RELEASES_ENDPOINT}/${id}/withdraw`,
      { reason }
    );
    return data;
  },

  async setSecurityRequired(
    id: string,
    input: SetBranchBoxReleaseSecurityInput
  ): Promise<BranchBoxReleaseDto> {
    const { data } = await apiClient.put<BranchBoxReleaseDto>(
      `${HOST_RELEASES_ENDPOINT}/${id}/security-required`,
      input
    );
    return data;
  },

  /* ========================================
   * PLANLAR (ROLLOUT PLANS)
   * ======================================== */

  async getPlans(): Promise<BranchBoxRolloutPlanDto[]> {
    const { data } = await apiClient.get<BranchBoxRolloutPlanDto[]>(HOST_ROLLOUTS_ENDPOINT);
    return data || [];
  },

  async getPlan(id: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.get<BranchBoxRolloutPlanDto>(`${HOST_ROLLOUTS_ENDPOINT}/${id}`);
    return data;
  },

  async createPlan(input: CreateBranchBoxRolloutPlanInput): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(HOST_ROLLOUTS_ENDPOINT, input);
    return data;
  },

  async startPlan(id: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/start`
    );
    return data;
  },

  async advancePlan(id: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/advance`
    );
    return data;
  },

  async pausePlan(id: string, reason?: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/pause`,
      { reason: reason || null }
    );
    return data;
  },

  async resumePlan(id: string, reason: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/resume`,
      { reason }
    );
    return data;
  },

  async cancelPlan(id: string, reason: string): Promise<BranchBoxRolloutPlanDto> {
    const { data } = await apiClient.post<BranchBoxRolloutPlanDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/cancel`,
      { reason }
    );
    return data;
  },

  async getAssignments(
    id: string,
    input?: GetBranchBoxRolloutAssignmentsInput
  ): Promise<PagedResultDto<BranchBoxDesiredStateDto>> {
    const { data } = await apiClient.get<PagedResultDto<BranchBoxDesiredStateDto>>(
      `${HOST_ROLLOUTS_ENDPOINT}/${id}/assignments`,
      { params: input }
    );
    return data;
  },

  async getCompliance(): Promise<BranchBoxRolloutComplianceDto> {
    const { data } = await apiClient.get<BranchBoxRolloutComplianceDto>(
      `${HOST_ROLLOUTS_ENDPOINT}/compliance`
    );
    return data || { minimumSafeVersion: null, boxes: [] };
  },

  async getAuditLogs(
    input?: GetBranchBoxRolloutAuditLogsInput
  ): Promise<PagedResultDto<BranchBoxRolloutAuditLogDto>> {
    const { data } = await apiClient.get<PagedResultDto<BranchBoxRolloutAuditLogDto>>(
      `${HOST_ROLLOUTS_ENDPOINT}/audit-logs`,
      { params: input }
    );
    return data;
  },

  /* ========================================
   * TEK KUTU HEDEF DURUMU VE HALKA (SINGLE BOX)
   * ======================================== */

  async getBoxDesiredState(boxId: string): Promise<BranchBoxDesiredStateDto | null> {
    const { data } = await apiClient.get<BranchBoxDesiredStateDto | null>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state`
    );
    return data;
  },

  async assignToBox(
    boxId: string,
    input: AssignBranchBoxReleaseInput
  ): Promise<BranchBoxDesiredStateDto> {
    const { data } = await apiClient.put<BranchBoxDesiredStateDto>(
      `${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state`,
      input
    );
    return data;
  },

  async clearBoxAssignment(boxId: string, reason: string): Promise<void> {
    await apiClient.post(`${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/desired-state/clear`, {
      reason,
    });
  },

  async setBoxRing(boxId: string, input: SetBranchBoxRingInput): Promise<void> {
    await apiClient.put(`${HOST_BRANCH_BOXES_ENDPOINT}/${boxId}/ring`, input);
  },
};
