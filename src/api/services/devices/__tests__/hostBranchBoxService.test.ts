import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { hostBranchBoxService } from '../hostBranchBoxService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('hostBranchBoxService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('açık kiracı onayını host rotasından okur', async () => {
    const authorization = {
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      approvedByUserId: 'user-1',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      isOpen: true,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: authorization });

    const result = await hostBranchBoxService.getOpenCutoverAuthorization('box-1');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/host/sync/cutover-authorizations/by-box/box-1/open'
    );
    expect(result).toEqual(authorization);
  });

  it('kiracının şubelerini __tenant başlığı yerine host rotasından okur', async () => {
    const units = [{ id: 'ou-1', displayName: 'Kadıköy', code: '00001', parentId: null }];
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: units });

    const result = await hostBranchBoxService.getTenantOrganizationUnits('tenant-1');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/host/devices/branch-boxes/tenants/tenant-1/organization-units'
    );
    expect(result).toEqual(units);
  });
});
