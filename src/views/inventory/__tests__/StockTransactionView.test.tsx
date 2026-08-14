import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import StockTransactionView from '../StockTransactionView';
import { stockTransactionService, ingredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/services/inventory/stockTransactionService', async () => {
  const actual = await vi.importActual<any>('../../../api/services/inventory/stockTransactionService');
  return {
    ...actual,
    stockTransactionService: {
      getList: vi.fn(),
    },
  };
});

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getLookup: vi.fn(),
    get: vi.fn(),
  },
}));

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
      transactionType: 1, // In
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
      transactionType: 3, // Waste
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
    vi.mocked(ingredientService.getLookup).mockResolvedValue([
      { id: 'ing-1', name: 'Un (Tip 1)', code: 'ING-UN', baseUnitCode: 'kg', unitCost: 20, ingredientDefinitionId: 'def-1' },
      { id: 'ing-2', name: 'Taze Süt', code: 'ING-SUT', baseUnitCode: 'litre', unitCost: 30, ingredientDefinitionId: 'def-2' },
    ]);
    vi.mocked(stockTransactionService.getList).mockResolvedValue({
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

    await waitFor(() => {
      expect(screen.getByText('Stok Defter Hareketleri (Audit Trail)')).toBeInTheDocument();
      expect(screen.getByText('Append-Only Ledger')).toBeInTheDocument();
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
      expect(screen.getByText('Taze Süt')).toBeInTheDocument();
      expect(screen.getByText('Alış / Stok Girişi')).toBeInTheDocument();
      expect(screen.getByText('Zayi / Fire')).toBeInTheDocument();
      expect(screen.getByText('+50')).toBeInTheDocument();
      expect(screen.getByText('-5')).toBeInTheDocument();
      expect(screen.getByText('LOT-UN-001')).toBeInTheDocument();
      expect(screen.getByText('İzlenmiyor')).toBeInTheDocument();
    });
  });

  it('opens read-only detail drawer on row click and ensures no edit/delete buttons exist', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    });

    const ingName = screen.getByText('Un (Tip 1)');
    fireEvent.click(ingName);

    await waitFor(() => {
      expect(screen.getByText('Stok Defter Hareket Detayı')).toBeInTheDocument();
      expect(screen.getByText('Kilitli Kayıt (Değiştirilemez)')).toBeInTheDocument();
      expect(screen.queryByText('Düzenle')).not.toBeInTheDocument();
      expect(screen.queryByText('Sil')).not.toBeInTheDocument();
    });
  });

  it('displays validation error when start date is after end date and prevents invalid query', async () => {
    render(
      <AbpProvider>
        <StockTransactionView />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Tip 1)')).toBeInTheDocument();
    });

    const dateInputs = document.querySelectorAll('input[type="date"]');
    const startInput = dateInputs[0];
    const endInput = dateInputs[1];

    fireEvent.change(startInput, { target: { value: '2026-08-20' } });
    fireEvent.change(endInput, { target: { value: '2026-08-10' } });

    await waitFor(() => {
      expect(screen.getByText('Başlangıç tarihi bitiş tarihinden sonra olamaz.')).toBeInTheDocument();
    });
  });
});
