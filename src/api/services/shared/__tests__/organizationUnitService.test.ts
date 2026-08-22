import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import organizationUnitService from '../organizationUnitService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('organizationUnitService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    organizationUnitService.resetContextCache();
    localStorage.clear();
  });

  it('getContext calls /shared/organization-unit-contexts/current-ou', async () => {
    const mockContext = {
      currentOrganizationUnitId: 'ou-123',
      currentOrganizationUnitDisplayName: 'Karaköy Şubesi',
      accessibleOrganizationUnitIds: ['ou-123'],
      accessibleOrganizationUnits: [{ id: 'ou-123', displayName: 'Karaköy Şubesi' }],
    };

    (apiClient.get as any).mockResolvedValueOnce({ data: mockContext });

    const result = await organizationUnitService.getContext();
    expect(apiClient.get).toHaveBeenCalledWith('/shared/organization-unit-contexts/current-ou');
    expect(result.currentOrganizationUnitId).toBe('ou-123');
  });

  it('setCurrentOrganizationUnit posts to set-current-ou and stores in localStorage', async () => {
    (apiClient.post as any).mockResolvedValueOnce({ data: {} });

    await organizationUnitService.setCurrentOrganizationUnit('ou-456');

    expect(localStorage.getItem('__ou_id')).toBe('ou-456');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/shared/organization-unit-contexts/set-current-ou',
      { organizationUnitId: 'ou-456' }
    );
  });

  it('clearCurrentOrganizationUnit sends DELETE request and clears localStorage', async () => {
    localStorage.setItem('__ou_id', 'ou-123');
    (apiClient.delete as any).mockResolvedValueOnce({ data: {} });

    await organizationUnitService.clearCurrentOrganizationUnit();

    expect(localStorage.getItem('__ou_id')).toBeNull();
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/shared/organization-unit-contexts/clear-current-ou'
    );
  });

  it('getPage requests the ABP paged organization-unit contract', async () => {
    const page = { totalCount: 1, items: [{ id: 'ou-1', displayName: 'Merkez', memberCount: 2, childCount: 0 }] };
    (apiClient.get as any).mockResolvedValueOnce({ data: page });

    await expect(organizationUnitService.getPage({ filter: 'Merkez', skipCount: 10, maxResultCount: 20 }))
      .resolves.toEqual(page);

    expect(apiClient.get).toHaveBeenCalledWith('/shared/organization-units', {
      params: { filter: 'Merkez', skipCount: 10, maxResultCount: 20 },
    });
  });

  it('getUsers takes organization-unit id from the route and sends paging as query parameters', async () => {
    (apiClient.get as any).mockResolvedValueOnce({ data: { totalCount: 0, items: [] } });

    await organizationUnitService.getUsers('ou-1', { filter: 'ayse', maxResultCount: 10 });

    expect(apiClient.get).toHaveBeenCalledWith('/shared/organization-units/ou-1/users', {
      params: { filter: 'ayse', maxResultCount: 10 },
    });
  });
});
