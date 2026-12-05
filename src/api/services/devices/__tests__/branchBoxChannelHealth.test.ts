import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import { branchBoxService } from '../branchBoxService';
import { hostBranchBoxService } from '../hostBranchBoxService';
import { BranchBoxChannel, BranchBoxChannelState } from '../branchBoxChannelHealthTypes';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('BranchBox Channel Health Services (REST-330 / FED-184)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('branchBoxService (Tenant)', () => {
    it('getChannelHealth calls GET /devices/branch-boxes/channel-health with params', async () => {
      const mockResult = {
        isEnabled: true,
        totalCount: 1,
        items: [
          {
            branchBoxId: 'box-1',
            tenantId: 'tenant-1',
            organizationUnitId: 'ou-1',
            name: 'Kadıköy Box',
            status: 'Active',
            isOnline: true,
            worstState: BranchBoxChannelState.Healthy,
            channels: [],
          },
        ],
      };

      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockResult });

      const res = await branchBoxService.getChannelHealth({ organizationUnitId: 'ou-1' });

      expect(apiClient.get).toHaveBeenCalledWith('/devices/branch-boxes/channel-health', {
        params: { organizationUnitId: 'ou-1' },
      });
      expect(res.isEnabled).toBe(true);
      expect(res.items).toHaveLength(1);
    });

    it('getChannelHealthHistory calls GET /devices/branch-boxes/{id}/channel-health/history', async () => {
      const mockHistory = {
        totalCount: 1,
        items: [
          {
            id: 'h-1',
            branchBoxId: 'box-1',
            channel: BranchBoxChannel.Catalog,
            occurredAt: '2026-09-18T12:00:00Z',
            errorCode: 'Sync:Catalog:FeedGap',
            errorSummary: 'Sequence gap detected',
            correlationId: 'cid-123',
            deadLetterCount: 0,
            fullResyncRequired: false,
          },
        ],
      };

      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockHistory });

      const res = await branchBoxService.getChannelHealthHistory('box-1', {
        channel: BranchBoxChannel.Catalog,
        skipCount: 0,
        maxResultCount: 15,
      });

      expect(apiClient.get).toHaveBeenCalledWith('/devices/branch-boxes/box-1/channel-health/history', {
        params: { channel: BranchBoxChannel.Catalog, skipCount: 0, maxResultCount: 15 },
      });
      expect(res.items).toHaveLength(1);
      expect(res.items[0].errorCode).toBe('Sync:Catalog:FeedGap');
    });
  });

  describe('hostBranchBoxService (Host)', () => {
    it('getChannelHealth calls GET /host/devices/branch-boxes/channel-health with tenantId filter', async () => {
      const mockResult = {
        isEnabled: true,
        totalCount: 2,
        items: [],
      };

      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockResult });

      const res = await hostBranchBoxService.getChannelHealth({ tenantId: 'tenant-42' });

      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-boxes/channel-health', {
        params: { tenantId: 'tenant-42' },
      });
      expect(res.isEnabled).toBe(true);
    });

    it('getChannelHealthHistory calls GET /host/devices/branch-boxes/{id}/channel-health/history', async () => {
      const mockHistory = {
        totalCount: 0,
        items: [],
      };

      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockHistory });

      const res = await hostBranchBoxService.getChannelHealthHistory('box-99');

      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-boxes/box-99/channel-health/history', {
        params: undefined,
      });
      expect(res.totalCount).toBe(0);
    });
  });
});
