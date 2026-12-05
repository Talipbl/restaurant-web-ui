import apiClient from '../../apiClient';
import type { ModifierSelectionType } from '../../models/commerce';

export interface ModifierIngredientDeltaDto {
  ingredientDefinitionId: string;
  ingredientDefinitionName: string;
  deltaQuantity: number;
  unitCode: string;
}

export interface ModifierOptionDto {
  id: string;
  name: string;
  displayOrder: number;
  ingredientDeltas: ModifierIngredientDeltaDto[];
  extraCharge: number;
  /** Branch projection returns false when this option cannot be sold at the active branch. */
  isAvailableForSale?: boolean;
  isActive?: boolean;
}

export interface ModifierGroupDto {
  id: string;
  name: string;
  code: string;
  isRequired: boolean;
  selectionType: ModifierSelectionType;
  displayOrder: number;
  isActive: boolean;
  options: ModifierOptionDto[];
}

export interface CreateOrUpdateModifierIngredientDeltaDto {
  ingredientDefinitionId: string;
  deltaQuantity: number;
  unitCode: string;
}

export interface CreateOrUpdateModifierOptionDto {
  id?: string | null;
  name: string;
  displayOrder?: number;
  ingredientDeltas?: CreateOrUpdateModifierIngredientDeltaDto[];
}

export interface CreateOrUpdateModifierGroupDto {
  name: string;
  code: string;
  isRequired: boolean;
  selectionType: ModifierSelectionType;
  displayOrder?: number;
  options: CreateOrUpdateModifierOptionDto[];
}

export interface ModifierOptionOrganizationUnitDto {
  id: string;
  modifierOptionId: string;
  organizationUnitId: string;
  organizationUnitName: string;
  isAvailableForSale: boolean;
  extraCharge: number;
}

export interface SetModifierOptionBranchSettingDto {
  organizationUnitId: string;
  isAvailableForSale: boolean;
  extraCharge: number;
}

export interface ProductModifierGroupDto {
  modifierGroupId: string;
  displayOrder: number;
}

const ENDPOINT = '/modifier-groups';

export const modifierGroupService = {
  async getList(): Promise<ModifierGroupDto[]> {
    const { data } = await apiClient.get<ModifierGroupDto[]>(ENDPOINT);
    return data;
  },
  async get(id: string): Promise<ModifierGroupDto> {
    const { data } = await apiClient.get<ModifierGroupDto>(`${ENDPOINT}/${id}`);
    return data;
  },
  async create(input: CreateOrUpdateModifierGroupDto): Promise<ModifierGroupDto> {
    const { data } = await apiClient.post<ModifierGroupDto>(ENDPOINT, input);
    return data;
  },
  async update(id: string, input: CreateOrUpdateModifierGroupDto): Promise<ModifierGroupDto> {
    const { data } = await apiClient.put<ModifierGroupDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/${id}`);
  },
  async activate(id: string): Promise<ModifierGroupDto> {
    const { data } = await apiClient.post<ModifierGroupDto>(`${ENDPOINT}/${id}/activate`);
    return data;
  },
  async deactivate(id: string): Promise<ModifierGroupDto> {
    const { data } = await apiClient.post<ModifierGroupDto>(`${ENDPOINT}/${id}/deactivate`);
    return data;
  },
  async getOptionBranchSettings(optionId: string): Promise<ModifierOptionOrganizationUnitDto[]> {
    const { data } = await apiClient.get<ModifierOptionOrganizationUnitDto[]>(`${ENDPOINT}/options/${optionId}/branch-settings`);
    return data;
  },
  async setOptionBranchSetting(optionId: string, input: SetModifierOptionBranchSettingDto): Promise<ModifierOptionOrganizationUnitDto> {
    const { data } = await apiClient.put<ModifierOptionOrganizationUnitDto>(`${ENDPOINT}/options/${optionId}/branch-settings`, input);
    return data;
  },
  async deleteOptionBranchSetting(id: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/options/branch-settings/${id}`);
  },
  async getProductAssignments(productId: string): Promise<ProductModifierGroupDto[]> {
    const { data } = await apiClient.get<string[]>(`/products/${productId}/modifier-groups`);
    return (data ?? []).map((modifierGroupId, index) => ({
      modifierGroupId,
      displayOrder: index + 1,
    }));
  },
  async setProductAssignments(productId: string, assignments: ProductModifierGroupDto[]): Promise<void> {
    await apiClient.put(
      `/products/${productId}/modifier-groups`,
      assignments.map((assignment) => assignment.modifierGroupId)
    );
  },
  async getProductGroupsForBranch(productId: string, organizationUnitId: string): Promise<ModifierGroupDto[]> {
    const { data } = await apiClient.get<ModifierGroupDto[]>(`/products/${productId}/modifier-groups-for-branch`, { params: { organizationUnitId } });
    return data;
  },
};

export default modifierGroupService;
