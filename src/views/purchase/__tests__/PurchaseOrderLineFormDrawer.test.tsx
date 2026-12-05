import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PurchaseOrderLineFormDrawer from '../components/PurchaseOrderLineFormDrawer';
import {
  supplierIngredientService,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    supplierIngredientService: {
      current: vi.fn(),
    },
    ingredientService: {
      get: vi.fn(),
      getList: vi.fn(),
    },
  };
});

const mockIngredients = [
  {
    id: 'stock-ing-1',
    ingredientDefinitionId: 'ing-1',
    name: 'Un (Baklavalık)',
    code: 'ING-UN',
    baseUnitCode: 'kg',
    unitConversions: [
      { id: 'uc-1', unitCode: 'çuval', conversionFactor: 50, isForPurchase: true },
      { id: 'uc-2', unitCode: 'paket', conversionFactor: 1, isForPurchase: false },
    ],
  },
  {
    id: 'stock-ing-2',
    ingredientDefinitionId: 'ing-2',
    name: 'Zeytinyağı (Riviera)',
    code: 'ING-ZYT',
    baseUnitCode: 'lt',
    unitConversions: [],
  },
];

describe('PurchaseOrderLineFormDrawer Component', () => {
  const handleSubmit = vi.fn();
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(supplierIngredientService.current).mockImplementation(async (supId, ingId) => {
      if (supId === 'sup-1' && ingId === 'ing-1') {
        return {
          id: 'si-1',
          supplierId: 'sup-1',
          ingredientDefinitionId: 'ing-1',
          unitPrice: 1200,
          taxRate: 1,
          currency: 'TRY',
          purchaseUnitCode: 'çuval',
          leadTimeDays: 2,
        } as any;
      }
      return null as any;
    });
  });

  const renderComponent = (props: Partial<React.ComponentProps<typeof PurchaseOrderLineFormDrawer>> = {}) =>
    render(
      <AbpProvider>
        <PurchaseOrderLineFormDrawer
          isOpen={true}
          onClose={handleClose}
          mode="create"
          supplierId="sup-1"
          supplierTitle="Özgür Gıda A.Ş."
          currency="TRY"
          ingredients={mockIngredients as any}
          onSubmit={handleSubmit}
          {...props}
        />
      </AbpProvider>
    );

  it('renders line creation form with ingredient dropdown and currency', async () => {
    renderComponent();

    expect(screen.getByText('Siparişe Kalem Ekle')).toBeInTheDocument();
    expect(screen.getByText(/Tedarikçi: Özgür Gıda A\.Ş\./i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Hammadde \/ Malzeme/i)).toBeInTheDocument();
  });

  it('auto-fills supplier current price and allowed purchase unit when ingredient is selected', async () => {
    renderComponent();

    const ingSelect = screen.getByLabelText(/Hammadde \/ Malzeme/i);
    fireEvent.change(ingSelect, { target: { value: 'ing-1' } });

    await waitFor(() => {
      expect(supplierIngredientService.current).toHaveBeenCalledWith('sup-1', 'ing-1');
    });

    // Price should be 1200
    expect(await screen.findByDisplayValue('1200')).toBeInTheDocument();
    expect(screen.getByText(/Tedarikçi güncel fiyatı önerildi/i)).toBeInTheDocument();

    // Purchase unit options: kg (Ana Birim) and çuval (50 kg), NOT paket
    expect(screen.getByText(/kg \(Ana Birim\)/i)).toBeInTheDocument();
    expect(screen.getByText(/çuval \(50 kg\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/paket/i)).not.toBeInTheDocument();
  });

  it('calculates live totals and submits valid line', async () => {
    renderComponent();

    const ingSelect = screen.getByLabelText(/Hammadde \/ Malzeme/i);
    fireEvent.change(ingSelect, { target: { value: 'ing-1' } });

    await waitFor(() => {
      expect(screen.getByDisplayValue('1200')).toBeInTheDocument();
    });

    const qtyInput = screen.getByLabelText(/Sipariş Miktarı/i);
    fireEvent.change(qtyInput, { target: { value: '3' } });

    // Net: 3 * 1200 = 3600, KDV %1 = 36, Total = 3636
    expect(screen.getByText(/3600\.00 TRY/i)).toBeInTheDocument();
    expect(screen.getByText(/3636\.00 TRY/i)).toBeInTheDocument();

    const submitBtn = screen.getByText('Satırı Ekle');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith({
        ingredientDefinitionId: 'ing-1',
        quantity: 3,
        purchaseUnitCode: 'çuval',
        unitPrice: 1200,
        taxRate: 1,
      });
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
