import apiClient from '../../apiClient';
import { isBoxEnvironment } from '../../../config/env';
import type { PagedResultDto } from './pagedResultDto';

export interface OrganizationUnitLookupDto {
  id: string;
  displayName: string;
  code?: string;
  parentId?: string | null;
}

export interface OrganizationUnitDto extends OrganizationUnitLookupDto {
  memberCount?: number;
  childCount?: number;
}

export interface OrganizationUnitListInput {
  filter?: string;
  skipCount?: number;
  maxResultCount?: number;
  sorting?: string;
}

export interface CreateOrganizationUnitDto {
  displayName: string;
  parentId?: string | null;
}

export interface UpdateOrganizationUnitDto {
  displayName: string;
}

export interface MoveOrganizationUnitDto {
  newParentId?: string | null;
}

export interface OrganizationUnitUserDto {
  id: string;
  userName: string;
  name?: string;
  surname?: string;
  email?: string;
  phoneNumber?: string;
}

export interface UserLookupDto {
  id: string;
  userName: string;
  name?: string;
  surname?: string;
  email?: string;
}

export interface OrganizationUnitUsersInput extends OrganizationUnitListInput {
  organizationUnitId?: string;
}

export interface OrganizationUnitContextDto {
  currentOrganizationUnitId?: string | null;
  currentOrganizationUnitDisplayName?: string | null;
  accessibleOrganizationUnitIds: string[];
  accessibleOrganizationUnits: OrganizationUnitLookupDto[];
}

export interface SetCurrentOrganizationUnitDto {
  organizationUnitId: string;
}

const CONTEXT_ENDPOINT = '/shared/organization-unit-contexts';
const UNITS_ENDPOINT = '/shared/organization-units';

function getItems<T>(data: T[] | { items?: T[] }): T[] {
  return Array.isArray(data) ? data : data.items || [];
}

let contextRequest: Promise<OrganizationUnitContextDto> | null = null;

export const organizationUnitService = {
  resetContextCache(): void {
    contextRequest = null;
  },

  async getAll(options?: { tenantId?: string; headers?: Record<string, string> }): Promise<OrganizationUnitLookupDto[]> {
    // Kutuda organizasyon birimi YÖNETİMİ yayınlanmaz; yalnız şube bağlamı ucu açıktır. Aşağıdaki
    // catch bloğu zaten bağlama düşüyordu, ama her çağrıda önce boşuna bir 404 üretiyordu.
    if (isBoxEnvironment()) {
      const ctx = await this.getContext();
      return ctx.accessibleOrganizationUnits || [];
    }

    try {
      const headers: Record<string, string> = { ...(options?.headers || {}) };
      if (options?.tenantId) {
        headers['__tenant'] = options.tenantId;
      }
      const { data } = await apiClient.get<PagedResultDto<OrganizationUnitLookupDto>>(UNITS_ENDPOINT, {
        params: { maxResultCount: 1000 },
        headers,
      });
      return getItems(data);
    } catch {
      const ctx = await this.getContext();
      return ctx.accessibleOrganizationUnits || [];
    }
  },

  async getRoots(): Promise<OrganizationUnitLookupDto[]> {
    try {
      const { data } = await apiClient.get<{ items: OrganizationUnitLookupDto[] }>(`${UNITS_ENDPOINT}/roots`);
      return getItems(data);
    } catch {
      const all = await this.getAll();
      return all.filter((u) => !u.parentId);
    }
  },

  async getChildren(parentId: string): Promise<OrganizationUnitLookupDto[]> {
    try {
      const { data } = await apiClient.get<{ items: OrganizationUnitLookupDto[] }>(`${UNITS_ENDPOINT}/children`, {
        params: { parentId },
      });
      return getItems(data);
    } catch {
      const all = await this.getAll();
      return all.filter((u) => u.parentId === parentId);
    }
  },

  async getContext(forceRefresh = false): Promise<OrganizationUnitContextDto> {
    if (forceRefresh) {
      this.resetContextCache();
    }
    if (contextRequest) return contextRequest;

    contextRequest = (async () => {
      try {
        const { data } = await apiClient.get<OrganizationUnitContextDto>(`${CONTEXT_ENDPOINT}/current-ou`);
        return data;
      } catch (error) {
        try {
          const { data } = await apiClient.get<PagedResultDto<OrganizationUnitLookupDto>>(UNITS_ENDPOINT, {
            params: { maxResultCount: 1000 },
          });
          const units = getItems(data);
          const storedOuId = localStorage.getItem('__ou_id');
          const activeOu = units.find((o) => o.id === storedOuId);

          return {
            currentOrganizationUnitId: activeOu ? activeOu.id : (storedOuId || null),
            currentOrganizationUnitDisplayName: activeOu ? activeOu.displayName : (storedOuId ? 'Seçili Şube' : null),
            accessibleOrganizationUnitIds: units.map((o) => o.id),
            accessibleOrganizationUnits: units,
          };
        } catch {
          const storedOuId = localStorage.getItem('__ou_id');
          return {
            currentOrganizationUnitId: storedOuId || null,
            currentOrganizationUnitDisplayName: storedOuId ? 'Seçili Şube' : null,
            accessibleOrganizationUnitIds: [],
            accessibleOrganizationUnits: [],
          };
        }
      }
    })();

    return contextRequest;
  },

  async setCurrentOrganizationUnit(ouId: string): Promise<void> {
    localStorage.setItem('__ou_id', ouId);
    this.resetContextCache();
    try {
      await apiClient.post(`${CONTEXT_ENDPOINT}/set-current-ou`, {
        organizationUnitId: ouId,
      });
    } catch (error) {
      console.warn('SetCurrentOrganizationUnit API çağrısı uyarısı:', error);
    }
  },

  async clearCurrentOrganizationUnit(): Promise<void> {
    localStorage.removeItem('__ou_id');
    this.resetContextCache();
    try {
      await apiClient.delete(`${CONTEXT_ENDPOINT}/clear-current-ou`);
    } catch (error) {
      console.warn('ClearCurrentOrganizationUnit API çağrısı uyarısı:', error);
    }
  },

  async getPage(input: OrganizationUnitListInput = {}): Promise<PagedResultDto<OrganizationUnitDto>> {
    const { data } = await apiClient.get<PagedResultDto<OrganizationUnitDto>>(UNITS_ENDPOINT, { params: input });
    return data;
  },

  async get(id: string): Promise<OrganizationUnitDto> {
    const { data } = await apiClient.get<OrganizationUnitDto>(`${UNITS_ENDPOINT}/${id}`);
    return data;
  },

  async create(input: CreateOrganizationUnitDto): Promise<OrganizationUnitDto> {
    const { data } = await apiClient.post<OrganizationUnitDto>(UNITS_ENDPOINT, input);
    return data;
  },

  async update(id: string, input: UpdateOrganizationUnitDto): Promise<OrganizationUnitDto> {
    const { data } = await apiClient.put<OrganizationUnitDto>(`${UNITS_ENDPOINT}/${id}`, input);
    return data;
  },

  async move(id: string, input: MoveOrganizationUnitDto): Promise<OrganizationUnitDto> {
    const { data } = await apiClient.put<OrganizationUnitDto>(`${UNITS_ENDPOINT}/${id}/move`, input);
    return data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`${UNITS_ENDPOINT}/${id}`);
  },

  async getUsers(id: string, input: OrganizationUnitUsersInput = {}): Promise<PagedResultDto<OrganizationUnitUserDto>> {
    const { data } = await apiClient.get<PagedResultDto<OrganizationUnitUserDto>>(`${UNITS_ENDPOINT}/${id}/users`, { params: input });
    return data;
  },

  async getAvailableUsers(input: OrganizationUnitUsersInput): Promise<PagedResultDto<UserLookupDto>> {
    const { data } = await apiClient.get<PagedResultDto<UserLookupDto>>(`${UNITS_ENDPOINT}/available-users`, { params: input });
    return data;
  },

  async addUser(id: string, userId: string): Promise<void> {
    await apiClient.post(`${UNITS_ENDPOINT}/${id}/users`, { userId });
  },

  async removeUser(id: string, userId: string): Promise<void> {
    await apiClient.delete(`${UNITS_ENDPOINT}/${id}/users/${userId}`);
  },
};

export default organizationUnitService;
