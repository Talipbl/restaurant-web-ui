import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockCountDetailDrawer from '../StockCountDetailDrawer';
import { stockCountService, StockCountStatus, StockCountType } from '../../../../api/services';
import { AbpProvider } from '../../../../context/AbpContext';
import { fetchApplicationConfiguration } from '../../../../api/abpConfigService';

vi.mock('../../../../api/services/inventory/stockCountService', () => ({
  StockCountType: {
    Full: 1,
    Partial: 2,
  },
  StockCountStatus: {
    Draft: 1,
    Counting: 2,
    Approved: 3,
    Cancelled: 4,
  },
  stockCountService: {
    get: vi.fn(),
    updateLine: vi.fn(),
    approve: vi.fn(),
    cancel: vi.fn(),
  },
}));

describe('StockCountDetailDrawer Component', () => {
  const mockCount = {
    id: 'cnt-1',
    countNumber: 'CNT-2026-001',
    countType: StockCountType.Full,
    status: StockCountStatus.Counting,
    creationTime: '2026-08-14T10:00:00Z',
    lines: [
      {
        id: 'l-1',
        ingredientId: 'ing-1',
        ingredientName: 'Un (Tip 1)',
        ingredientCode: 'ING-UN',
        baseUnitCode: 'kg',
        theoreticalQuantity: 100,
        actualQuantity: 90,
        differenceQuantity: -10,
        differenceAmount: -200,
        unitCostAtSnapshot: 20,
        hasActivitySinceSnapshot: true,
      },
      {
        id: 'l-2',
        ingredientId: 'ing-2',
        ingredientName: 'Taze Süt',
        ingredientCode: 'ING-SUT',
        baseUnitCode: 'litre',
        theoreticalQuantity: 50,
        actualQuantity: 50,
        differenceQuantity: 0,
        differenceAmount: 0,
        unitCostAtSnapshot: 30,
        hasActivitySinceSnapshot: false,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchApplicationConfiguration).mockResolvedValue({
      auth: { grantedPolicies: {
        'Inventory.StockCounts.Update': true,
        'Inventory.StockCounts.Approve': true,
        'Inventory.StockCounts.Cancel': true,
      } },
    } as any);
    vi.mocked(stockCountService.get).mockResolvedValue(mockCount as any);
  });

  it('renders lines table with system quantity, actual quantity, difference and movement warning', async () => {
    render(
      <AbpProvider>
        <StockCountDetailDrawer
          isOpen={true}
          countId="cnt-1"
          onClose={vi.fn()}
          onCountUpdated={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Stok Sayımı: CNT-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
      expect(screen.getByText('Taze Süt')).toBeInTheDocument();
      expect(screen.getByText('Hareket Gördü')).toBeInTheDocument();
      expect(screen.getByText('-10')).toBeInTheDocument();
    });
  });

  it('updates actual quantity and calls stockCountService.updateLine', async () => {
    vi.mocked(stockCountService.updateLine).mockResolvedValue({} as any);
    const onCountUpdated = vi.fn();

    render(
      <AbpProvider>
        <StockCountDetailDrawer
          isOpen={true}
          countId="cnt-1"
          onClose={vi.fn()}
          onCountUpdated={onCountUpdated}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    });

    const inputs = screen.getAllByRole('spinbutton');
    fireEvent.change(inputs[0], { target: { value: '85' } });
    fireEvent.blur(inputs[0]);

    await waitFor(() => {
      expect(stockCountService.updateLine).toHaveBeenCalledWith(
        'cnt-1',
        'ing-1',
        expect.objectContaining({
          actualQuantity: 85,
          unitCode: 'kg',
        })
      );
      expect(onCountUpdated).toHaveBeenCalled();
    });
  });

  it('opens approval modal when clicking Fark Özeti & Onayla button', async () => {
    render(
      <AbpProvider>
        <StockCountDetailDrawer
          isOpen={true}
          countId="cnt-1"
          onClose={vi.fn()}
          onCountUpdated={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Fark Özeti & Onayla')).toBeInTheDocument();
    });

    const approveBtn = screen.getByText('Fark Özeti & Onayla');
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(screen.getByText(/Sayım Onayı & Stok Eşitleme/)).toBeInTheDocument();
      expect(screen.getByText(/Geri Alınamaz İşlem Uyarısı/)).toBeInTheDocument();
    });
  });
});
