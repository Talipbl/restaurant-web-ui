import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import { cutoverAuthorizationService } from '../cutoverAuthorizationService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('cutoverAuthorizationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('approve calls POST /sync/cutover-authorizations', async () => {
    const mockAuth = {
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      approvedByUserId: 'user-1',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      isOpen: true,
    };

    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: mockAuth });

    const result = await cutoverAuthorizationService.approve({ boxId: 'box-1' });

    expect(apiClient.post).toHaveBeenCalledWith('/sync/cutover-authorizations', { boxId: 'box-1' });
    expect(result).toEqual(mockAuth);
  });

  it('revoke calls POST /sync/cutover-authorizations/{id}/revoke', async () => {
    const mockAuth = {
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      approvedByUserId: 'user-1',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      revokedAt: '2026-09-12T12:00:00Z',
      revokeReason: 'Fikir değişikliği',
      isOpen: false,
    };

    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: mockAuth });

    const result = await cutoverAuthorizationService.revoke('auth-1', { reason: 'Fikir değişikliği' });

    expect(apiClient.post).toHaveBeenCalledWith('/sync/cutover-authorizations/auth-1/revoke', { reason: 'Fikir değişikliği' });
    expect(result).toEqual(mockAuth);
  });

  it('getOpenForBox calls GET /sync/cutover-authorizations/by-box/{boxId}/open', async () => {
    const mockAuth = {
      id: 'auth-1',
      organizationUnitId: 'ou-1',
      branchBoxId: 'box-1',
      approvedByUserId: 'user-1',
      approvedAt: '2026-09-12T10:00:00Z',
      expiresAt: '2026-09-13T10:00:00Z',
      isOpen: true,
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockAuth });

    const result = await cutoverAuthorizationService.getOpenForBox('box-1');

    expect(apiClient.get).toHaveBeenCalledWith('/sync/cutover-authorizations/by-box/box-1/open');
    expect(result).toEqual(mockAuth);
  });

  it('getListForBox calls GET /sync/cutover-authorizations/by-box/{boxId}', async () => {
    const mockList = [
      {
        id: 'auth-1',
        organizationUnitId: 'ou-1',
        branchBoxId: 'box-1',
        approvedByUserId: 'user-1',
        approvedAt: '2026-09-12T10:00:00Z',
        expiresAt: '2026-09-13T10:00:00Z',
        isOpen: false,
        consumedAt: '2026-09-12T11:00:00Z',
      },
    ];

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockList });

    const result = await cutoverAuthorizationService.getListForBox('box-1');

    expect(apiClient.get).toHaveBeenCalledWith('/sync/cutover-authorizations/by-box/box-1');
    expect(result).toEqual(mockList);
  });

  it('abortCutover calls POST /sync/bootstrap/abort-cutover', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });

    await cutoverAuthorizationService.abortCutover({ boxId: 'box-1', reason: 'Teknik arıza nedeniyle geçiş iptali' });

    expect(apiClient.post).toHaveBeenCalledWith('/sync/bootstrap/abort-cutover', {
      boxId: 'box-1',
      reason: 'Teknik arıza nedeniyle geçiş iptali',
    });
  });

  it('getReadiness calls GET /sync/bootstrap/readiness/{boxId}', async () => {
    const mockReadiness = {
      openOrderCount: 0,
      openCashSessionCount: 0,
      isBusinessDayOpen: false,
      isSatisfied: true,
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockReadiness });

    const result = await cutoverAuthorizationService.getReadiness('box-1');

    expect(apiClient.get).toHaveBeenCalledWith('/sync/bootstrap/readiness/box-1');
    expect(result).toEqual(mockReadiness);
  });
});
