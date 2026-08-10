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

export const productAvailabilityService = {
  async getByProduct(productId: string): Promise<ProductOrganizationUnitDto[]> {
    const { data } = await apiClient.get<ProductOrganizationUnitDto[]>(`/products/${productId}/organization-units`);
    return data;
  },

  async setAvailability(productId: string, input: SetProductAvailabilityInput): Promise<ProductOrganizationUnitDto> {
    const { data } = await apiClient.post<ProductOrganizationUnitDto>(`/products/${productId}/organization-units`, input);
    return data;
  },
};

export default productAvailabilityService;
