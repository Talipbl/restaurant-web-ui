import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import BranchBoxChannelHistoryModal from '../BranchBoxChannelHistoryModal';
import { BranchBoxChannel } from '../../../../../api/services/devices/branchBoxChannelHealthTypes';
import { branchBoxService } from '../../../../../api/services/devices/branchBoxService';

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
    getChannelHealthHistory: vi.fn(),
  },
}));

vi.mock('../../../../../api/services/devices/hostBranchBoxService', () => ({
  hostBranchBoxService: {
    getChannelHealthHistory: vi.fn(),
  },
}));

describe('BranchBoxChannelHistoryModal', () => {
  const mockHistoryData = {
    totalCount: 2,
    items: [
      {
        id: 'h-1',
        branchBoxId: 'box-1',
        channel: BranchBoxChannel.Catalog,
        occurredAt: '2026-09-18T10:00:00Z',
        previousErrorCode: null,
        errorCode: 'Sync:Catalog:FeedGap',
        errorSummary: 'Feed gap between sequences',
        correlationId: 'cid-abc-123',
        deadLetterCount: 1,
        fullResyncRequired: true,
      },
      {
        id: 'h-2',
        branchBoxId: 'box-1',
        channel: BranchBoxChannel.Catalog,
        occurredAt: '2026-09-18T11:00:00Z',
        previousErrorCode: 'Sync:Catalog:FeedGap',
        errorCode: null,
        errorSummary: null,
        correlationId: null,
        deadLetterCount: 0,
        fullResyncRequired: false,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders modal and loads history records', async () => {
    vi.mocked(branchBoxService.getChannelHealthHistory).mockResolvedValueOnce(mockHistoryData);

    render(
      <BranchBoxChannelHistoryModal
        isOpen={true}
        onClose={vi.fn()}
        boxId="box-1"
        boxName="Kadıköy Box"
        initialChannel={BranchBoxChannel.Catalog}
      />
    );

    expect(screen.getByTestId('branch-box-channel-history-modal')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Box • Durum ve hata geçişlerinin kayıtları')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Sync:Catalog:FeedGap')).toBeInTheDocument();
      expect(screen.getByText('Feed gap between sequences')).toBeInTheDocument();
      expect(screen.getByText('Temiz')).toBeInTheDocument();
    });

    expect(branchBoxService.getChannelHealthHistory).toHaveBeenCalledWith('box-1', {
      channel: BranchBoxChannel.Catalog,
      skipCount: 0,
      maxResultCount: 15,
    });
  });

  it('calls onClose when clicking close button', () => {
    const handleClose = vi.fn();
    vi.mocked(branchBoxService.getChannelHealthHistory).mockResolvedValueOnce({ totalCount: 0, items: [] });

    render(
      <BranchBoxChannelHistoryModal
        isOpen={true}
        onClose={handleClose}
        boxId="box-1"
        boxName="Kadıköy Box"
      />
    );

    const closeBtn = screen.getByRole('button', { name: '' });
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
