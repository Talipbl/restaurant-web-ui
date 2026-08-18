import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ProductVariantManagementDrawer from '../ProductVariantManagementDrawer';
import { productVariantService } from '../../../../api/services/product/productVariantService';
import { productVariantPriceService } from '../../../../api/services/product/productVariantPriceService';
import { productAllergenService } from '../../../../api/services/inventory/productAllergenService';
import { organizationUnitService } from '../../../../api/services/shared/organizationUnitService';
import { ProductStockMode } from '../../../../api/models/commerce';

const mockProduct = {
  id: 'prod-1',
  name: 'Klasik Burger',
  code: 'PRD-001',
  price: 150,
  currency: 'TRY',
  unit: 'adet',
  stockMode: ProductStockMode.Recipe,
  categoryId: 'cat-1',
  categoryName: 'Burgerler',
  isActive: true,
  creationTime: '2026-08-01T10:00:00Z',
};

const mockVariants = [
  {
    id: 'var-1',
    productId: 'prod-1',
    name: 'Tek Köfteli',
    code: 'PRD-001-S',
    price: 150,
    currency: 'TRY',
    unit: 'adet',
    stockMode: ProductStockMode.Recipe,
    isActive: true,
    isDefault: true,
    displayOrder: 1,
  },
  {
    id: 'var-2',
    productId: 'prod-1',
    name: 'Duble Köfteli',
    code: 'PRD-001-D',
    price: 220,
    currency: 'TRY',
    unit: 'adet',
    stockMode: ProductStockMode.Recipe,
    isActive: true,
    isDefault: false,
    displayOrder: 2,
  },
];

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('../../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn(),
    getOrganizationUnitIds: vi.fn(),
    getCostHistory: vi.fn(),
    getComponents: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
    setOrganizationUnits: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/productVariantPriceService', () => ({
  productVariantPriceService: {
    getList: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../../../api/services/inventory/productAllergenService', () => ({
  productAllergenService: {
    get: vi.fn(),
    updateManualInfo: vi.fn(),
  },
}));

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn().mockResolvedValue({
      accessibleOrganizationUnits: [
        { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
        { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
      ],
    }),
  },
}));

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn().mockResolvedValue([]),
  },
}));

describe('ProductVariantManagementDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productVariantService.getList).mockResolvedValue(mockVariants as any);
    vi.mocked(productVariantService.getOrganizationUnitIds).mockResolvedValue(['ou-1']);
    vi.mocked(productVariantService.getCostHistory).mockResolvedValue([
      { snapshotTime: '2026-08-10T12:00:00Z', cost: 65, currency: 'TRY' },
    ]);
    vi.mocked(productVariantPriceService.getList).mockResolvedValue([]);
    vi.mocked(productAllergenService.get).mockResolvedValue({
      isUnknown: false,
      allergenNames: ['Gluten', 'Süt'],
      crossContaminationNote: 'Susam içerebilir',
      nutrition: { calories: 550, protein: 32, fat: 28, carbs: 45 },
    });
  });

  it('renders variants and loads details cleanly without triggering onError for missing auxiliary data', async () => {
    const onError = vi.fn();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    // Simulate 404 on allergen & cost-history
    vi.mocked(productAllergenService.get).mockRejectedValue(new Error('Allergen record not found'));
    vi.mocked(productVariantService.getCostHistory).mockRejectedValue(new Error('Cost history not found'));

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={onClose}
        onSuccess={onSuccess}
        onError={onError}
      />
    );

    await waitFor(() => {
      expect(productVariantService.getList).toHaveBeenCalledWith('prod-1');
    });

    expect(await screen.findByText('Klasik Burger · Varyant Yönetimi')).toBeInTheDocument();
    expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    expect(screen.getByText('PRD-001-D')).toBeInTheDocument();

    // onError must not be called repeatedly because auxiliary 404s are safely caught
    expect(onError).not.toHaveBeenCalled();
  });

  it('switches between tabs and displays cost / allergen information', async () => {
    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    });

    // Switch to Cost tab
    const costTab = await screen.findByRole('button', { name: /Maliyet & Marj/i });
    fireEvent.click(costTab);

    expect(screen.getByText('Reçete Maliyeti & Brüt Kâr Marjı')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('₺65.00').length).toBeGreaterThan(0);
    });

    // Switch to Allergen tab
    const allergenTab = await screen.findByRole('button', { name: /Alerjen & Besin/i });
    fireEvent.click(allergenTab);

    expect(screen.getByText('Alerjen ve Besin Değerleri')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Gluten, Süt/i)).toBeInTheDocument();
    });
  });

  it('allows starting creation of a new variant and switches to empty form', async () => {
    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(productVariantService.getList).toHaveBeenCalled();
    });

    const newBtn = screen.getByRole('button', { name: /Yeni/i });
    fireEvent.click(newBtn);

    expect(screen.getByText('Varyant Kodu *')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Varyant Oluştur/i })).toBeInTheDocument();
  });
});
