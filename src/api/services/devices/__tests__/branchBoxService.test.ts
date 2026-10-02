import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import { branchBoxService, type BranchBoxDto } from '../branchBoxService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('branchBoxService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getList calls /devices/branch-boxes and returns data', async () => {
    const mockBoxes: BranchBoxDto[] = [
      {
        id: 'box-1',
        organizationUnitId: 'ou-1',
        organizationUnitName: 'Kadıköy Şubesi',
        name: 'Kasa Kutu 1',
        status: 'Enrolled',
        isOnline: true,
        isCutoverLocked: false,
        isBranchAuthorityHeld: false,
        isRecoveryRequired: false,
        bootstrapRunAppliedSectionCount: 0,
        bootstrapRunAppliedRecordCount: 0,
      },
    ];

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockBoxes });

    const result = await branchBoxService.getList({ tenantId: 't-1' });

    expect(apiClient.get).toHaveBeenCalledWith('/devices/branch-boxes', {
      params: { tenantId: 't-1' },
    });
    expect(result).toEqual(mockBoxes);
  });

  it('get calls /devices/branch-boxes/{id} and returns data', async () => {
    const mockBox: BranchBoxDto = {
      id: 'box-123',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Kadıköy Şubesi',
      name: 'Kasa Kutu 1',
      status: 'Syncing',
      isOnline: true,
      isCutoverLocked: true,
      isBranchAuthorityHeld: false,
      isRecoveryRequired: false,
      bootstrapRunAppliedSectionCount: 3,
      bootstrapRunAppliedRecordCount: 1540,
      bootstrapRunCurrentSectionName: 'Orders',
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockBox });

    const result = await branchBoxService.get('box-123');

    expect(apiClient.get).toHaveBeenCalledWith('/devices/branch-boxes/box-123');
    expect(result).toEqual(mockBox);
  });

  it('register calls POST /devices/branch-boxes', async () => {
    const input = { tenantId: 't-1', organizationUnitId: 'ou-1', name: 'Yeni Kutu' };
    const mockRes = { id: 'box-new', ...input, status: 'Pending' as const };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: mockRes });

    const result = await branchBoxService.register(input);
    expect(apiClient.post).toHaveBeenCalledWith('/devices/branch-boxes', input);
    expect(result.id).toBe('box-new');
  });

  it('createEnrollmentToken calls POST /devices/branch-boxes/{id}/enrollment-token', async () => {
    const mockRes = { branchBoxId: 'box-1', token: 'secret-token-xyz', expiresAt: '2026-09-13T12:00:00Z' };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: mockRes });

    const result = await branchBoxService.createEnrollmentToken('box-1');
    expect(apiClient.post).toHaveBeenCalledWith('/devices/branch-boxes/box-1/enrollment-token');
    expect(result.token).toBe('secret-token-xyz');
  });

  it('prepareBootstrap calls POST /sync/bootstrap/prepare', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
    await branchBoxService.prepareBootstrap('box-1');
    expect(apiClient.post).toHaveBeenCalledWith('/sync/bootstrap/prepare', { boxId: 'box-1' });
  });

  it('regeneratePackage calls POST /sync/bootstrap/regenerate-package', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
    await branchBoxService.regeneratePackage('box-1');
    expect(apiClient.post).toHaveBeenCalledWith('/sync/bootstrap/regenerate-package', { boxId: 'box-1' });
  });

  it('activate calls POST /devices/branch-boxes/{id}/activate', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
    await branchBoxService.activate('box-1');
    expect(apiClient.post).toHaveBeenCalledWith('/devices/branch-boxes/box-1/activate');
  });

  it('emergencyRevoke calls POST /devices/branch-boxes/{id}/emergency-revoke with reason', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
    await branchBoxService.emergencyRevoke('box-1', { reason: 'Hardware damage' });
    expect(apiClient.post).toHaveBeenCalledWith('/devices/branch-boxes/box-1/emergency-revoke', {
      reason: 'Hardware damage',
    });
  });

  it('completeRecovery calls POST /devices/branch-boxes/{id}/complete-recovery with reason', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
    await branchBoxService.completeRecovery('box-1', { reason: 'Recovery completed successfully' });
    expect(apiClient.post).toHaveBeenCalledWith('/devices/branch-boxes/box-1/complete-recovery', {
      reason: 'Recovery completed successfully',
    });
  });
});
