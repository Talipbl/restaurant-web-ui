import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import BranchBoxChannelHealthTable from '../BranchBoxChannelHealthTable';
import {
  BranchBoxChannel,
  BranchBoxChannelState,
  type BranchBoxChannelHealthDto,
} from '../../../../../api/services/devices/branchBoxChannelHealthTypes';

vi.mock('../../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, fallback?: string, _res?: string, params?: any[]) => {
      if (params && fallback) {
        return fallback.replace('{0}', String(params[0]));
      }
      return fallback || _key;
    },
  }),
}));

vi.mock('../../../../../api/services/devices/branchBoxService', () => ({
  branchBoxService: {
    getChannelHealthHistory: vi.fn().mockResolvedValue({ totalCount: 0, items: [] }),
  },
}));

describe('BranchBoxChannelHealthTable', () => {
  const mockChannels: BranchBoxChannelHealthDto[] = [
    {
      channel: BranchBoxChannel.Catalog,
      state: BranchBoxChannelState.Healthy,
      isDisabled: false,
      fullResyncRequired: false,
      capabilityVersion: 2,
      targetVersion: 'v1.5',
      appliedVersion: 'v1.5',
      targetSequence: 100,
      appliedSequence: 100,
      sequenceLag: 0,
      lastSuccessAt: '2026-09-18T10:00:00Z',
      lastAttemptAt: '2026-09-18T10:00:00Z',
      consecutiveFailureCount: 0,
      pendingCount: 0,
      deadLetterCount: 0,
    },
    {
      channel: BranchBoxChannel.Definitions,
      state: BranchBoxChannelState.Failed,
      isDisabled: false,
      fullResyncRequired: true,
      capabilityVersion: 1,
      targetSequence: 50,
      appliedSequence: 40,
      sequenceLag: 10,
      lastSuccessAt: '2026-09-18T08:00:00Z',
      lastAttemptAt: '2026-09-18T09:30:00Z',
      consecutiveFailureCount: 3,
      errorCode: 'Sync:Definitions:ParseError',
      errorSummary: 'Invalid recipe definition',
      correlationId: 'cid-987654321',
      errorSince: '2026-09-18T09:00:00Z',
      pendingCount: 5,
      deadLetterCount: 2,
    },
    {
      channel: BranchBoxChannel.SoftwareRollout,
      state: BranchBoxChannelState.Unknown,
      isDisabled: true,
      fullResyncRequired: false,
      capabilityVersion: 0,
      consecutiveFailureCount: 0,
      pendingCount: 0,
      deadLetterCount: 0,
    },
  ];

  it('renders all 8 channel rows even if only partial channels are provided', () => {
    render(
      <BranchBoxChannelHealthTable
        boxId="box-1"
        boxName="Test Box"
        channels={mockChannels}
      />
    );

    expect(screen.getByTestId('channel-row-1')).toBeInTheDocument(); // Catalog
    expect(screen.getByTestId('channel-row-4')).toBeInTheDocument(); // Definitions
    expect(screen.getByTestId('channel-row-6')).toBeInTheDocument(); // SoftwareRollout
    expect(screen.getByTestId('channel-row-8')).toBeInTheDocument(); // BootstrapRecovery
  });

  it('displays fullResyncRequired warning distinctly without being masked by state', () => {
    render(
      <BranchBoxChannelHealthTable
        boxId="box-1"
        boxName="Test Box"
        channels={mockChannels}
      />
    );

    expect(screen.getByTestId('full-resync-required-badge')).toBeInTheDocument();
    expect(screen.getByText('Tam Eşitleme Gerekli')).toBeInTheDocument();
  });

  it('displays error details and sequence lag correctly', () => {
    render(
      <BranchBoxChannelHealthTable
        boxId="box-1"
        boxName="Test Box"
        channels={mockChannels}
      />
    );

    expect(screen.getByText('Sync:Definitions:ParseError')).toBeInTheDocument();
    expect(screen.getByText('Invalid recipe definition')).toBeInTheDocument();
    expect(screen.getByText('10 geride')).toBeInTheDocument();
    expect(screen.getByText('2 DLQ')).toBeInTheDocument();
  });

  it('opens history modal when clicking the history button', () => {
    render(
      <BranchBoxChannelHealthTable
        boxId="box-1"
        boxName="Test Box"
        channels={mockChannels}
      />
    );

    const historyButtons = screen.getAllByTitle('Kanal Geçmişini Gör');
    fireEvent.click(historyButtons[0]);

    expect(screen.getByTestId('branch-box-channel-history-modal')).toBeInTheDocument();
    expect(screen.getByText('Kanal Sağlığı ve Hata Geçmişi')).toBeInTheDocument();
  });
});
