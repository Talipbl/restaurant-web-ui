import apiClient from '../../apiClient';

export interface FrozenBranchWarningDto {
  organizationUnitId: string;
  organizationUnitDisplayName: string;
  frozenReason: number;
  frozenAt?: string | null;
  hoursFrozen: number;
  frozenReferenceId?: string | null;
}

export const branchOperationService = {
  async getFrozenBranches(): Promise<FrozenBranchWarningDto[]> {
    const { data } = await apiClient.get<FrozenBranchWarningDto[]>('/shared/branch-operations/frozen-branches');
    return data || [];
  },
};

export default branchOperationService;
