import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import {
  branchBoxRolloutService,
  BranchBoxRing,
} from '../branchBoxRolloutService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('branchBoxRolloutService (REST-331 / FED-185)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Releases endpoints', () => {
    it('getReleases calls GET /host/devices/branch-box-releases', async () => {
      const mockReleases = [
        { id: 'rel-1', version: '1.6.0', status: 1 },
        { id: 'rel-2', version: '1.5.0', status: 2 },
      ];
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockReleases });

      const result = await branchBoxRolloutService.getReleases();
      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-box-releases');
      expect(result).toEqual(mockReleases);
    });

    it('uploadRelease posts multipart FormData to /host/devices/branch-box-releases', async () => {
      const file = new File(['mock zip content'], 'release-1.6.0.zip', { type: 'application/zip' });
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: { id: 'rel-3', version: '1.6.0' },
      });

      const onProgress = vi.fn();
      const result = await branchBoxRolloutService.uploadRelease(
        { package: file, isSecurityRequired: true, notes: 'Security update' },
        onProgress
      );

      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-box-releases',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      );
      expect(result.version).toBe('1.6.0');
    });

    it('withdrawRelease calls POST /host/devices/branch-box-releases/{id}/withdraw with reason', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: { id: 'rel-1', status: 2 },
      });

      const result = await branchBoxRolloutService.withdrawRelease('rel-1', 'Critical bug detected');
      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-box-releases/rel-1/withdraw',
        { reason: 'Critical bug detected' }
      );
      expect(result.status).toBe(2);
    });

    it('setSecurityRequired calls PUT /host/devices/branch-box-releases/{id}/security-required', async () => {
      vi.mocked(apiClient.put).mockResolvedValueOnce({
        data: { id: 'rel-1', isSecurityRequired: true },
      });

      const result = await branchBoxRolloutService.setSecurityRequired('rel-1', {
        isSecurityRequired: true,
        reason: 'Zero-day fix',
      });
      expect(apiClient.put).toHaveBeenCalledWith(
        '/host/devices/branch-box-releases/rel-1/security-required',
        { isSecurityRequired: true, reason: 'Zero-day fix' }
      );
      expect(result.isSecurityRequired).toBe(true);
    });
  });

  describe('Rollout Plans endpoints', () => {
    it('getPlans calls GET /host/devices/branch-box-rollouts', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [{ id: 'plan-1', name: 'Q3 Rollout' }] });
      const result = await branchBoxRolloutService.getPlans();
      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-box-rollouts');
      expect(result).toHaveLength(1);
    });

    it('createPlan calls POST /host/devices/branch-box-rollouts with correct payload', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-2', name: 'Canary Test' } });
      const result = await branchBoxRolloutService.createPlan({
        name: 'Canary Test',
        releaseId: 'rel-1',
        failureThresholdPercent: 25,
      });
      expect(apiClient.post).toHaveBeenCalledWith('/host/devices/branch-box-rollouts', {
        name: 'Canary Test',
        releaseId: 'rel-1',
        failureThresholdPercent: 25,
      });
      expect(result.name).toBe('Canary Test');
    });

    it('startPlan calls POST /host/devices/branch-box-rollouts/{id}/start', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-1', status: 2 } });
      const result = await branchBoxRolloutService.startPlan('plan-1');
      expect(apiClient.post).toHaveBeenCalledWith('/host/devices/branch-box-rollouts/plan-1/start');
      expect(result.status).toBe(2);
    });

    it('advancePlan calls POST /host/devices/branch-box-rollouts/{id}/advance', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-1', currentRing: 2 } });
      const result = await branchBoxRolloutService.advancePlan('plan-1');
      expect(apiClient.post).toHaveBeenCalledWith('/host/devices/branch-box-rollouts/plan-1/advance');
      expect(result.currentRing).toBe(2);
    });

    it('pausePlan calls POST /host/devices/branch-box-rollouts/{id}/pause with optional reason', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-1', status: 3 } });
      const result = await branchBoxRolloutService.pausePlan('plan-1', 'Maintenance check');
      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-box-rollouts/plan-1/pause',
        { reason: 'Maintenance check' }
      );
      expect(result.status).toBe(3);
    });

    it('resumePlan calls POST /host/devices/branch-box-rollouts/{id}/resume with reason', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-1', status: 2 } });
      const result = await branchBoxRolloutService.resumePlan('plan-1', 'Issue resolved');
      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-box-rollouts/plan-1/resume',
        { reason: 'Issue resolved' }
      );
      expect(result.status).toBe(2);
    });

    it('cancelPlan calls POST /host/devices/branch-box-rollouts/{id}/cancel with reason', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'plan-1', status: 6 } });
      const result = await branchBoxRolloutService.cancelPlan('plan-1', 'Rollback decision');
      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-box-rollouts/plan-1/cancel',
        { reason: 'Rollback decision' }
      );
      expect(result.status).toBe(6);
    });

    it('getCompliance calls GET /host/devices/branch-box-rollouts/compliance', async () => {
      const mockCompliance = {
        minimumSafeVersion: '1.6.0',
        boxes: [
          {
            branchBoxId: 'box-1',
            name: 'Kadıköy Box',
            reportedVersion: '1.4.0',
            canSelfUpdate: false,
          },
        ],
      };
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockCompliance });

      const result = await branchBoxRolloutService.getCompliance();
      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-box-rollouts/compliance');
      expect(result.minimumSafeVersion).toBe('1.6.0');
      expect(result.boxes[0].canSelfUpdate).toBe(false);
    });
  });

  describe('Single box Desired State & Ring', () => {
    it('getBoxDesiredState calls GET /host/devices/branch-boxes/{id}/desired-state', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: { branchBoxId: 'box-1', targetVersion: '1.6.0' },
      });
      const result = await branchBoxRolloutService.getBoxDesiredState('box-1');
      expect(apiClient.get).toHaveBeenCalledWith('/host/devices/branch-boxes/box-1/desired-state');
      expect(result?.targetVersion).toBe('1.6.0');
    });

    it('assignToBox calls PUT /host/devices/branch-boxes/{id}/desired-state', async () => {
      vi.mocked(apiClient.put).mockResolvedValueOnce({
        data: { branchBoxId: 'box-1', targetVersion: '1.6.0' },
      });
      const result = await branchBoxRolloutService.assignToBox('box-1', {
        releaseId: 'rel-1',
        reason: 'Direct assignment',
      });
      expect(apiClient.put).toHaveBeenCalledWith(
        '/host/devices/branch-boxes/box-1/desired-state',
        { releaseId: 'rel-1', reason: 'Direct assignment' }
      );
      expect(result.targetVersion).toBe('1.6.0');
    });

    it('clearBoxAssignment calls POST /host/devices/branch-boxes/{id}/desired-state/clear', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });
      await branchBoxRolloutService.clearBoxAssignment('box-1', 'Resetting target');
      expect(apiClient.post).toHaveBeenCalledWith(
        '/host/devices/branch-boxes/box-1/desired-state/clear',
        { reason: 'Resetting target' }
      );
    });

    it('setBoxRing calls PUT /host/devices/branch-boxes/{id}/ring', async () => {
      vi.mocked(apiClient.put).mockResolvedValueOnce({ data: {} });
      await branchBoxRolloutService.setBoxRing('box-1', { ring: BranchBoxRing.Canary });
      expect(apiClient.put).toHaveBeenCalledWith('/host/devices/branch-boxes/box-1/ring', {
        ring: BranchBoxRing.Canary,
      });
    });
  });
});
