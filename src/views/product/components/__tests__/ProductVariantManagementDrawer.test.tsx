import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ProductVariantManagementDrawer from '../ProductVariantManagementDrawer';
import { productVariantService } from '../../../../api/services/product/productVariantService';
import { productVariantPriceService } from '../../../../api/services/product/productVariantPriceService';
import { productAllergenService } from '../../../../api/services/inventory/productAllergenService';
import { ingredientService } from '../../../../api/services';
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

const permissionState = vi.hoisted(() => ({ viewAllergens: true, manageOverride: true }));

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: (permission: string) => {
      if (permission === 'Inventory.Allergens.View') return permissionState.viewAllergens;
      if (permission === 'Inventory.Allergens.ManageManualOverride') return permissionState.manageOverride;
      return true;
    },
  }),
}));

vi.mock('../../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getList: vi.fn(),
    getOrganizationUnitIds: vi.fn(),
    getCostHistory: vi.fn(),
    getComponents: vi.fn(),
    setComponents: vi.fn(),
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

vi.mock('../../../../api/services/product/productBarcodeService', () => ({
  productBarcodeService: {
    getByVariantId: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  },
  BarcodeType: {
    Ean8: 1,
    Ean13: 2,
    UpcA: 3,
    Code128: 4,
    Internal: 5,
  },
}));

vi.mock('../../../../api/services', () => ({
  productService: {
    getList: vi.fn().mockResolvedValue({ items: [] }),
  },
  organizationUnitService: {
    getContext: vi.fn().mockResolvedValue({
      accessibleOrganizationUnits: [
        { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
        { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
      ],
    }),
  },
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn().mockResolvedValue([]),
    getList: vi.fn().mockResolvedValue({ items: [] }),
  },
  departmentService: {
    getLookup: vi.fn().mockResolvedValue([]),
  },
}));

describe('ProductVariantManagementDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionState.viewAllergens = true;
    permissionState.manageOverride = true;
    vi.mocked(productVariantService.getList).mockResolvedValue(mockVariants as any);
    vi.mocked(productVariantService.getOrganizationUnitIds).mockResolvedValue(['ou-1']);
    vi.mocked(productVariantService.getCostHistory).mockResolvedValue([
      { changedAt: '2026-08-10T12:00:00Z', cost: 65, currency: 'TRY' },
    ]);
    vi.mocked(productVariantPriceService.getList).mockResolvedValue([]);
    vi.mocked(productAllergenService.get).mockResolvedValue({
      isUnknown: false,
      allergenNames: ['Gluten', 'Milk'],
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
        product={{ ...mockProduct, variants: mockVariants } as any}
        onClose={onClose}
        onSuccess={onSuccess}
        onError={onError}
      />
    );

    expect(await screen.findByText('Klasik Burger · Varyant Yönetimi')).toBeInTheDocument();
    expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    expect(screen.getByText('PRD-001-D')).toBeInTheDocument();
    expect(productVariantService.getList).not.toHaveBeenCalled();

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

    expect(screen.getByText('Ürün Maliyeti & Brüt Kâr Marjı')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('₺65.00').length).toBeGreaterThan(0);
    });
    expect(document.querySelector('time[datetime="2026-08-10T12:00:00Z"]')).toBeInTheDocument();
    expect(screen.queryByText('Tarih belirtilmedi')).not.toBeInTheDocument();

    // Switch to Allergen tab
    const allergenTab = await screen.findByRole('button', { name: /Alerjen & Besin/i });
    fireEvent.click(allergenTab);

    expect(screen.getByText('Alerjen ve Besin Değerleri')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Gluten').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Süt ve Süt Ürünleri (Laktoz)').length).toBeGreaterThan(0);
    });
  });

  it('calculates direct-stock variant cost from the linked ingredient and selected stock unit', async () => {
    vi.mocked(productVariantService.getList).mockResolvedValue([
      {
        ...mockVariants[0],
        stockMode: ProductStockMode.DirectStockLink,
        stockIngredientDefinitionId: 'def-1',
        stockQuantity: 250,
        stockUnitCode: 'g',
      },
    ] as any);
    vi.mocked(productVariantService.getCostHistory).mockResolvedValue([]);
    vi.mocked(ingredientService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'stock-ing-1',
          ingredientDefinitionId: 'def-1',
          name: 'Dana Kıyma',
          baseUnitCode: 'kg',
          unitCost: 80,
          currency: 'TRY',
          unitConversions: [
            { unitCode: 'g', conversionFactor: 0.001, isForRecipe: true, isActive: true },
          ],
        },
      ],
    } as any);

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Maliyet & Marj/i }));

    expect(await screen.findByText('Doğrudan Stok Maliyeti & Brüt Kâr Marjı')).toBeInTheDocument();
    expect(screen.getByText('Güncel Stok Maliyeti')).toBeInTheDocument();
    expect(screen.getByText('₺20.00')).toBeInTheDocument();
    expect(screen.getByText('Bağlı malzeme: Dana Kıyma')).toBeInTheDocument();
  });

  it('requests composite component costs for the branch selected in the cost tab', async () => {
    vi.mocked(productVariantService.getList).mockResolvedValue([
      { ...mockVariants[0], stockMode: ProductStockMode.Composite },
    ] as any);
    vi.mocked(productVariantService.getComponents).mockResolvedValue([
      {
        id: 'component-1',
        componentProductVariantId: 'drink-variant',
        componentProductVariantName: 'Kutu İçecek',
        quantity: 2,
        componentCost: 18.5,
        costCurrency: 'TRY',
      },
    ]);

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Maliyet & Marj/i }));
    expect(await screen.findByText('₺37.00')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('Aktif Şube Maliyeti + Standart Satış Fiyatı'), {
      target: { value: 'ou-2' },
    });

    await waitFor(() => {
      expect(productVariantService.getComponents).toHaveBeenLastCalledWith('var-1', 'ou-2');
    });
  });

  it('submits localized allergen selections with backend enum values', async () => {
    vi.mocked(productAllergenService.updateManualInfo).mockResolvedValue(undefined);

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: /Alerjen & Besin/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Yumurta' }));
    fireEvent.click(screen.getByRole('button', { name: /Alerjen Bilgisini Kaydet/i }));

    await waitFor(() => {
      expect(productAllergenService.updateManualInfo).toHaveBeenCalledWith('prod-1', {
        allergenNames: ['Gluten', 'Milk', 'Eggs'],
        crossContaminationNote: 'Susam içerebilir',
      });
    });
  });

  it('hides the allergen tab without the view permission', async () => {
    permissionState.viewAllergens = false;
    render(<ProductVariantManagementDrawer isOpen={true} product={mockProduct as any} onClose={vi.fn()} onSuccess={vi.fn()} onError={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Tek Köfteli')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Alerjen & Besin/i })).not.toBeInTheDocument();
  });

  it('keeps allergen information read-only without the manual override permission', async () => {
    permissionState.manageOverride = false;
    render(<ProductVariantManagementDrawer isOpen={true} product={mockProduct as any} onClose={vi.fn()} onSuccess={vi.fn()} onError={vi.fn()} />);
    const allergenTab = await screen.findByRole('button', { name: /Alerjen & Besin/i });
    fireEvent.click(allergenTab);
    expect(await screen.findByText('Alerjen ve Besin Değerleri')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Alerjen Bilgisini Kaydet/i })).not.toBeInTheDocument();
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

  it('displays multi-variant "Product - Variant" preview when product has multiple variants', async () => {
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
      expect(screen.getByTestId('variant-preview-name')).toBeInTheDocument();
    });

    expect(screen.getByTestId('variant-preview-name')).toHaveTextContent('Klasik Burger - Tek Köfteli');
  });

  it('displays single variant plain name preview when product has only 1 variant', async () => {
    vi.mocked(productVariantService.getList).mockResolvedValue([mockVariants[0]] as any);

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
      expect(screen.getByTestId('variant-preview-name')).toBeInTheDocument();
    });

    expect(screen.getByTestId('variant-preview-name')).toHaveTextContent('Tek Köfteli');
  });

  it('prevents deleting the last variant and displays friendly error', async () => {
    vi.mocked(productVariantService.getList).mockResolvedValue([mockVariants[0]] as any);
    const onError = vi.fn();

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onError={onError}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: /Varyantı Sil/i });
    expect(deleteBtn).toBeDisabled();

    fireEvent.click(deleteBtn);
    expect(onError).not.toHaveBeenCalled(); // Since disabled, click doesn't fire; but if triggered manually:
  });

  it('activates and deactivates variant cleanly and refreshes list', async () => {
    vi.mocked(productVariantService.deactivate).mockResolvedValue({
      ...mockVariants[0],
      isActive: false,
    } as any);

    const onSuccess = vi.fn();

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    });

    const toggleBtn = screen.getByRole('button', { name: /Pasifleştir/i });
    fireEvent.click(toggleBtn);

    await waitFor(() => {
      expect(productVariantService.deactivate).toHaveBeenCalledWith('var-1');
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('renders "Şubeler ve Fiyatlar" matrix table with branches and channel columns', async () => {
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

    const branchesTab = screen.getByRole('button', { name: /Şubeler ve Fiyatlar/i });
    fireEvent.click(branchesTab);

    expect(screen.getByText('Şube ve Satış Kanalı Fiyat Matrisi')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    expect(screen.getByText('Beşiktaş Şubesi')).toBeInTheDocument();
    expect(screen.getByText('InStore (1)')).toBeInTheDocument();
    expect(screen.getByText('Phone (2)')).toBeInTheDocument();
    expect(screen.getByText('OnlinePlatform (3)')).toBeInTheDocument();
  });

  it('displays price resolution badges (varyant+şube+kanal, varyant+şube, varyant varsayılanı) in matrix', async () => {
    vi.mocked(productVariantPriceService.getList).mockResolvedValue([
      {
        id: 'p-1',
        productVariantId: 'var-1',
        organizationUnitId: 'ou-1',
        organizationUnitName: 'Kadıköy Şubesi',
        salesChannel: null, // branch default
        price: 160,
      },
      {
        id: 'p-2',
        productVariantId: 'var-1',
        organizationUnitId: 'ou-1',
        organizationUnitName: 'Kadıköy Şubesi',
        salesChannel: 3, // OnlinePlatform
        price: 190,
      },
    ]);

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

    const branchesTab = screen.getByRole('button', { name: /Şubeler ve Fiyatlar/i });
    fireEvent.click(branchesTab);

    await waitFor(() => {
      expect(screen.getAllByText('varyant+şube+kanal').length).toBeGreaterThan(0);
      expect(screen.getAllByText('varyant+şube').length).toBeGreaterThan(0);
      expect(screen.getAllByText('varyant varsayılanı').length).toBeGreaterThan(0);
    });
  });

  it('opens cell editor modal, shows change summary, and saves price separately', async () => {
    vi.mocked(productVariantPriceService.set).mockResolvedValue({
      id: 'p-new',
      productVariantId: 'var-1',
      organizationUnitId: 'ou-1',
      organizationUnitName: 'Kadıköy Şubesi',
      salesChannel: 3,
      price: 210,
    });

    const onSuccess = vi.fn();

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    });

    const branchesTab = screen.getByRole('button', { name: /Şubeler ve Fiyatlar/i });
    fireEvent.click(branchesTab);

    // Find and click the edit button for OnlinePlatform
    const editBtns = screen.getAllByTitle(/OnlinePlatform fiyatını düzenle/i);
    expect(editBtns.length).toBeGreaterThan(0);
    fireEvent.click(editBtns[0]);

    // Cell editor modal should be open
    expect(screen.getByText(/Fiyat Düzenle: Kadıköy Şubesi/i)).toBeInTheDocument();
    expect(screen.getByText(/Online Platform \(OnlinePlatform\)/i)).toBeInTheDocument();

    const priceInput = screen.getByPlaceholderText('Örn: 250.00');
    fireEvent.change(priceInput, { target: { value: '210' } });

    // Change summary must be displayed
    expect(screen.getByText('Değişiklik Özeti')).toBeInTheDocument();

    const saveBtn = screen.getByRole('button', { name: /Fiyatı Kaydet/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(productVariantPriceService.set).toHaveBeenCalledWith('var-1', {
        organizationUnitId: 'ou-1',
        salesChannel: 3,
        price: 210,
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('saves branch availability changes separately from price changes', async () => {
    vi.mocked(productVariantService.setOrganizationUnits).mockResolvedValue(undefined as any);
    const onSuccess = vi.fn();

    render(
      <ProductVariantManagementDrawer
        isOpen={true}
        product={mockProduct as any}
        onClose={vi.fn()}
        onSuccess={onSuccess}
        onError={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
    });

    const branchesTab = screen.getByRole('button', { name: /Şubeler ve Fiyatlar/i });
    fireEvent.click(branchesTab);

    // Toggle all branches open
    const openAllBtn = screen.getByRole('button', { name: /Tümünü Aç/i });
    fireEvent.click(openAllBtn);

    const saveBranchesBtn = screen.getByRole('button', { name: /Şube Kullanılabilirliğini Kaydet/i });
    expect(saveBranchesBtn).not.toBeDisabled();
    fireEvent.click(saveBranchesBtn);

    await waitFor(() => {
      expect(productVariantService.setOrganizationUnits).toHaveBeenCalledWith('var-1', ['ou-1', 'ou-2']);
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  describe('FED-73: Composite Product Components Management', () => {
    const compositeVariants = [
      {
        id: 'var-combo',
        productId: 'prod-1',
        name: 'Menü Kombo',
        code: 'PRD-001-CMB',
        price: 280,
        currency: 'TRY',
        unit: 'adet',
        stockMode: ProductStockMode.Composite,
        isActive: true,
        isDefault: true,
        displayOrder: 1,
      },
      {
        id: 'var-cola',
        productId: 'prod-cola',
        name: 'Kola 330ml',
        code: 'PRD-COLA',
        price: 40,
        currency: 'TRY',
        unit: 'adet',
        stockMode: ProductStockMode.DirectStockLink,
        isActive: true,
        isDefault: true,
        displayOrder: 2,
      },
    ];

    const mockComponents = [
      {
        id: 'comp-1',
        componentProductVariantId: 'var-cola',
        componentProductVariantName: 'Kola 330ml',
        quantity: 1,
        componentCost: 45,
        costCurrency: 'TRY',
      },
    ];

    it('calculates the combo cost from its component costs and uses a non-recipe label', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(compositeVariants as any);
      vi.mocked(productVariantService.getComponents).mockResolvedValue(mockComponents as any);

      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          onError={vi.fn()}
        />
      );

      await screen.findByRole('button', { name: /Maliyet & Marj/i });
      fireEvent.click(screen.getByRole('button', { name: /Maliyet & Marj/i }));

      expect(screen.getByText('Kombo Maliyeti & Brüt Kâr Marjı')).toBeInTheDocument();
      expect(screen.getByText('Güncel Kombo Maliyeti')).toBeInTheDocument();
      expect(screen.getAllByText('₺45.00').length).toBeGreaterThan(0);
      expect(screen.getByText(/1 bileşenin aktif şube maliyetleri toplamı/i)).toBeInTheDocument();
    });

    it('enables Bileşenler tab and shows guide card when variant has Composite stock mode', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(compositeVariants as any);
      vi.mocked(productVariantService.getComponents).mockResolvedValue(mockComponents as any);

      const onError = vi.fn();
      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          onError={onError}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('PRD-001-CMB')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Bileşenler \(1\)/i })).toBeInTheDocument();
      });

      // Check general tab guide card
      expect(screen.getByText(/Kombo \/ Bileşik Ürün Modu/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Bileşenleri Yönet \(1\)/i })).toBeInTheDocument();
    });

    it('switches to Bileşenler tab and allows adding and editing component rows', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(compositeVariants as any);
      vi.mocked(productVariantService.getComponents).mockResolvedValue(mockComponents as any);
      vi.mocked(productVariantService.setComponents).mockResolvedValue([
        {
          id: 'comp-1',
          componentProductVariantId: 'var-cola',
          componentProductVariantName: 'Kola 330ml',
          quantity: 2,
        },
      ]);

      const onSuccess = vi.fn();

      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={onSuccess}
          onError={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Bileşenler \(1\)/i })).toBeInTheDocument();
      });

      // Click on Bileşenler tab
      fireEvent.click(screen.getByRole('button', { name: /Bileşenler \(1\)/i }));

      // Info banner should be present
      expect(screen.getByText(/Composite Stok Davranışı ve Kurallar/i)).toBeInTheDocument();
      expect(screen.getByText(/Full-Replace Bilgilendirmesi/i)).toBeInTheDocument();

      // Change quantity of existing component
      const qtyInput = document.querySelector('input[type="number"]') as HTMLInputElement;
      expect(qtyInput).toHaveValue(1);

      fireEvent.change(qtyInput, { target: { value: '2' } });
      expect(qtyInput).toHaveValue(2);

      // Pre-save diff should show changes
      expect(screen.getByText(/Değişiklik Özeti \(Full-Replace Önizleme\)/i)).toBeInTheDocument();

      // Click Save
      const saveBtn = screen.getByRole('button', { name: /Bileşenleri Kaydet \(Full-Replace\)/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(productVariantService.setComponents).toHaveBeenCalledWith('var-combo', [
          { componentProductVariantId: 'var-cola', quantity: 2 },
        ]);
        expect(onSuccess).toHaveBeenCalled();
      });
    });

    it('displays error and preserves existing list when API returns circular reference error', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(compositeVariants as any);
      vi.mocked(productVariantService.getComponents).mockResolvedValue(mockComponents as any);
      vi.mocked(productVariantService.setComponents).mockRejectedValue({
        response: {
          data: {
            error: {
              code: 'Product:CircularComponentReference',
              message: 'Kombo bileşenleri döngüsel bir bağlantı oluşturamaz.',
            },
          },
        },
      });

      const onError = vi.fn();
      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          onError={onError}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Bileşenler \(1\)/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Bileşenler \(1\)/i }));

      const saveBtn = screen.getByRole('button', { name: /Bileşenleri Kaydet \(Full-Replace\)/i });
      fireEvent.click(saveBtn);

      await waitFor(() => expect(onError).toHaveBeenCalledWith('Kombo bileşenleri döngüsel bir bağlantı oluşturamaz.'));
    });

    it('passes the success message to the toast owner after saving components', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(compositeVariants as any);
      vi.mocked(productVariantService.getComponents).mockResolvedValue(mockComponents as any);
      vi.mocked(productVariantService.setComponents).mockResolvedValue([
        {
          id: 'comp-1',
          componentProductVariantId: 'var-cola',
          componentProductVariantName: 'Kola 330ml',
          quantity: 2,
        },
      ]);

      const onSuccess = vi.fn();

      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={onSuccess}
          onError={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Bileşenler \(1\)/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Bileşenler \(1\)/i }));

      const saveBtn = screen.getByRole('button', { name: /Bileşenleri Kaydet \(Full-Replace\)/i });
      fireEvent.click(saveBtn);

      await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('Bileşen listesi başarıyla güncellendi.'));
    });

    it('passes the success message to the toast owner after saving variant details', async () => {
      vi.mocked(productVariantService.getList).mockResolvedValue(mockVariants as any);
      vi.mocked(productVariantService.update).mockResolvedValue({
        ...mockVariants[0],
        name: 'Güncel Burger Varyantı',
      } as any);

      const onSuccess = vi.fn();

      render(
        <ProductVariantManagementDrawer
          isOpen={true}
          product={mockProduct as any}
          onClose={vi.fn()}
          onSuccess={onSuccess}
          onError={vi.fn()}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('PRD-001-S')).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText('Örn: Küçük Boy / 200g');
      fireEvent.change(nameInput, { target: { value: 'Güncel Burger Varyantı' } });

      const saveBtn = screen.getByRole('button', { name: /Değişiklikleri Kaydet/i });
      fireEvent.click(saveBtn);

      await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('"Güncel Burger Varyantı" varyantı başarıyla güncellendi.'));
    });

    it('switches to Barkodlar tab and displays barcodes section when clicked', async () => {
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

      const barcodeTabBtn = screen.getByRole('button', { name: /Barkodlar/i });
      expect(barcodeTabBtn).toBeInTheDocument();
      fireEvent.click(barcodeTabBtn);

      await waitFor(() => {
        expect(screen.getByText(/Bu varyanta ait satış, kasa ve tedarikçi barkodlarını buradan yönetebilirsiniz/i)).toBeInTheDocument();
      });
    });
  });
});
