import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierPriceComparisonDrawer from '../components/SupplierPriceComparisonDrawer';
import { supplierIngredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    supplierIngredientService: {
      comparison: vi.fn(),
      getList: vi.fn(),
      get: vi.fn(),
    },
  };
});

const mockComparisonData = [
  {
    supplierIngredientId: 'sip-1',
    supplierId: 'sup-1',
    supplierTitle: 'Özgür Gıda A.Ş.',
    unitPrice: 1200,
    taxRate: 1,
    currency: 'TRY',
    purchaseUnitCode: 'çuval',
    baseUnitCode: 'kg',
    normalizedPricePerBaseUnit: 24,
    minimumOrderQuantity: 5,
    leadTimeDays: 2,
    validFrom: '2025-01-01T00:00:00Z',
    validTo: '2025-12-31T00:00:00Z',
    isPreferred: true,
    recommendationReason: 'Anlaşmalı Tedarikçi',
  },
  {
    supplierIngredientId: 'sip-2',
    supplierId: 'sup-2',
    supplierTitle: 'Beta Tarım Ltd.',
    unitPrice: 28,
    taxRate: 1,
    currency: 'TRY',
    purchaseUnitCode: 'kg',
    baseUnitCode: 'kg',
    normalizedPricePerBaseUnit: 28,
    minimumOrderQuantity: 10,
    leadTimeDays: 1,
    validFrom: '2025-01-01T00:00:00Z',
    validTo: null,
    isPreferred: false,
    recommendationReason: null,
  },
];

describe('SupplierPriceComparisonDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supplierIngredientService.comparison).mockImplementation(
      async () => mockComparisonData as any
    );
  });

  it('renders comparison items, normalized prices, and recommendation badges', async () => {
    render(
      <AbpProvider>
        <SupplierPriceComparisonDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredientId="ing-1"
          ingredientName="Un (Baklavalık)"
          baseUnitCode="kg"
        />
      </AbpProvider>
    );

    expect(await screen.findByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    expect(await screen.findByText('Beta Tarım Ltd.')).toBeInTheDocument();
    expect(screen.getAllByText(/24\.00/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/28\.00/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/En Düşük Fiyat/i)).toBeInTheDocument();
    expect(screen.getByText(/Tercih Edilen/i)).toBeInTheDocument();
  });

  it('re-fetches comparison when date is changed', async () => {
    render(
      <AbpProvider>
        <SupplierPriceComparisonDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredientId="ing-1"
          ingredientName="Un (Baklavalık)"
          baseUnitCode="kg"
        />
      </AbpProvider>
    );

    expect(await screen.findByText('Özgür Gıda A.Ş.')).toBeInTheDocument();

    const dateInput = screen.getByDisplayValue(new Date().toISOString().slice(0, 10));
    fireEvent.change(dateInput, { target: { value: '2025-07-15' } });

    await waitFor(() => {
      expect(supplierIngredientService.comparison).toHaveBeenCalledWith('ing-1', '2025-07-15');
    });
  });

  it('shows currency mismatch warning when multiple currencies exist', async () => {
    vi.mocked(supplierIngredientService.comparison).mockImplementation(async () => [
      { ...mockComparisonData[0], currency: 'TRY' },
      { ...mockComparisonData[1], currency: 'USD' },
    ] as any);

    render(
      <AbpProvider>
        <SupplierPriceComparisonDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredientId="ing-1"
          ingredientName="Un (Baklavalık)"
          baseUnitCode="kg"
        />
      </AbpProvider>
    );

    expect(await screen.findByText('Farklı Para Birimleri Mevcut')).toBeInTheDocument();
  });

  it('renders empty state when no comparison rows return', async () => {
    vi.mocked(supplierIngredientService.comparison).mockImplementation(async () => []);

    render(
      <AbpProvider>
        <SupplierPriceComparisonDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredientId="ing-1"
          ingredientName="Un (Baklavalık)"
          baseUnitCode="kg"
        />
      </AbpProvider>
    );

    expect(await screen.findByText('Geçerli Fiyat Bulunamadı')).toBeInTheDocument();
  });
});
