import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SupplierIngredientPricingView from '../SupplierIngredientPricingView';
import {
  supplierIngredientService,
  supplierService,
  ingredientService,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

// Mock Query Client
vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

// Mock services bundle directly
vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    supplierIngredientService: {
      getList: vi.fn(),
      get: vi.fn(),
      comparison: vi.fn(),
      current: vi.fn(),
      currentForIngredient: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    supplierService: {
      getList: vi.fn(),
      get: vi.fn(),
      getDetail: vi.fn(),
    },
    ingredientService: {
      getList: vi.fn(),
      get: vi.fn(),
      getUnitConversions: vi.fn(),
    },
  };
});

const mockPrices = [
  {
    id: 'sip-1',
    supplierId: 'sup-1',
    supplierTitle: 'Özgür Gıda A.Ş.',
    ingredientDefinitionId: 'ing-1',
    ingredientName: 'Un (Baklavalık)',
    ingredientCode: 'ING-UN',
    baseUnitCode: 'kg',
    purchaseUnitCode: 'çuval',
    unitPrice: 1200,
    taxRate: 1,
    currency: 'TRY',
    validFrom: '2025-01-01T00:00:00Z',
    validTo: '2025-12-31T00:00:00Z',
    minimumOrderQuantity: 5,
    leadTimeDays: 2,
    isActive: true,
    supplierProductCode: 'TED-UN-50',
  },
  {
    id: 'sip-2',
    supplierId: 'sup-2',
    supplierTitle: 'Beta Tarım Ltd.',
    ingredientDefinitionId: 'ing-1',
    ingredientName: 'Un (Baklavalık)',
    ingredientCode: 'ING-UN',
    baseUnitCode: 'kg',
    purchaseUnitCode: 'kg',
    unitPrice: 28,
    taxRate: 1,
    currency: 'TRY',
    validFrom: '2025-02-01T00:00:00Z',
    validTo: null,
    minimumOrderQuantity: 50,
    leadTimeDays: 1,
    isActive: false,
    supplierProductCode: null,
  },
];

const mockSuppliers = [
  { id: 'sup-1', title: 'Özgür Gıda A.Ş.', isActive: true },
  { id: 'sup-2', title: 'Beta Tarım Ltd.', isActive: true },
];

const mockIngredients = [
  {
    id: 'ing-1',
    name: 'Un (Baklavalık)',
    code: 'ING-UN',
    baseUnitCode: 'kg',
    unitConversions: [
      { id: 'uc-1', unitCode: 'çuval', conversionFactor: 50, isForPurchase: true, isForRecipe: true },
    ],
  },
];

const renderComponent = () =>
  render(
    <AbpProvider>
      <SupplierIngredientPricingView />
    </AbpProvider>
  );

describe('SupplierIngredientPricingView', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(supplierIngredientService.getList).mockResolvedValue({
      totalCount: 2,
      items: mockPrices as any,
    });

    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 2,
      items: mockSuppliers as any,
    });

    vi.mocked(ingredientService.getList).mockResolvedValue({
      totalCount: 1,
      items: mockIngredients as any,
    });

    vi.mocked(supplierIngredientService.comparison).mockResolvedValue([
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
        recommendationReason: 'En Düşük Fiyat',
      },
    ]);
  });

  it('renders header, stat cards, and table rows correctly', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Tedarikçi Fiyat Listesi')).toBeInTheDocument();
      expect(screen.getAllByText('Özgür Gıda A.Ş.').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Beta Tarım Ltd.').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('1200.00 TRY')).toBeInTheDocument();
      expect(screen.getByText('28.00 TRY')).toBeInTheDocument();
    });
  });

  it('filters by status when status filter dropdown is changed', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getAllByText('Özgür Gıda A.Ş.').length).toBeGreaterThanOrEqual(1);
    });

    const statusSelect = screen.getByDisplayValue('Tüm Durumlar');
    fireEvent.change(statusSelect, { target: { value: 'active' } });

    await waitFor(() => {
      expect(supplierIngredientService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: true })
      );
    });
  });

  it('filters by supplier when supplier dropdown is selected', async () => {
    renderComponent();

    expect(supplierService.getList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tüm Tedarikçiler' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Özgür' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Özgür',
        isActive: true,
        maxResultCount: 50,
      });
    });
    const supplierOption = (await screen.findAllByText('Özgür Gıda A.Ş.')).find((element) =>
      Boolean(element.closest('button'))
    );
    fireEvent.click(supplierOption!);

    await waitFor(() => {
      expect(supplierIngredientService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ supplierId: 'sup-1' })
      );
    });
  });

  it('loads ingredients only when searching in the ingredient filter', async () => {
    renderComponent();

    expect(ingredientService.getList).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tüm Malzemeler' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Un' } });

    await waitFor(() => {
      expect(ingredientService.getList).toHaveBeenCalledWith({
        filter: 'Un',
        isActive: true,
        maxResultCount: 50,
      });
    });
    expect(await screen.findByText('Un (Baklavalık) (ING-UN)')).toBeInTheDocument();
  });

  it('opens Form Drawer when Yeni Fiyat Ekle button is clicked', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Yeni Fiyat Ekle')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Yeni Fiyat Ekle'));

    await waitFor(() => {
      expect(screen.getByText('Yeni Tedarikçi Fiyatı Ekle')).toBeInTheDocument();
    });
  });

  it('opens Comparison Drawer and loads comparison when Karşılaştır is clicked', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getAllByText('Özgür Gıda A.Ş.').length).toBeGreaterThanOrEqual(1);
    });

    const compareButtons = screen.getAllByTitle('Fiyatları Karşılaştır');
    fireEvent.click(compareButtons[0]);

    await waitFor(() => {
      expect(supplierIngredientService.comparison).toHaveBeenCalledWith(
        'ing-1',
        expect.any(String)
      );
      expect(screen.getByText('Tedarikçi Fiyat Karşılaştırması')).toBeInTheDocument();
      expect(screen.getByText('Normalize Maliyet')).toBeInTheDocument();
      expect(screen.getByText('24.00 TRY')).toBeInTheDocument();
    });
  });

  it('opens Delete dialog and calls delete service upon confirmation', async () => {
    vi.mocked(supplierIngredientService.delete).mockResolvedValue(undefined);

    renderComponent();

    await waitFor(() => {
      expect(screen.getAllByText('Özgür Gıda A.Ş.').length).toBeGreaterThanOrEqual(1);
    });

    const deleteButtons = screen.getAllByTitle('Sil');
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Fiyat Tanımını Sil')).toBeInTheDocument();
      expect(screen.getByText('Evet, Sil')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Evet, Sil'));

    await waitFor(() => {
      expect(supplierIngredientService.delete).toHaveBeenCalledWith('sip-1');
    });
  });
});
