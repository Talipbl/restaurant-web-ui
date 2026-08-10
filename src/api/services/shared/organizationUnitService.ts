import apiClient from '../../apiClient';

export interface OrganizationUnitLookupDto {
  id: string;
  displayName: string;
}

export type OrganizationUnitDto = OrganizationUnitLookupDto;

export interface OrganizationUnitContextDto {
  currentOrganizationUnitId?: string | null;
  currentOrganizationUnitDisplayName?: string | null;
  accessibleOrganizationUnitIds: string[];
  accessibleOrganizationUnits: OrganizationUnitLookupDto[];
}

export interface SetCurrentOrganizationUnitDto {
  organizationUnitId: string;
}

const BASE_ENDPOINT = '/shared/organization-unit-contexts';

export const organizationUnitService = {
  async getAll(): Promise<OrganizationUnitLookupDto[]> {
    const ctx = await this.getContext();
    return ctx.accessibleOrganizationUnits || [];
  },

  async getContext(): Promise<OrganizationUnitContextDto> {
    try {
      const { data } = await apiClient.get<OrganizationUnitContextDto>(`${BASE_ENDPOINT}/current-ou`);
      return data;
    } catch (error) {
      console.warn('OrganizationUnitContext current-ou API çağrısı başarısız, demo/fallback modunda çalışılıyor:', error);

      const fallbackOus: OrganizationUnitLookupDto[] = [
        { id: '11111111-1111-1111-1111-111111111111', displayName: 'Ana Şube (Merkez)' },
        { id: '22222222-2222-2222-2222-222222222222', displayName: 'Kadıköy Şubesi' },
        { id: '33333333-3333-3333-3333-333333333333', displayName: 'Teras Restoran' },
        { id: '44444444-4444-4444-4444-444444444444', displayName: 'Merkez Mutfak Deposu' },
      ];

      const storedOuId = localStorage.getItem('__ou_id');
      const activeOu = fallbackOus.find(o => o.id === storedOuId) || fallbackOus[0];

      return {
        currentOrganizationUnitId: activeOu.id,
        currentOrganizationUnitDisplayName: activeOu.displayName,
        accessibleOrganizationUnitIds: fallbackOus.map(o => o.id),
        accessibleOrganizationUnits: fallbackOus,
      };
    }
  },

  async setCurrentOrganizationUnit(ouId: string): Promise<void> {
    localStorage.setItem('__ou_id', ouId);
    try {
      await apiClient.post(`${BASE_ENDPOINT}/set-current-ou`, {
        organizationUnitId: ouId,
      });
    } catch (error) {
      console.warn('SetCurrentOrganizationUnit API çağrısı uyarısı:', error);
    }
  },

  async clearCurrentOrganizationUnit(): Promise<void> {
    localStorage.removeItem('__ou_id');
    try {
      await apiClient.delete(`${BASE_ENDPOINT}/clear-current-ou`);
    } catch (error) {
      console.warn('ClearCurrentOrganizationUnit API çağrısı uyarısı:', error);
    }
  },
};

export default organizationUnitService;
