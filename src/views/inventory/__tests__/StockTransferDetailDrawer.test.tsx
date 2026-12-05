import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockTransferDetailDrawer from '../components/StockTransferDetailDrawer';
import { stockTransferService, STOCK_TRANSFER_STATUS } from '../../../api/services';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  AbpProvider: ({ children }: any) => children,
}));

const mockDraftTransfer = {
  id: 'tr-draft-1',
  transferNumber: 'TR-2026-001',
  sourceOrganizationUnitId: 'ou-source',
  sourceOrganizationUnitName: 'Kadıköy Şubesi',
  destinationOrganizationUnitId: 'ou-target',
  destinationOrganizationUnitName: 'Beşiktaş Şubesi',
  status: STOCK_TRANSFER_STATUS.Draft,
  creationTime: '2026-08-10T10:00:00Z',
  lines: [
    {
      id: 'l-1',
      ingredientId: 'ing-1',
      ingredientName: 'Un (Tip 1)',
      ingredientCode: 'ING-UN',
      sentQuantity: 20,
      unitCode: 'kg',
      unitCost: 15,
    },
  ],
};

const renderComponent = (currentBranchId: string) => {
  return render(
    <StockTransferDetailDrawer
      isOpen={true}
      onClose={vi.fn()}
      transferId="tr-draft-1"
      currentBranchId={currentBranchId}
      onTransferUpdated={vi.fn()}
    />
  );
};

describe('StockTransferDetailDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders transfer timeline and line items for Draft status', async () => {
    vi.spyOn(stockTransferService, 'get').mockResolvedValue(mockDraftTransfer as any);

    renderComponent('ou-source');

    expect(await screen.findByText('TR-2026-001')).toBeInTheDocument();
    expect(screen.getByText('Transfer Yaşam Döngüsü')).toBeInTheDocument();
    expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    expect(screen.getByText('20 kg')).toBeInTheDocument();
  });

  it('shows Send and Delete buttons for Source branch when status is Draft', async () => {
    vi.spyOn(stockTransferService, 'get').mockResolvedValue(mockDraftTransfer as any);

    renderComponent('ou-source');

    expect(await screen.findByRole('button', { name: /Transferi Gönder \(Stoğu Düş\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Taslağı Sil/i })).toBeInTheDocument();
  });

  it('shows Receive and Reject buttons for Target branch when status is Sent', async () => {
    vi.spyOn(stockTransferService, 'get').mockResolvedValue({
      ...mockDraftTransfer,
      destinationOrganizationUnitId: 'ou-target',
      destinationOrganizationUnitName: 'Beşiktaş Şubesi',
      status: STOCK_TRANSFER_STATUS.Sent,
    } as any);

    renderComponent('ou-target');

    expect(await screen.findByText('Transfer Şubenize Ulaştı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Transferi Reddet \/ İptal Et/i })).toBeInTheDocument();
  });
});
