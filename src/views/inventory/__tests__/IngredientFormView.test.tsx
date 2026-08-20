import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientFormView from '../IngredientFormView';
import { ingredientService, supplierService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';
import RestaurantContext from '../../../context/RestaurantContext';

const mockNavigate = vi.fn();
let mockParams: { id?: string } = {};

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => mockParams,
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
  },
}));

describe('IngredientFormView Component', () => {
  const defaultRestaurantContext = {
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şube' },
    accessibleOus: [
      { id: 'ou-1', displayName: 'Kadıköy Şube' },
      { id: 'ou-2', displayName: 'Beşiktaş Şube' },
    ],
    loading: false,
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  };

  const mockIngredient = {
    id: 'ing-1',
    name: 'Zeytinyağı (Sızma)',
    code: 'ING-ZTN-01',
    description: 'Soğuk sıkım sızma zeytinyağı',
    baseUnitCode: 'litre',
    unitCost: 350,
    currency: 'TRY',
    reorderPoint: 10,
    targetStockLevel: 40,
    preferredSupplierId: 'supp-1',
    leadTimeDays: 2,
    wastePercentage: 1.5,
    allergens: [],
    calories: 884,
    protein: 0,
    carbohydrates: 0,
    fat: 100,
    organizationUnitIds: ['ou-1', 'ou-2'],
    unitConversions: [
      { id: 'c-1', unitCode: 'ml', conversionFactor: 0.001 },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = {};
    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{ id: 'supp-1', name: 'Ege Zeytin Ltd', code: 'SUPP-EGE' }] as any,
    });
  });

  it('renders create form and submits new ingredient', async () => {
    vi.mocked(ingredientService.create).mockResolvedValue({ id: 'new-ing-1' } as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <IngredientFormView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Yeni Hammadde Ekle')).toBeInTheDocument();
      expect(screen.getByLabelText(/Hammadde Adı/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Hammadde Adı/i), { target: { value: 'Domates Salçası' } });
    fireEvent.change(screen.getByLabelText(/Birim Alış Maliyeti/i), { target: { value: '45' } });

    const submitBtns = screen.getAllByText('Hammaddeyi Kaydet');
    fireEvent.click(submitBtns[0]);

    await waitFor(() => {
      expect(ingredientService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Domates Salçası',
          unitCost: 45,
          baseUnitCode: 'kg',
        })
      );
    });
  });

  it('submits backend allergen enum values while displaying Turkish labels', async () => {
    vi.mocked(ingredientService.create).mockResolvedValue({ id: 'new-ing-1' } as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <IngredientFormView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await screen.findByText('Yeni Hammadde Ekle');
    fireEvent.change(screen.getByLabelText(/Hammadde Adı/i), { target: { value: 'Süt' } });
    fireEvent.change(screen.getByLabelText(/Birim Alış Maliyeti/i), { target: { value: '25' } });
    fireEvent.click(screen.getByText('Süt ve Süt Ürünleri (Laktoz)'));
    fireEvent.click(screen.getAllByText('Hammaddeyi Kaydet')[0]);

    await waitFor(() => {
      expect(ingredientService.create).toHaveBeenCalledWith(
        expect.objectContaining({ allergenNames: ['Milk'] })
      );
    });
  });

  it('renders edit form and updates ingredient without sending unitConversions payload', async () => {
    mockParams = { id: 'ing-1' };
    vi.mocked(ingredientService.get).mockResolvedValue(mockIngredient as any);
    vi.mocked(ingredientService.update).mockResolvedValue({} as any);

    render(
      <AbpProvider>
        <RestaurantContext.Provider value={defaultRestaurantContext}>
          <IngredientFormView />
        </RestaurantContext.Provider>
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Hammadde Düzenle: Zeytinyağı (Sızma)')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Zeytinyağı (Sızma)')).toBeInTheDocument();
      expect(screen.getByDisplayValue('350')).toBeInTheDocument();
    });

    expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2);

    fireEvent.change(screen.getByLabelText(/Birim Alış Maliyeti/i), { target: { value: '380' } });

    const saveBtns = screen.getAllByText('Değişiklikleri Kaydet');
    fireEvent.click(saveBtns[0]);

    await waitFor(() => {
      expect(ingredientService.update).toHaveBeenCalledWith(
        'ing-1',
        expect.not.objectContaining({
          unitConversions: expect.anything(),
        })
      );
      expect(ingredientService.update).toHaveBeenCalledWith(
        'ing-1',
        expect.objectContaining({
          name: 'Zeytinyağı (Sızma)',
          unitCost: 380,
          organizationUnitIds: ['ou-1', 'ou-2'],
        })
      );
    });
  });
});
