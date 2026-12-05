import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientManagementView from '../IngredientManagementView';
import { ingredientService, supplierService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getList: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deleteIngredient: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
    getUnitConversions: vi.fn(),
    addUnitConversion: vi.fn(),
    deleteUnitConversion: vi.fn(),
  },
}));

vi.mock('../../../api/services/supplier/supplierService', () => ({
  supplierService: {
    getList: vi.fn(),
  },
}));

describe('IngredientManagementView Component', () => {
  const mockIngredients = [
    {
      id: 'ing-1',
      name: 'Un (Baklavalık)',
      code: 'ING-UN',
      baseUnitCode: 'kg',
      unitCost: 20,
      currentStock: 100,
      reorderPoint: 50,
      targetStockLevel: 200,
      isBelowReorderPoint: false,
      isActive: true,
      unitConversions: [
        { id: 'c-1', unitCode: 'g', conversionFactor: 0.001, isForPurchase: true, isForRecipe: true },
        { id: 'c-2', unitCode: 'çuval', conversionFactor: 50, isForPurchase: true, isForRecipe: false },
      ],
    },
    {
      id: 'ing-2',
      name: 'Tereyağı',
      code: 'ING-YAG',
      baseUnitCode: 'kg',
      unitCost: 250,
      currentStock: 5,
      reorderPoint: 10,
      targetStockLevel: 30,
      isBelowReorderPoint: true,
      isActive: true,
      unitConversions: [],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.getList).mockResolvedValue({
      totalCount: 2,
      items: mockIngredients as any,
    });
  });

  it('renders ingredient list, metrics, stock values, and unit conversion counts', async () => {
    render(
      <AbpProvider>
        <IngredientManagementView />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
      expect(screen.getByText('Tereyağı')).toBeInTheDocument();
      expect(screen.getByText('Toplam Hammadde')).toBeInTheDocument();
      expect(screen.getByText('Kritik Stok Uyarısı')).toBeInTheDocument();
      expect(screen.getByText('₺2000.00')).toBeInTheDocument(); // 100 * 20
      expect(screen.getByText('₺1250.00')).toBeInTheDocument(); // 5 * 250
      expect(screen.getByText('+2 dönüşüm')).toBeInTheDocument();
    });
  });

  it('sends server-side search query when searching', async () => {
    render(
      <AbpProvider>
        <IngredientManagementView />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Hammadde adı veya kodu ile ara...');
    fireEvent.change(searchInput, { target: { value: 'Tereyağı' } });

    await waitFor(() => {
      expect(ingredientService.getList).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: 'Tereyağı',
        })
      );
    });
  });

  it('sends the selected supplier as the ingredient-list filter', async () => {
    vi.mocked(supplierService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{ id: 'supplier-1', title: 'Test Tedarikçi', isActive: true }],
    } as any);

    render(
      <AbpProvider>
        <IngredientManagementView />
      </AbpProvider>
    );

    expect(supplierService.getList).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Tüm Tedarikçiler' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Test' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Test',
        isActive: true,
        maxResultCount: 50,
      });
    });

    fireEvent.click(await screen.findByText('Test Tedarikçi'));

    await waitFor(() => {
      expect(ingredientService.getList).toHaveBeenCalledWith(
        expect.objectContaining({ supplierId: 'supplier-1' })
      );
    });
  });

  it('navigates to /ingredients/new when Yeni Hammadde Ekle button is clicked', async () => {
    render(
      <AbpProvider>
        <IngredientManagementView />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Yeni Hammadde Ekle')).toBeInTheDocument();
    });

    const addBtn = screen.getByText('Yeni Hammadde Ekle');
    fireEvent.click(addBtn);

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/ingredients/new' });
  });
});
