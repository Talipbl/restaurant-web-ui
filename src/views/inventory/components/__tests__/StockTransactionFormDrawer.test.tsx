import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockTransactionFormDrawer from '../StockTransactionFormDrawer';
import { stockTransactionService, ingredientService } from '../../../../api/services';
import { AbpProvider } from '../../../../context/AbpContext';

vi.mock('../../../../api/services/inventory/stockTransactionService', () => ({
  StockTransactionType: {
    Purchase: 1,
    Sale: 2,
    Adjustment: 3,
    Waste: 4,
    Return: 5,
  },
  stockTransactionService: {
    create: vi.fn(),
  },
}));

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

describe('StockTransactionFormDrawer Component', () => {
  const mockDefinitions = [
    {
      id: 'def-1',
      name: 'Un (Tip 1)',
      code: 'ING-UN',
      baseUnitCode: 'kg',
      purchaseUnitCodes: ['çuval', 'kg'],
      recipeUnitCodes: ['gram', 'kg'],
    },
    {
      id: 'def-2',
      name: 'Tam Yağlı Süt',
      code: 'ING-SUT',
      baseUnitCode: 'litre',
      purchaseUnitCodes: ['koli', 'litre'],
      recipeUnitCodes: ['ml', 'litre'],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.getIngredientDefinitionsLookup).mockResolvedValue(mockDefinitions as any);
  });

  it('renders form with ingredient definition selection, transaction type and live impact summary', async () => {
    render(
      <AbpProvider>
        <StockTransactionFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Manuel Stok Hareketi Girişi')).toBeInTheDocument();
      expect(screen.getByText(/Un \(Tip 1\)/)).toBeInTheDocument();
      expect(screen.getByText(/Stok Defteri Canlı Etki Özeti/)).toBeInTheDocument();
      expect(screen.getByText('Transfer Aç')).toBeInTheDocument();
    });
  });

  it('shows dynamic fields (unitCost, batch, expiration) for Purchase and hides unitCost for Sale', async () => {
    render(
      <AbpProvider>
        <StockTransactionFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Alış Birim Maliyeti (₺)')).toBeInTheDocument();
      expect(screen.getByText(/Parti \(Lot\) & Son Kullanma Tarihi/)).toBeInTheDocument();
    });

    // Switch type to Out / Sale (2)
    const typeSelect = screen.getByLabelText(/Stok Hareket Tipi/i);
    fireEvent.change(typeSelect, { target: { value: '2' } });

    await waitFor(() => {
      expect(screen.queryByText('Alış Birim Maliyeti (₺)')).not.toBeInTheDocument();
      expect(screen.queryByText(/Parti \(Lot\) & Son Kullanma Tarihi/)).not.toBeInTheDocument();
    });
  });

  it('requires batch number when expiration date is entered', async () => {
    render(
      <AbpProvider>
        <StockTransactionFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Un \(Tip 1\)/)).toBeInTheDocument();
    });

    // Select ingredient
    const ingSelect = screen.getByLabelText(/Hammadde \/ Malzeme Tanımı/i);
    fireEvent.change(ingSelect, { target: { value: 'def-1' } });

    // Enter expiration date without batch number
    const expDateInput = screen.getByLabelText(/Son Kullanma Tarihi/i);
    fireEvent.change(expDateInput, { target: { value: '2026-12-31' } });

    // Submit
    const submitBtn = screen.getByText('Hareketi Onayla ve Kaydet');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('SKT girildiğinde Parti (Lot) Numarası zorunludur.')).toBeInTheDocument();
      expect(stockTransactionService.create).not.toHaveBeenCalled();
    });
  });

  it('submits valid manual transaction and triggers onSuccess', async () => {
    vi.mocked(stockTransactionService.create).mockResolvedValue({ id: 'tx-new' } as any);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <AbpProvider>
        <StockTransactionFormDrawer
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Un \(Tip 1\)/)).toBeInTheDocument();
    });

    // Fill form
    const ingSelect = screen.getByLabelText(/Hammadde \/ Malzeme Tanımı/i);
    fireEvent.change(ingSelect, { target: { value: 'def-1' } });

    const qtyInput = screen.getByLabelText(/Hareket Miktarı/i);
    fireEvent.change(qtyInput, { target: { value: '25' } });

    const submitBtn = screen.getByText('Hareketi Onayla ve Kaydet');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(stockTransactionService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredientDefinitionId: 'def-1',
          type: 1,
          quantity: 25,
          unitCode: 'kg',
        })
      );
      expect(onSuccess).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });
});
