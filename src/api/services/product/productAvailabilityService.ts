import apiClient from '../../apiClient';

export interface ProductOrganizationUnitDto {
  id: string;
  productId: string;
  organizationUnitId: string;
  organizationUnitName?: string;
  isAvailable: boolean;
  overridePrice?: number;
}

export interface SetProductAvailabilityInput {
  organizationUnitId: string;
  isAvailable: boolean;
  overridePrice?: number;
}

export interface UpdateProductOrganizationUnitsInput {
  organizationUnitIds: string[];
}

export function extractOrganizationUnitIds(availData: any): string[] {
  if (!availData) return [];

  let rawList: any[] = [];
  if (Array.isArray(availData)) {
    rawList = availData;
  } else if (Array.isArray(availData.organizationUnitIds)) {
    rawList = availData.organizationUnitIds;
  } else if (Array.isArray(availData.items)) {
    rawList = availData.items;
  } else if (Array.isArray(availData.accessibleOrganizationUnitIds)) {
    rawList = availData.accessibleOrganizationUnitIds;
  }

  const ids: string[] = [];
  for (const item of rawList) {
    if (!item) continue;
    if (typeof item === 'string') {
      ids.push(item);
    } else if (typeof item === 'object') {
      if (item.isAvailable === false) continue;
      const id = item.organizationUnitId || item.id || item.ouId || item.targetId;
      if (id && typeof id === 'string') {
        ids.push(id);
      }
    }
  }
  return Array.from(new Set(ids));
}

export const productAvailabilityService = {
  async getByProduct(productId: string): Promise<ProductOrganizationUnitDto[]> {
    const { data } = await apiClient.get<ProductOrganizationUnitDto[]>(`/products/${productId}/organization-units`);
    return data;
  },

  async setAvailability(productId: string, input: SetProductAvailabilityInput): Promise<ProductOrganizationUnitDto> {
    const { data } = await apiClient.post<ProductOrganizationUnitDto>(`/products/${productId}/organization-units`, input);
    return data;
  },

  async updateOrganizationUnits(productId: string, organizationUnitIds: string[]): Promise<void> {
    await apiClient.put(`/products/${productId}/organization-units`, organizationUnitIds);
  },

  async setOrganizationUnits(productId: string, organizationUnitIds: string[]): Promise<void> {
    return this.updateOrganizationUnits(productId, organizationUnitIds);
  },
};

export default productAvailabilityService;
