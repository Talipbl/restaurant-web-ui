import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import StockCountDetailDrawer from '../StockCountDetailDrawer';
import { AbpProvider } from '../../../../context/AbpContext';
import { stockCountService } from '../../../../api/services';

vi.mock('../../../../api/services/inventory/stockCountService', () => ({
  StockCountType: { Full: 1, Partial: 2 },
  StockCountStatus: { Draft: 1, Counting: 2, Approved: 3, Cancelled: 4 },
  stockCountService: { get: vi.fn(), updateLine: vi.fn(), approve: vi.fn(), cancel: vi.fn() },
}));

describe('StockCountDetailDrawer blind count', () => {
  it('does not render masked theoretical or difference values', async () => {
    vi.mocked(stockCountService.get).mockResolvedValue({
      id: 'cnt-1', countNumber: 'SC-001', countType: 1, status: 2, creationTime: '2026-08-22T10:00:00Z',
      lines: [{ id: 1, ingredientId: 'ing-1', ingredientName: 'Un', baseUnitCode: 'kg', theoreticalQuantity: null, actualQuantity: 12, differenceQuantity: null, differenceAmount: null }],
    } as any);

    render(<AbpProvider><StockCountDetailDrawer isOpen countId="cnt-1" onClose={vi.fn()} onCountUpdated={vi.fn()} /></AbpProvider>);

    await waitFor(() => expect(screen.getByText('Kör Sayım')).toBeInTheDocument());
    expect(screen.queryByText('Sistem Stoğu')).not.toBeInTheDocument();
    expect(screen.queryByText('Fark Miktarı')).not.toBeInTheDocument();
    expect(screen.queryByText('Fark Maliyeti')).not.toBeInTheDocument();
  });
});
