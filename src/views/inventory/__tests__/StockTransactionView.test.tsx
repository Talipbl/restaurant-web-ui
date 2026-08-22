import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockTransactionView from '../StockTransactionView';
import { stockTransactionService, ingredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => ({}),
  useNavigate: () => vi.fn(),
}));

describe('StockTransactionView Component', () => {
  const mockTransactions = [
    {
      id: 'tx-1',
      ingredientId: 'ing-1',
      ingredientName: 'Un (Tip 1)',
      ingredientCode: 'ING-UN',
      transactionType: 1, // Purchase
      quantity: 50,
      unitCode: 'kg',
      unitCost: 20,
      totalCost: 1000,
      referenceType: 'PurchaseOrder',
      referenceNumber: 'PO-2026-001',
      batchNumber: 'LOT-UN-001',
      expirationDate: '2026-12-31T00:00:00Z',
      note: 'Haftalık un sevkiyatı',
      creationTime: '2026-08-10T10:30:00Z',
      creatorUserName: 'admin',
    },
    {
      id: 'tx-2',
      ingredientId: 'ing-2',
      ingredientName: 'Taze Süt',
      ingredientCode: 'ING-SUT',
      transactionType: 4, // Waste
      quantity: 5,
      unitCode: 'litre',
      unitCost: 30,
      totalCost: 150,
      referenceType: 'WasteEntry',
      referenceNumber: 'WST-2026-005',
      note: 'Döküntü / bozulma zayisi',
      creationTime: '2026-08-11T14:15:00Z',
      creatorUserName: 'sef_ahmet',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(ingredientService, 'getList').mockResolvedValue({
      totalCount: 1,
      items: [{ id: 'ing-1', name: 'Un (Tip 1)', code: 'ING-UN', baseUnitCode: 'kg', unitCost: 20, isActive: true }],
    } as any);

    vi.spyOn(stockTransactionService, 'getList').mockResolvedValue({
      totalCount: 2,
      items: mockTransactions as any,
    });
  });

  it('renders immutable ledger table with transaction types, quantities, and badges', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    expect(await screen.findByText('Stok Defter Hareketleri (Audit Trail)')).toBeInTheDocument();
    expect(screen.getByText('Append-Only Ledger')).toBeInTheDocument();
    expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    expect(screen.getByText('Taze Süt')).toBeInTheDocument();
    expect(screen.getByText('Alış / Stok Girişi')).toBeInTheDocument();
    expect(screen.getByText('Zayi / Fire')).toBeInTheDocument();
    expect(screen.getByText('+50')).toBeInTheDocument();
    expect(screen.getAllByText('5').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('LOT-UN-001')).toBeInTheDocument();
    expect(screen.getByText('İzlenmiyor')).toBeInTheDocument();
  });

  it('opens read-only detail drawer on row click and ensures no edit/delete buttons exist', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    expect(await screen.findByText('Un (Tip 1)')).toBeInTheDocument();

    const ingName = screen.getByText('Un (Tip 1)');
    fireEvent.click(ingName);

    expect(await screen.findByText('Stok Defter Hareket Detayı')).toBeInTheDocument();
    expect(screen.getByText('Kilitli Kayıt (Değiştirilemez)')).toBeInTheDocument();
    expect(screen.queryByText('Düzenle')).not.toBeInTheDocument();
    expect(screen.queryByText('Sil')).not.toBeInTheDocument();
  });

  it('filters transactions by transactionType and search query', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    expect(await screen.findByText('Un (Tip 1)')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Hammadde, parti no veya referans ara...');
    fireEvent.change(searchInput, { target: { value: 'LOT-UN-001' } });

    expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    expect(screen.queryByText('Taze Süt')).not.toBeInTheDocument();
  });

  it('loads ingredients only when searching in the ingredient filter', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    expect(ingredientService.getList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Hammadde ara...' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Un' } });

    await waitFor(() => {
      expect(ingredientService.getList).toHaveBeenCalledWith({
        filter: 'Un',
        isActive: true,
        maxResultCount: 50,
      });
    });

    expect(await screen.findByText('Un (Tip 1) (ING-UN)')).toBeInTheDocument();
  });
});
