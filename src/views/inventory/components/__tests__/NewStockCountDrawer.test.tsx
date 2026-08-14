import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import NewStockCountDrawer from '../NewStockCountDrawer';
import { stockCountService, ingredientService, StockCountType } from '../../../../api/services';
import { AbpProvider } from '../../../../context/AbpContext';

vi.mock('../../../../api/services/inventory/stockCountService', () => ({
  StockCountType: {
    Full: 1,
    Partial: 2,
  },
  stockCountService: {
    create: vi.fn(),
  },
}));

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getLookup: vi.fn(),
  },
}));

describe('NewStockCountDrawer Component', () => {
  const mockIngredients = [
    { id: 'ing-1', name: 'Un (Tip 1)', code: 'ING-UN', baseUnitCode: 'kg' },
    { id: 'ing-2', name: 'Süt', code: 'ING-SUT', baseUnitCode: 'litre' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.getLookup).mockResolvedValue(mockIngredients as any);
  });

  it('creates full stock count by default', async () => {
    vi.mocked(stockCountService.create).mockResolvedValue({ id: 'new-cnt-1' } as any);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <AbpProvider>
        <NewStockCountDrawer
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Yeni Stok Sayımı Başlat')).toBeInTheDocument();
      expect(screen.getByText('Tam Stok Sayımı')).toBeInTheDocument();
      expect(screen.getByText('Kısmi / Noktasal Sayım')).toBeInTheDocument();
    });

    const submitBtn = screen.getByText('Sayımı Başlat');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(stockCountService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          countType: StockCountType.Full,
        })
      );
      expect(onSuccess).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('switches to partial count and requires at least 1 ingredient', async () => {
    vi.mocked(stockCountService.create).mockResolvedValue({ id: 'new-cnt-2' } as any);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <AbpProvider>
        <NewStockCountDrawer
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Kısmi / Noktasal Sayım')).toBeInTheDocument();
    });

    // Select Partial count
    const partialCard = screen.getByText('Kısmi / Noktasal Sayım');
    fireEvent.click(partialCard);

    await waitFor(() => {
      expect(screen.getByText('Sayıma Dahil Edilecek Hammaddeler')).toBeInTheDocument();
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    });

    // Select an ingredient
    const ingRow = screen.getByText('Un (Tip 1)');
    fireEvent.click(ingRow);

    const submitBtn = screen.getByText('Sayımı Başlat');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(stockCountService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          countType: StockCountType.Partial,
          ingredientIds: ['ing-1'],
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});
