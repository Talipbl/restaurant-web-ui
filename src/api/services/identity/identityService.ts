import apiClient from "../../apiClient";
import type { PagedResultDto } from "../shared/pagedResultDto";

export interface IdentityUserDto {
  id: string;
  userName: string;
  name?: string;
  surname?: string;
  email?: string;
  phoneNumber?: string;
  isActive: boolean;
  lockoutEnabled: boolean;
  lockoutEnd?: string | null;
  roleNames?: string[];
}

export interface IdentityRoleDto {
  id: string;
  name: string;
  isDefault: boolean;
  isPublic: boolean;
}

export interface IdentityListInput {
  filter?: string;
  roleId?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface CreateIdentityUserDto {
  userName: string;
  name?: string;
  surname?: string;
  email?: string;
  phoneNumber?: string;
  password: string;
  roleNames: string[];
}

export interface UpdateIdentityUserDto extends Omit<
  CreateIdentityUserDto,
  "password"
> {
  isActive: boolean;
}

export interface CreateIdentityRoleDto {
  name: string;
  isDefault: boolean;
  isPublic: boolean;
}

const USERS_ENDPOINT = "/identity/users";
const ROLES_ENDPOINT = "/identity/roles";

export const identityService = {
  async getUsers(
    input: IdentityListInput = {},
  ): Promise<PagedResultDto<IdentityUserDto>> {
    const { data } = await apiClient.get<PagedResultDto<IdentityUserDto>>(
      USERS_ENDPOINT,
      { params: input },
    );
    return data;
  },

  async getUser(id: string): Promise<IdentityUserDto> {
    const { data } = await apiClient.get<IdentityUserDto>(
      `${USERS_ENDPOINT}/${id}`,
    );
    return data;
  },

  async createUser(input: CreateIdentityUserDto): Promise<IdentityUserDto> {
    const { data } = await apiClient.post<IdentityUserDto>(
      USERS_ENDPOINT,
      input,
    );
    return data;
  },

  async updateUser(
    id: string,
    input: UpdateIdentityUserDto,
  ): Promise<IdentityUserDto> {
    const { data } = await apiClient.put<IdentityUserDto>(
      `${USERS_ENDPOINT}/${id}`,
      input,
    );
    return data;
  },

  async deleteUser(id: string): Promise<void> {
    await apiClient.delete(`${USERS_ENDPOINT}/${id}`);
  },

  async getRoles(
    input: IdentityListInput = {},
  ): Promise<PagedResultDto<IdentityRoleDto>> {
    const { data } = await apiClient.get<PagedResultDto<IdentityRoleDto>>(
      ROLES_ENDPOINT,
      { params: input },
    );
    return data;
  },

  async getRole(id: string): Promise<IdentityRoleDto> {
    const { data } = await apiClient.get<IdentityRoleDto>(
      `${ROLES_ENDPOINT}/${id}`,
    );
    return data;
  },

  async createRole(input: CreateIdentityRoleDto): Promise<IdentityRoleDto> {
    const { data } = await apiClient.post<IdentityRoleDto>(
      ROLES_ENDPOINT,
      input,
    );
    return data;
  },

  async updateRole(
    id: string,
    input: CreateIdentityRoleDto,
  ): Promise<IdentityRoleDto> {
    const { data } = await apiClient.put<IdentityRoleDto>(
      `${ROLES_ENDPOINT}/${id}`,
      input,
    );
    return data;
  },

  async deleteRole(id: string): Promise<void> {
    await apiClient.delete(`${ROLES_ENDPOINT}/${id}`);
  },
};

export default identityService;
