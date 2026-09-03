import apiClient from '../../apiClient';
import type { OrganizationUnitDto } from './organizationUnitService';

export const organizationUnitContextService = {
  async getCurrentOu(): Promise<OrganizationUnitDto | null> {
    try {
      const { data } = await apiClient.get<OrganizationUnitDto>('/organization-units/current-ou');
      if (data?.id) {
        localStorage.removeItem('__ou_id');
        localStorage.setItem('__ou_id', data.id);
      }
      return data;
    } catch {
      return null;
    }
  },

  async setCurrentOu(ouId: string | null): Promise<void> {
    if (ouId) {
      localStorage.setItem('__ou_id', ouId);
    } else {
      localStorage.removeItem('__ou_id');
    }

    try {
      await apiClient.post('/organization-units/set-current-ou', { organizationUnitId: ouId });
    } catch {
      // Ignore
    }
  },
};

export default organizationUnitContextService;
