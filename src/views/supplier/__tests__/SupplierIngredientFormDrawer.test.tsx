import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierIngredientFormDrawer from '../components/SupplierIngredientFormDrawer';
import {
  supplierIngredientService,
  supplierService,
  ingredientService,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/services/supplier/supplierIngredientService', () => ({
  supplierIngredientService: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
  },
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getList: vi.fn(),
    get: vi.fn(),
  },
}));

const mockSuppliers = [{ id: 'sup-1', title: 'Özgür Gıda A.Ş.', isActive: true }];
const mockIngredients = [
  {
    id: 'ing-1',
    name: 'Un (Baklavalık)',
    code: 'ING-UN',
    baseUnitCode: 'kg',
    unitConversions: [
      { id: 'uc-1', unitCode: 'çuval', conversionFactor: 50, isForPurchase: true, isForRecipe: true },
      { id: 'uc-2', unitCode: 'paket', conversionFactor: 1, isForPurchase: false, isForRecipe: true },
    ],
  },
];

describe('SupplierIngredientFormDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 1,
      items: mockSuppliers as any,
    });

    vi.mocked(ingredientService.getList).mockResolvedValue({
      totalCount: 1,
      items: mockIngredients as any,
    });

    vi.mocked(ingredientService.get).mockResolvedValue(mockIngredients[0] as any);
  });

  it('renders allowed purchase units only (base unit + isForPurchase conversions)', async () => {
    render(
      <AbpProvider>
        <SupplierIngredientFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          mode="create"
          fixedIngredientId="ing-1"
          fixedIngredientName="Un (Baklavalık)"
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
      // Should contain base unit kg and çuval, but NOT non-purchase conversion paket
      expect(screen.getByText(/kg \(Ana Birim\)/i)).toBeInTheDocument();
      expect(screen.getByText(/çuval \(50 kg\)/i)).toBeInTheDocument();
      expect(screen.queryByText(/paket/i)).not.toBeInTheDocument();
    });
  });

  it('loads supplier and ingredient options only after searching', async () => {
    render(
      <AbpProvider>
        <SupplierIngredientFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          mode="create"
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    expect(supplierService.getList).not.toHaveBeenCalled();
    expect(ingredientService.getList).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Tedarikçi Seçiniz/i }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Özgür' } });
    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Özgür',
        isActive: true,
        maxResultCount: 50,
      });
    });
    fireEvent.click(await screen.findByText('Özgür Gıda A.Ş.'));

    fireEvent.click(screen.getByRole('button', { name: /Malzeme Seçiniz/i }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Un' } });
    await waitFor(() => {
      expect(ingredientService.getList).toHaveBeenCalledWith({
        filter: 'Un',
        isActive: true,
        maxResultCount: 50,
      });
    });
    fireEvent.click(await screen.findByText('Un (Baklavalık) (kg) — ING-UN'));

    expect(screen.getByText(/çuval \(50 kg\)/i)).toBeInTheDocument();
  });

  it('validates date range when validTo is earlier than validFrom', async () => {
    render(
      <AbpProvider>
        <SupplierIngredientFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          mode="create"
          fixedSupplierId="sup-1"
          fixedIngredientId="ing-1"
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Geçerlilik Başlangıç/i)).toBeInTheDocument();
    });

    const validFromInput = screen.getByLabelText(/Geçerlilik Başlangıç/i);
    const validToInput = screen.getByLabelText(/Geçerlilik Bitiş/i);

    fireEvent.change(validFromInput, { target: { value: '2025-06-01' } });
    fireEvent.change(validToInput, { target: { value: '2025-05-01' } }); // invalid: earlier

    fireEvent.click(screen.getByText('Fiyatı Kaydet'));

    await waitFor(() => {
      expect(
        screen.getByText('Geçerlilik bitiş tarihi, başlangıç tarihinden önce olamaz.')
      ).toBeInTheDocument();
    });
  });

  it('displays date overlap error when API returns OverlappingPeriod error', async () => {
    vi.mocked(supplierIngredientService.create).mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: {
            code: 'SupplierIngredient:OverlappingValidityPeriod',
            message: 'Bu tedarikçi ve malzeme için girilen tarih aralığı çakışmaktadır.',
          },
        },
      },
    });

    render(
      <AbpProvider>
        <SupplierIngredientFormDrawer
          isOpen={true}
          onClose={vi.fn()}
          mode="create"
          fixedSupplierId="sup-1"
          fixedIngredientId="ing-1"
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Fiyatı Kaydet')).toBeInTheDocument();
    });

    // Fill valid values
    const priceInput = screen.getByPlaceholderText('0.00');
    fireEvent.change(priceInput, { target: { value: '150' } });

    fireEvent.click(screen.getByText('Fiyatı Kaydet'));

    await waitFor(() => {
      expect(
        screen.getByText('Bu tedarikçi ve malzeme için girilen tarih aralığı çakışmaktadır.')
      ).toBeInTheDocument();
    });
  });
});
