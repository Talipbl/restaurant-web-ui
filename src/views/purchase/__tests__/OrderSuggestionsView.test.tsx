import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import OrderSuggestionsView from '../OrderSuggestionsView';
import {
  orderSuggestionService,
  supplierService,
  supplierIngredientService,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

// Mock Router
const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock Query Client
vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

// Mock services bundle
vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    orderSuggestionService: {
      getSuggestions: vi.fn(),
      convert: vi.fn(),
    },
    supplierService: {
      getList: vi.fn(),
    },
    supplierIngredientService: {
      current: vi.fn(),
    },
  };
});

// Mock RestaurantContext to provide an active branch
const mockRestaurantContextValue = {
  currentOuId: 'ou-branch-1',
  currentOu: { id: 'ou-branch-1', displayName: 'Kadıköy Şubesi' },
  accessibleOus: [{ id: 'ou-branch-1', displayName: 'Kadıköy Şubesi' }],
  loading: false,
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockSuggestions = [
  {
    ingredientDefinitionId: 'ing-1',
    ingredientName: 'Un (Baklavalık)',
    ingredientCode: 'ING-UN',
    baseUnitCode: 'kg',
    allowedPurchaseUnits: [
      { code: 'kg', label: 'kg (Ana Birim)', conversionFactor: 1 },
      { code: 'çuval', label: 'çuval (50 kg)', conversionFactor: 50 },
    ],
    currentStock: 15,
    reorderPoint: 50,
    targetStockLevel: 100,
    dailyConsumptionRate: 12,
    leadTimeDays: 2,
    usedDefaultLeadTime: false,
    suggestedBaseQuantity: 85,
    purchaseUnitCode: 'çuval',
    suggestedPurchaseQuantity: 2,
    baseUnitEquivalentAfterRounding: 100,
    supplierId: 'sup-1',
    supplierTitle: 'Özgür Gıda A.Ş.',
    unitPrice: 1200,
    taxRate: 1,
    currency: 'TRY',
    minimumOrderQuantity: 1,
    selectionReason: 1, // Tercih edilen tedarikçi
  },
  {
    ingredientDefinitionId: 'ing-2',
    ingredientName: 'Zeytinyağı (Riviera)',
    ingredientCode: 'ING-ZYT',
    baseUnitCode: 'lt',
    allowedPurchaseUnits: [
      { code: 'lt', label: 'lt (Ana Birim)', conversionFactor: 1 },
      { code: 'teneke', label: 'teneke (18 lt)', conversionFactor: 18 },
    ],
    currentStock: 5,
    reorderPoint: 20,
    targetStockLevel: 40,
    dailyConsumptionRate: 3,
    leadTimeDays: 3,
    usedDefaultLeadTime: true,
    suggestedBaseQuantity: 35,
    purchaseUnitCode: 'teneke',
    suggestedPurchaseQuantity: 2,
    baseUnitEquivalentAfterRounding: 36,
    supplierId: null, // No supplier / price
    supplierTitle: null,
    unitPrice: null,
    taxRate: null,
    currency: null,
    selectionReason: 4, // Geçerli fiyat bulunamadı
  },
];

const mockSuppliers = [
  { id: 'sup-1', title: 'Özgür Gıda A.Ş.', isActive: true },
  { id: 'sup-2', title: 'Beta Tarım Ltd.', isActive: true },
];

const renderComponent = () =>
  render(
    <AbpProvider>
      <OrderSuggestionsView />
    </AbpProvider>
  );

describe('OrderSuggestionsView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(orderSuggestionService.getSuggestions).mockImplementation(
      async () => mockSuggestions as any
    );

    vi.mocked(supplierService.getList).mockImplementation(async () => ({
      totalCount: 2,
      items: mockSuppliers as any,
    }));

    vi.mocked(supplierIngredientService.current).mockImplementation(async (supId, ingId) => {
      if (supId === 'sup-2' && ingId === 'ing-2') {
        return {
          id: 'si-2',
          supplierId: 'sup-2',
          ingredientDefinitionId: 'ing-2',
          unitPrice: 350,
          taxRate: 1,
          currency: 'TRY',
          purchaseUnitCode: 'teneke',
          leadTimeDays: 2,
        } as any;
      }
      return null as any;
    });
  });

  it('renders suggestions list, stock levels, and badges correctly', async () => {
    renderComponent();

    expect(await screen.findByText('Sipariş Önerileri')).toBeInTheDocument();
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getByText('Zeytinyağı (Riviera)')).toBeInTheDocument();
    expect(screen.getByText('Tercih edilen tedarikçi')).toBeInTheDocument();
    expect(screen.getByText('Tedarikçi Seçilmedi')).toBeInTheDocument();
    expect(screen.getByText(/Varsayılan teslim süresi/i)).toBeInTheDocument();
  });

  it('uses purchase units returned with suggestions without loading ingredients', async () => {
    renderComponent();

    expect(await screen.findByText('Un (Baklavalık)')).toBeInTheDocument();

    // The purchase units should contain 'kg (Ana Birim)' and 'çuval (50 kg)', but not 'paket'
    expect(screen.getByText(/kg \(Ana Birim\)/i)).toBeInTheDocument();
    expect(screen.getByText(/çuval \(50 kg\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/paket/i)).not.toBeInTheDocument();
  });

  it('loads suppliers only when searching and fetches the selected supplier price', async () => {
    renderComponent();

    expect(await screen.findByText('Zeytinyağı (Riviera)')).toBeInTheDocument();
    expect(supplierService.getList).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Tedarikçi Seçiniz/i }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Beta' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Beta',
        isActive: true,
        maxResultCount: 50,
      });
    });
    fireEvent.click(await screen.findByText('Beta Tarım Ltd.'));

    await waitFor(() => {
      expect(supplierIngredientService.current).toHaveBeenCalledWith('sup-2', 'ing-2');
    });

    expect(await screen.findByDisplayValue('350')).toBeInTheDocument();
  });

  it('re-calculates base unit equivalent when quantity is edited', async () => {
    renderComponent();

    expect(await screen.findByText('Un (Baklavalık)')).toBeInTheDocument();

    const qtyInputs = screen.getAllByDisplayValue('2');
    // Change quantity from 2 to 3 (3 * 50 = 150 kg)
    fireEvent.change(qtyInputs[0], { target: { value: '3' } });

    expect(qtyInputs[0]).toHaveValue(3);
    expect(screen.getByText(/≈ 150 kg/i)).toBeInTheDocument();
  });

  it('opens confirmation modal and converts selected lines to draft purchase orders', async () => {
    vi.mocked(orderSuggestionService.convert).mockImplementation(async () => [
      {
        id: 'po-101',
        orderNumber: 'PO-2026-001',
        supplierId: 'sup-1',
        supplierTitle: 'Özgür Gıda A.Ş.',
        orderDate: '2026-08-15',
        status: 1,
        currency: 'TRY',
        totalAmount: 2400,
        totalNetAmount: 2376.24,
        totalTaxAmount: 23.76,
        lines: [
          {
            id: 1,
            ingredientDefinitionId: 'ing-1',
            ingredientName: 'Un (Baklavalık)',
            ingredientCode: 'ING-UN',
            baseUnitCode: 'kg',
            quantity: 2,
            purchaseUnitCode: 'çuval',
            unitPrice: 1200,
            taxRate: 1,
            lineNetAmount: 2376.24,
            lineTaxAmount: 23.76,
            lineTotalAmount: 2400,
            receivedQuantity: 0,
            remainingQuantity: 2,
          },
        ],
      },
    ]);

    renderComponent();

    const convertBtns = await screen.findAllByRole('button', {
      name: /Taslak Siparişlere Dönüştür/i,
    });
    expect(convertBtns.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(convertBtns[0]);

    // Confirmation dialog appears
    expect(await screen.findByText('Taslak Siparişlere Dönüştür')).toBeInTheDocument();
    expect(screen.getByText('Evet, Siparişleri Oluştur')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Evet, Siparişleri Oluştur'));

    // Result modal appears
    await waitFor(() => {
      expect(orderSuggestionService.convert).toHaveBeenCalledWith([
        {
          ingredientDefinitionId: 'ing-1',
          supplierId: 'sup-1',
          quantity: 2,
          purchaseUnitCode: 'çuval',
          unitPrice: 1200,
          taxRate: 1,
          currency: 'TRY',
        },
      ]);
    });

    expect(await screen.findByText(/1 Taslak Sipariş Oluşturuldu/i)).toBeInTheDocument();
    expect(screen.getByText('PO-2026-001')).toBeInTheDocument();
    expect(screen.getByText('Satın Alma Siparişlerine Git')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Satın Alma Siparişlerine Git'));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/purchase-orders' });
  });
});
