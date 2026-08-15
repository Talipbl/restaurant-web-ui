import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReceiveStockTransferDrawer from '../components/ReceiveStockTransferDrawer';
import { stockTransferService, STOCK_TRANSFER_STATUS } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockSentTransfer = {
  id: 'tr-sent-1',
  transferNumber: 'TR-2026-003',
  sourceOrganizationUnitId: 'ou-source',
  sourceOrganizationUnitName: 'Merkez Depo',
  destinationOrganizationUnitId: 'ou-target',
  destinationOrganizationUnitName: 'Kadıköy Şubesi',
  status: STOCK_TRANSFER_STATUS.Sent,
  creationTime: '2026-08-10T10:00:00Z',
  sentTime: '2026-08-10T11:00:00Z',
  lines: [
    {
      id: 'l-1',
      ingredientId: 'ing-1',
      ingredientName: 'Un (Tip 1)',
      ingredientCode: 'ING-UN',
      sentQuantity: 50,
      unitCode: 'kg',
      unitCost: 15,
    },
    {
      id: 'l-2',
      ingredientId: 'ing-2',
      ingredientName: 'Zeytinyağı',
      ingredientCode: 'ING-ZYT',
      sentQuantity: 10,
      unitCode: 'litre',
      unitCost: 100,
    },
  ],
};

describe('ReceiveStockTransferDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sent transfer lines with default full received quantity', () => {
    render(
      <AbpProvider>
        <ReceiveStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          transfer={mockSentTransfer as any}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    expect(screen.getByText(/Transfer Teslim Alma: TR-2026-003/i)).toBeInTheDocument();
    expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    expect(screen.getByText('Zeytinyağı')).toBeInTheDocument();
    expect(screen.getByText('Tüm malzemeler tam ve eksiksiz teslim alınmaktadır.')).toBeInTheDocument();
  });

  it('calculates loss and displays discrepancy warning when under-receiving', () => {
    render(
      <AbpProvider>
        <ReceiveStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          transfer={mockSentTransfer as any}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    const inputs = screen.getAllByRole('spinbutton');
    // Change first line from 50 to 45 (5 kg lost)
    fireEvent.change(inputs[0], { target: { value: '45' } });

    expect(screen.getByText(/Eksik Teslimat \/ Transfer Kaybı Uyarısı/i)).toBeInTheDocument();
    expect(screen.getByText(/-5 kg/i)).toBeInTheDocument();
  });

  it('opens confirmation and submits received quantities on confirm', async () => {
    const handleSuccess = vi.fn();
    vi.spyOn(stockTransferService, 'receive').mockResolvedValue({
      ...mockSentTransfer,
      status: STOCK_TRANSFER_STATUS.Received,
    } as any);

    render(
      <AbpProvider>
        <ReceiveStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          transfer={mockSentTransfer as any}
          onSuccess={handleSuccess}
        />
      </AbpProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /Teslimatı Onayla ve Stoğa İşle/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Transfer Teslimatını Onayla')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Evet, Stoğa İşle/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(stockTransferService.receive).toHaveBeenCalledWith('tr-sent-1', {
        notes: undefined,
        lines: [
          { lineId: 'l-1', ingredientId: 'ing-1', receivedQuantity: 50 },
          { lineId: 'l-2', ingredientId: 'ing-2', receivedQuantity: 10 },
        ],
      });
      expect(handleSuccess).toHaveBeenCalled();
    });
  });
});
