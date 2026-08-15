import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockTransferDetailDrawer from '../components/StockTransferDetailDrawer';
import { stockTransferService, STOCK_TRANSFER_STATUS } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

const mockDraftTransfer = {
  id: 'tr-1',
  transferNumber: 'TR-2026-001',
  sourceOrganizationUnitId: 'ou-source',
  sourceOrganizationUnitName: 'Kadıköy Şubesi',
  targetOrganizationUnitId: 'ou-target',
  targetOrganizationUnitName: 'Beşiktaş Şubesi',
  status: STOCK_TRANSFER_STATUS.Draft,
  creationTime: '2026-08-15T00:00:00Z',
  notes: 'Haftalık un sevkiyatı.',
  lines: [
    {
      id: 'line-1',
      ingredientId: 'ing-1',
      ingredientName: 'Un (Baklavalık)',
      unitCode: 'kg',
      sentQuantity: 50,
      unitCost: 20,
    },
  ],
};

describe('StockTransferDetailDrawer Component', () => {
  const handleUpdate = vi.fn();
  const handleDelete = vi.fn();
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(stockTransferService, 'get').mockResolvedValue(mockDraftTransfer as any);
    vi.spyOn(stockTransferService, 'send').mockResolvedValue({
      ...mockDraftTransfer,
      status: STOCK_TRANSFER_STATUS.Sent,
    } as any);
    vi.spyOn(stockTransferService, 'receive').mockResolvedValue({
      ...mockDraftTransfer,
      status: STOCK_TRANSFER_STATUS.Received,
    } as any);
    vi.spyOn(stockTransferService, 'cancel').mockResolvedValue({
      ...mockDraftTransfer,
      status: STOCK_TRANSFER_STATUS.Cancelled,
    } as any);
    vi.spyOn(stockTransferService, 'delete').mockResolvedValue(undefined as any);
  });

  const renderComponent = (currentBranchId = 'ou-source') =>
    render(
      <AbpProvider>
        <StockTransferDetailDrawer
          isOpen={true}
          onClose={handleClose}
          transferId="tr-1"
          currentBranchId={currentBranchId}
          onTransferUpdated={handleUpdate}
          onTransferDeleted={handleDelete}
        />
      </AbpProvider>
    );

  it('renders transfer timeline, branch info, and lines', async () => {
    renderComponent('ou-source');

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();
    expect(screen.getAllByText(/Kadıköy Şubesi/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Beşiktaş Şubesi/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getByText('50 kg')).toBeInTheDocument();
  });

  it('shows Send button for Source branch in Draft status and executes send', async () => {
    renderComponent('ou-source');

    const sendBtn = await screen.findByRole('button', { name: /Transferi Gönder/i });
    expect(sendBtn).toBeInTheDocument();

    fireEvent.click(sendBtn);

    // Confirm dialog
    expect(await screen.findByText('Transferi Gönder ve Stoğu Düş')).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: 'Evet, Transferi Gönder' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(stockTransferService.send).toHaveBeenCalledWith('tr-1');
      expect(handleUpdate).toHaveBeenCalled();
    });
  });

  it('shows Receive and Reject buttons for Target branch when status is Sent', async () => {
    vi.spyOn(stockTransferService, 'get').mockResolvedValue({
      ...mockDraftTransfer,
      status: STOCK_TRANSFER_STATUS.Sent,
    } as any);

    renderComponent('ou-target');

    expect(await screen.findByText('Transfer Şubenize Ulaştı')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Teslim Al/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Transferi Reddet \/ İptal Et/i })).toBeInTheDocument();
  });
});
