import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientDetailDrawer from '../IngredientDetailDrawer';
import { ingredientService } from '../../../../api/services';
import { AbpProvider } from '../../../../context/AbpContext';

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    get: vi.fn(),
    getUnitConversions: vi.fn(),
    addUnitConversion: vi.fn(),
    deleteUnitConversion: vi.fn(),
  },
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

describe('IngredientDetailDrawer Component', () => {
  const mockIngredient = {
    id: 'ing-1',
    name: 'Süt (Tam Yağlı)',
    code: 'ING-SUT',
    baseUnitCode: 'litre',
    unitCost: 32.0,
    currency: 'TRY',
    currentStock: 15,
    reorderPoint: 20,
    targetStockLevel: 50,
    isBelowReorderPoint: true,
    wastePercentage: 2,
    allergens: ['Süt ve Süt Ürünleri (Laktoz)'],
    calories: 62,
    protein: 3.2,
    carbohydrates: 4.8,
    fat: 3.5,
    isActive: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ingredientService.get).mockResolvedValue(mockIngredient as any);
    vi.mocked(ingredientService.getUnitConversions).mockResolvedValue([
      {
        id: 'conv-1',
        unitCode: 'ml',
        fromUnitCode: 'ml',
        toUnitCode: 'litre',
        conversionFactor: 0.001,
        isForPurchase: true,
        isForRecipe: true,
      },
    ]);
  });

  it('renders ingredient details, low stock warning, allergens and tenant-wide unit conversion warning', async () => {
    render(
      <AbpProvider>
        <IngredientDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredient={mockIngredient as any}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
          onRefreshList={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Süt (Tam Yağlı)')[0]).toBeInTheDocument();
      expect(screen.getByText('Kritik Stok Uyarısı')).toBeInTheDocument();
      expect(screen.getByText('Süt ve Süt Ürünleri (Laktoz)')).toBeInTheDocument();
      expect(screen.getByText('Tenant-Geneli Tanım Uyarısı')).toBeInTheDocument();
      expect(screen.getByText(/1 ml =/)).toBeInTheDocument();
    });
  });

  it('automatically sets locked factor for metric pairs like ml -> litre', async () => {
    vi.mocked(ingredientService.getUnitConversions).mockResolvedValue([]);
    vi.mocked(ingredientService.addUnitConversion).mockResolvedValue({} as any);

    render(
      <AbpProvider>
        <IngredientDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredient={mockIngredient as any}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
          onRefreshList={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('+ Yeni Alternatif Birim Dönüşümü Ekle')).toBeInTheDocument();
    });

    const unitSelect = screen.getByRole('combobox');
    fireEvent.change(unitSelect, { target: { value: 'ml' } });

    await waitFor(() => {
      expect(screen.getByText('Otomatik Metrik')).toBeInTheDocument();
    });
  });

  it('calls onEdit when Malzemeyi Düzenle button is clicked', async () => {
    const onEdit = vi.fn();
    render(
      <AbpProvider>
        <IngredientDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          ingredient={mockIngredient as any}
          onEdit={onEdit}
          onToggleStatus={vi.fn()}
          onRefreshList={vi.fn()}
        />
      </AbpProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Malzemeyi Düzenle')).toBeInTheDocument();
    });

    const editBtn = screen.getByText('Malzemeyi Düzenle');
    fireEvent.click(editBtn);

    expect(onEdit).toHaveBeenCalledWith(mockIngredient);
  });
});
