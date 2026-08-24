import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface DepartmentDto {
  id: string;
  organizationUnitId: string;
  name: string;
  isActive: boolean;
  displayOrder: number;
  assignedVariantCount: number;
}

export interface DepartmentLookupDto {
  id: string;
  name: string;
}

export interface CreateDepartmentDto { name: string; displayOrder: number; }
export interface UpdateDepartmentDto { name: string; displayOrder: number; }
export interface GetDepartmentListInput { filter?: string; isActive?: boolean; skipCount?: number; maxResultCount?: number; }

const ENDPOINT = '/products/departments';

export const departmentService = {
  async getList(input?: GetDepartmentListInput): Promise<PagedResultDto<DepartmentDto>> {
    const { data } = await apiClient.get<PagedResultDto<DepartmentDto>>(ENDPOINT, input ? { params: input } : undefined);
    return data;
  },
  async getLookup(): Promise<DepartmentLookupDto[]> {
    const { data } = await apiClient.get<DepartmentLookupDto[]>(`${ENDPOINT}/lookup`);
    return data;
  },
  async create(input: CreateDepartmentDto): Promise<DepartmentDto> {
    const { data } = await apiClient.post<DepartmentDto>(ENDPOINT, input);
    return data;
  },
  async update(id: string, input: UpdateDepartmentDto): Promise<DepartmentDto> {
    const { data } = await apiClient.put<DepartmentDto>(`${ENDPOINT}/${id}`, input);
    return data;
  },
  async delete(id: string): Promise<void> { await apiClient.delete(`${ENDPOINT}/${id}`); },
  async activate(id: string): Promise<DepartmentDto> {
    const { data } = await apiClient.post<DepartmentDto>(`${ENDPOINT}/${id}/activate`);
    return data;
  },
  async deactivate(id: string): Promise<DepartmentDto> {
    const { data } = await apiClient.post<DepartmentDto>(`${ENDPOINT}/${id}/deactivate`);
    return data;
  },
};

export default departmentService;
