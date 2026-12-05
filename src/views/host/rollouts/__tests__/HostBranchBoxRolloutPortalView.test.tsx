import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { HostBranchBoxRolloutPortalView } from '../HostBranchBoxRolloutPortalView';
import { branchBoxRolloutService } from '../../../../api/services/devices/branchBoxRolloutService';
import { tenantManagementService } from '../../../../api/services/tenant/tenantManagementService';

const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

const mockL = (key: string, def?: string) => def || key;
const mockLocalization = { l: mockL };

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => mockLocalization,
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../../api/services/tenant/tenantManagementService', () => ({
  tenantManagementService: {
    getTenants: vi.fn().mockResolvedValue({ items: [] }),
  },
  getTenantDisplayName: (t: any) => t.name,
}));

vi.mock('../../../../api/services/devices/branchBoxRolloutService', () => ({
  branchBoxRolloutService: {
    getPlans: vi.fn(),
    getReleases: vi.fn(),
    getCompliance: vi.fn(),
    getAuditLogs: vi.fn(),
  },
  BranchBoxRing: { Canary: 1, Early: 2, General: 3 },
  BranchBoxRolloutStatus: { Draft: 1, Running: 2, Paused: 3, Halted: 4, Completed: 5, Cancelled: 6 },
}));

describe('HostBranchBoxRolloutPortalView (FED-185)', () => {
  const mockPlans = [
    {
      id: 'plan-1',
      name: 'Pilot 2026-Q3',
      targetVersion: '1.6.0',
      status: 2, // Running
      currentRing: 1, // Canary
      failureThresholdPercent: 20,
      progress: {
        assigned: 10,
        pending: 2,
        applying: 3,
        healthy: 5,
        failed: 0,
      },
    },
  ];

  const mockReleases = [
    {
      id: 'rel-1',
      version: '1.6.0',
      packageId: 'pkg-1',
      runtimeIdentifier: 'win-x64',
      targetSchemaVersion: '2026.1',
      packageSizeBytes: 79 * 1024 * 1024,
      signingKeyId: 'prod-2026',
      publishedAt: '2026-09-18T12:00:00Z',
      status: 1,
      isSecurityRequired: true,
    },
  ];

  const mockCompliance = {
    minimumSafeVersion: '1.6.0',
    boxes: [
      {
        branchBoxId: 'box-legacy',
        name: 'Beşiktaş Şube',
        reportedVersion: '1.4.0',
        canSelfUpdate: false, // Elle kurulmalı
        targetVersion: '1.6.0',
        targetSource: 3, // Security
        reportedState: 9, // Blocked
        reportedErrorCode: 'Rollout:SigningKeyMissing',
      },
      {
        branchBoxId: 'box-modern',
        name: 'Kadıköy Şube',
        reportedVersion: '1.5.0',
        canSelfUpdate: true,
        targetVersion: '1.6.0',
        targetSource: 3,
        reportedState: 6, // Healthy
      },
    ],
  };

  const mockAuditLogs = {
    totalCount: 1,
    items: [
      {
        id: 'log-1',
        operation: 11, // PlanStarted
        reason: 'Initial rollout',
        detail: 'Canary ring opened',
        creationTime: '2026-09-18T13:00:00Z',
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(branchBoxRolloutService.getPlans).mockResolvedValue(mockPlans as any);
    vi.mocked(branchBoxRolloutService.getReleases).mockResolvedValue(mockReleases as any);
    vi.mocked(branchBoxRolloutService.getCompliance).mockResolvedValue(mockCompliance as any);
    vi.mocked(branchBoxRolloutService.getAuditLogs).mockResolvedValue(mockAuditLogs as any);
  });

  it('renders page header and stat cards with rollout data', async () => {
    render(<HostBranchBoxRolloutPortalView />);

    await waitFor(() => {
      expect(screen.getAllByText('Filo Yazılım Dağıtımı').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByText(/1\.6\.0/).length).toBeGreaterThan(0);
    expect(screen.getByText('Pilot 2026-Q3')).toBeDefined();
  });

  it('switches to Sürümler tab and displays release table', async () => {
    render(<HostBranchBoxRolloutPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Pilot 2026-Q3')).toBeDefined();
    });

    const releasesTab = screen.getByRole('button', { name: /Sürümler/i });
    fireEvent.click(releasesTab);

    expect(screen.getByText('win-x64')).toBeDefined();
    expect(screen.getByText('prod-2026')).toBeDefined();
  });

  it('switches to Uyum Raporu tab and highlights elle kurulmalı (no-agent) boxes', async () => {
    render(<HostBranchBoxRolloutPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Pilot 2026-Q3')).toBeDefined();
    });

    const complianceTab = screen.getByRole('button', { name: /Uyum Raporu/i });
    fireEvent.click(complianceTab);

    expect(screen.getByText('Beşiktaş Şube')).toBeDefined();
    expect(screen.getByText(/Elle kurulmalı \(no-agent\)/)).toBeDefined();
    expect(screen.getByText('Kendini günceller')).toBeDefined();
  });

  it('switches to Denetim Günlüğü tab and displays audit log entries', async () => {
    render(<HostBranchBoxRolloutPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Pilot 2026-Q3')).toBeDefined();
    });

    const auditTab = screen.getByRole('button', { name: /Denetim Günlüğü/i });
    fireEvent.click(auditTab);

    expect(screen.getByText('Initial rollout')).toBeDefined();
    expect(screen.getByText('Canary ring opened')).toBeDefined();
  });

  it('navigates to branch boxes page when clicking Kutu Listesi button', async () => {
    render(<HostBranchBoxRolloutPortalView />);

    await waitFor(() => {
      expect(screen.getByText('Kutu Listesi')).toBeDefined();
    });

    fireEvent.click(screen.getByText('Kutu Listesi'));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/host/branch-boxes' });
  });
});
