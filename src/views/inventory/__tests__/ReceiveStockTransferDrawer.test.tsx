import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReceiveStockTransferDrawer from '../components/ReceiveStockTransferDrawer';
import { stockTransferService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockTransfer = {
  id: 'tr-1',
  transferNumber: 'TR-2026-001',
  sourceOrganizationUnitId: 'ou-1',
  sourceOrganizationUnitName: 'Kadıköy Şubesi',
  targetOrganizationUnitId: 'ou-2',
  targetOrganizationUnitName: 'Beşiktaş Şubesi',
  status: 2, // Sent
  creationTime: '2026-08-15',
  sentTime: '2026-08-15',
  lines: [
    {
      id: 'line-1',
      ingredientId: 'ing-1',
      ingredientName: 'Un (Baklavalık)',
      unitCode: 'kg',
      sentQuantity: 100,
      unitCost: 15,
    },
  ],
};

describe('ReceiveStockTransferDrawer Component', () => {
  const handleSuccess = vi.fn();
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <ReceiveStockTransferDrawer
          isOpen={true}
          onClose={handleClose}
          transfer={mockTransfer as any}
          onSuccess={handleSuccess}
        />
      </AbpProvider>
    );

  it('renders sent transfer lines with default full received quantity', () => {
    renderComponent();

    expect(screen.getByText(/Transferi Teslim Al · TR-2026-001/i)).toBeInTheDocument();
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getByText('100 kg')).toBeInTheDocument();
    expect(screen.getByText('Tam Teslimat')).toBeInTheDocument();
  });

  it('calculates loss quantity and loss cost when received quantity is less than sent', async () => {
    renderComponent();

    const input = screen.getByDisplayValue('100');
    // Change received quantity from 100 to 90 (10 kg lost -> 10 * 15 = 150 TL loss)
    fireEvent.change(input, { target: { value: '90' } });

    expect(await screen.findByText(/-10\.00 kg Kayıp/i)).toBeInTheDocument();
    expect(screen.getByText(/~150\.00 ₺/i)).toBeInTheDocument();
    expect(screen.getByText(/Eksik Teslimat \/ Transfer Kaybı Bildirimi/i)).toBeInTheDocument();
    expect(screen.getByText('10.00 Birim')).toBeInTheDocument();
    expect(screen.getByText('₺150.00')).toBeInTheDocument();
  });

  it('submits received lines and executes receive', async () => {
    vi.spyOn(stockTransferService, 'receive').mockResolvedValue({
      ...mockTransfer,
      status: 3, // Received
    } as any);

    renderComponent();

    const submitBtn = screen.getByRole('button', { name: /Teslimatı Onayla ve Stoğa Al/i });
    fireEvent.click(submitBtn);

    // Confirm dialog
    expect(await screen.findByText('Transfer Teslimatını Onayla')).toBeInTheDocument();
    expect(screen.getByText('Evet, Stoğa Ekle')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Evet, Stoğa Ekle'));

    await waitFor(() => {
      expect(stockTransferService.receive).toHaveBeenCalledWith('tr-1', {
        notes: undefined,
        lines: [
          {
            lineId: 'line-1',
            ingredientId: 'ing-1',
            receivedQuantity: 100,
          },
        ],
      });
      expect(handleSuccess).toHaveBeenCalled();
    });
  });
});
