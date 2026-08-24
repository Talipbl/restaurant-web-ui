import apiClient from '../../apiClient';

export interface BranchSecuritySettingsDto {
  organizationUnitId: string;
  inactivityLockTimeoutMinutes: number;
}

export interface UpdateBranchSecuritySettingsDto {
  inactivityLockTimeoutMinutes: number;
}

const ENDPOINT = '/shared/branch-security-settings';

export const branchSecuritySettingsService = {
  async getSettings(): Promise<BranchSecuritySettingsDto> {
    const { data } = await apiClient.get<BranchSecuritySettingsDto>(ENDPOINT);
    return data;
  },

  async updateSettings(input: UpdateBranchSecuritySettingsDto): Promise<BranchSecuritySettingsDto> {
    const { data } = await apiClient.put<BranchSecuritySettingsDto>(ENDPOINT, input);
    return data;
  },
};

export default branchSecuritySettingsService;
