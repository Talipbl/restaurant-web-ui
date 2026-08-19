import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RecipeFormView from '../RecipeFormView';
import { recipeService } from '../../../api/services/product/recipeService';
import { productService } from '../../../api/services/product/productService';
import { categoryService } from '../../../api/services/product/categoryService';
import { ingredientService } from '../../../api/services/inventory/ingredientService';
import { organizationUnitService } from '../../../api/services/shared/organizationUnitService';

const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: '/recipes/new' } }),
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || _key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
    hasPermission: () => true,
  }),
}));

vi.mock('../../../api/services/product/recipeService', () => ({
  recipeService: {
    get: vi.fn(),
    getList: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
    calculateCost: vi.fn(),
    getVersions: vi.fn(),
    getVersionAtDate: vi.fn(),
    compareVersions: vi.fn(),
    setOrganizationUnits: vi.fn(),
    updateProductCost: vi.fn(),
  },
}));

vi.mock('../../../api/services/product/productService', () => ({
  productService: {
    getLookup: vi.fn(),
  },
}));

vi.mock('../../../api/services/product/categoryService', () => ({
  categoryService: {
    getList: vi.fn(),
  },
}));

vi.mock('../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn(),
    getList: vi.fn(),
  },
}));

vi.mock('../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getAll: vi.fn(),
    getContext: vi.fn(),
  },
}));

describe('RecipeFormView Advanced Editor & Drawer Integrations', () => {
  const mockProducts = [
    { id: 'variant-1', productId: 'prod-1', name: 'Dana Antrikot Izgara', code: 'ANTRIKOT', price: 650, stockMode: 0 },
    { id: 'variant-2', productId: 'prod-2', name: 'Deniz Mahsülleri Risotto', code: 'RISOTTO', price: 520, stockMode: 0 },
  ];

  const mockIngredientDefs = [
    { id: 'ingdef-1', name: 'Dana Antrikot', code: 'ET-01', baseUnitCode: 'kg' },
    { id: 'ingdef-2', name: 'Zeytinyağı', code: 'YAG-01', baseUnitCode: 'lt' },
  ];

  const mockIngredients = [
    { id: 'ing-1', ingredientDefinitionId: 'ingdef-1', name: 'Dana Antrikot', unitCost: 800, baseUnitCode: 'kg' },
    { id: 'ing-2', ingredientDefinitionId: 'ingdef-2', name: 'Zeytinyağı', unitCost: 350, baseUnitCode: 'lt' },
  ];

  const mockBranches = [
    { id: 'ou-1', displayName: 'Merkez Şube' },
    { id: 'ou-2', displayName: 'Kadıköy Şube' },
  ];

  const mockExistingRecipe = {
    id: 'rec-001',
    outputProductVariantId: 'variant-1',
    outputProductName: 'Dana Antrikot Izgara',
    name: 'Dana Antrikot Izgara Reçetesi',
    description: 'Özel marinasyonlu ızgara',
    portionSize: 1,
    portionUnit: 'portion',
    isActive: true,
    currentVersionNumber: 2,
    organizationUnitIds: ['ou-1'],
    organizationUnitNames: ['Merkez Şube'],
    costPerPortion: 225.9,
    currency: 'TL',
    items: [
      {
        id: 'item-1',
        ingredientDefinitionId: 'ingdef-1',
        ingredientName: 'Dana Antrikot',
        quantity: 0.25,
        unitCode: 'kg',
        unitCost: 800,
        wastePercentage: 5,
        notes: 'Yağsız antrikot',
      },
    ],
    subRecipes: [
      {
        id: 'sub-1',
        subRecipeId: 'rec-sub-1',
        subRecipeName: 'Özel Demi-Glace Sos',
        quantity: 1,
        unitCode: 'Porsiyon',
        cost: 25.9,
      },
    ],
  };

  const mockSubRecipesList = [
    {
      id: 'rec-sub-1',
      name: 'Özel Demi-Glace Sos',
      portionSize: 1,
      portionUnit: 'portion',
      costPerPortion: 25.9,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (productService.getLookup as any).mockResolvedValue(mockProducts);
    (categoryService.getList as any).mockResolvedValue([]);
    (ingredientService.getIngredientDefinitionsLookup as any).mockResolvedValue(mockIngredientDefs);
    (ingredientService.getList as any).mockResolvedValue({ totalCount: 2, items: mockIngredients });
    (organizationUnitService.getAll as any).mockResolvedValue(mockBranches);
    (organizationUnitService.getContext as any).mockResolvedValue({
      accessibleOrganizationUnits: mockBranches,
    });

    (recipeService.getList as any).mockResolvedValue({ totalCount: 1, items: mockSubRecipesList });
    (recipeService.get as any).mockResolvedValue(mockExistingRecipe);
    (recipeService.calculateCost as any).mockResolvedValue({
      totalCost: 235.9,
      costPerPortion: 235.9,
      currency: 'TL',
      itemCosts: [],
      subRecipeCosts: [],
    });
    (recipeService.getVersions as any).mockResolvedValue([]);
    (recipeService.setOrganizationUnits as any).mockResolvedValue(mockExistingRecipe);
    (recipeService.create as any).mockResolvedValue({ ...mockExistingRecipe, id: 'rec-new' });
    (recipeService.update as any).mockResolvedValue(mockExistingRecipe);
    (recipeService.delete as any).mockResolvedValue(undefined);
  });

  it('renders create mode with action buttons to open item and sub-recipe drawers', async () => {
    render(<RecipeFormView mode="create" />);

    expect(screen.getByText('Yeni Reçete Oluştur')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Malzeme Ekle/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Alt Reçete Ekle/i })).toBeInTheDocument();
  });

  it('opens RecipeItemDrawer and adds ingredient line to table', async () => {
    render(<RecipeFormView mode="create" />);

    // Open Item Drawer
    const addBtn = screen.getByRole('button', { name: /Malzeme Ekle/i });
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(screen.getByText('Yeni Malzeme Ekle')).toBeInTheDocument();
    });

    // Wait for ingredient definitions to load into select
    await waitFor(() => {
      expect(screen.getByText(/Dana Antrikot \(ET-01\)/i)).toBeInTheDocument();
    });

    // Select Ingredient
    const ingSelect = screen.getByDisplayValue('-- Malzeme Seçiniz --');
    fireEvent.change(ingSelect, { target: { value: 'ingdef-1' } });

    // Submit Drawer
    fireEvent.click(screen.getByRole('button', { name: /Satırı Ekle/i }));

    // Item should now appear in table & cost list
    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('hydrates persisted ingredient and sub-recipe rows from the cost API', async () => {
    (recipeService.get as any).mockResolvedValue({
      ...mockExistingRecipe,
      items: mockExistingRecipe.items.map(({ unitCost: _unitCost, wastePercentage: _waste, ...item }) => item),
      subRecipes: mockExistingRecipe.subRecipes.map(({ cost: _cost, ...subRecipe }) => subRecipe),
    });
    (recipeService.calculateCost as any).mockResolvedValue({
      totalCost: 236.4263157895,
      costPerPortion: 236.4263157895,
      currency: 'TRY',
      itemCosts: [{
        ingredientDefinitionId: 'ingdef-1',
        ingredientName: 'Dana Antrikot',
        quantity: 0.25,
        unitCode: 'kg',
        unitCost: 800,
        totalCost: 210.5263157895,
        wastePercentage: 5,
      }],
      subRecipeCosts: [{
        subRecipeId: 'rec-sub-1',
        subRecipeName: 'Özel Demi-Glace Sos',
        quantity: 1,
        totalCost: 25.9,
      }],
    });

    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getAllByText('₺800.00').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('₺210.53').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('₺25.90').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('₺236.43').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('supports deleting row and restoring it with undo action', async () => {
    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot').length).toBeGreaterThanOrEqual(1);
    });

    // Find delete button
    const deleteBtn = screen.getByTitle('Malzemeyi Sil');
    fireEvent.click(deleteBtn);

    // Undo toast should appear
    await waitFor(() => {
      expect(screen.getByText(/satırı silindi/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Geri Al' })).toBeInTheDocument();
    });

    // Click Undo
    fireEvent.click(screen.getByRole('button', { name: 'Geri Al' }));

    // Row should be restored
    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('validates required fields before submitting', async () => {
    render(<RecipeFormView mode="create" />);

    const saveBtns = screen.getAllByText(/Kaydet/i);
    fireEvent.click(saveBtns[0]);

    await waitFor(() => {
      expect(screen.getByText('Reçete adı zorunludur.')).toBeInTheDocument();
    });
  });

  it('renders status button and opens confirm dialog when toggling status in edit mode', async () => {
    (recipeService.deactivate as any).mockResolvedValue({ ...mockExistingRecipe, isActive: false });

    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getByText('Pasife Al')).toBeInTheDocument();
    });

    // Click Pasife Al button
    fireEvent.click(screen.getByText('Pasife Al'));

    // Confirm dialog should appear
    expect(screen.getByText('Reçeteyi Pasife Al')).toBeInTheDocument();
    expect(screen.getByText(/Bu reçeteyi pasife almak istediğinize emin misiniz/i)).toBeInTheDocument();

    // Confirm action
    const confirmBtn = screen.getByRole('button', { name: 'Evet, Pasife Al' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(recipeService.deactivate).toHaveBeenCalledWith('rec-001');
    });
  });

  it('opens ProductCostSyncDrawer when clicking Ürün Maliyetini Güncelle button', async () => {
    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Ürün Maliyetini Güncelle/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Ürün Maliyetini Güncelle/i }));

    await waitFor(() => {
      expect(screen.getByText('Maliyet Değişim Özeti')).toBeInTheDocument();
      expect(screen.getByText(/Hedef Şube Maliyet Senkronizasyonu/i)).toBeInTheDocument();
    });
  });


  it('switches to Sürüm Geçmişi tab and shows version list', async () => {
    (recipeService.getVersions as any).mockResolvedValue([
      {
        id: 'ver-1',
        versionNumber: 1,
        validFrom: '2024-01-01T00:00:00Z',
        validTo: '2024-06-01T00:00:00Z',
        itemCount: 2,
        subRecipeCount: 0,
        portionSize: 1,
        portionUnit: 'portion',
      },
      {
        id: 'ver-2',
        versionNumber: 2,
        validFrom: '2024-06-01T00:00:00Z',
        validTo: null,
        itemCount: 3,
        subRecipeCount: 1,
        portionSize: 1,
        portionUnit: 'portion',
      },
    ]);

    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    // Click Sürüm Geçmişi tab button
    const versionTabBtns = screen.getAllByRole('button', { name: /Sürüm Geçmişi/i });
    fireEvent.click(versionTabBtns[0]);

    await waitFor(() => {
      expect(screen.getByText('İki Sürüm Arasındaki Farkları Karşılaştır')).toBeInTheDocument();
      expect(screen.getByText('Kayıtlı Sürüm Geçmişi (2)')).toBeInTheDocument();
      expect(screen.getByText('Canlı Sürüm')).toBeInTheDocument();
      expect(screen.getByText('Kapanmış')).toBeInTheDocument();
    });

    // Check that compare button is enabled since 2 versions exist
    const compareBtn = screen.getByRole('button', { name: /Seçili Sürümleri Karşılaştır/i });
    expect(compareBtn).toBeEnabled();
  });

  it('handles single-variant product with auto-selection and multi-variant product selection', async () => {
    const multiVariantProducts = [
      { id: 'var-1a', productId: 'prod-multi', name: 'Pizza - Küçük', code: 'PIZ-S', price: 200, stockMode: 0 },
      { id: 'var-1b', productId: 'prod-multi', name: 'Pizza - Büyük', code: 'PIZ-L', price: 350, stockMode: 0 },
      { id: 'var-single', productId: 'prod-single', name: 'Ayran', code: 'AYR', price: 40, stockMode: 0 },
    ];
    (productService.getLookup as any).mockResolvedValue(multiVariantProducts);

    render(<RecipeFormView mode="create" />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('-- Ürün Seçiniz --')).toBeInTheDocument();
    });

    // Select single-variant product
    const productSelect = screen.getByDisplayValue('-- Ürün Seçiniz --');
    fireEvent.change(productSelect, { target: { value: 'prod-single' } });

    // Should show single variant summary banner
    await waitFor(() => {
      expect(screen.getByText(/Tek Varyant: Ayran/i)).toBeInTheDocument();
    });

    // Switch to multi-variant product
    fireEvent.change(productSelect, { target: { value: 'prod-multi' } });

    // Should render variant dropdown
    await waitFor(() => {
      expect(screen.getByDisplayValue('-- Varyant Seçiniz --')).toBeInTheDocument();
    });

    const variantSelect = screen.getByDisplayValue('-- Varyant Seçiniz --');
    fireEvent.change(variantSelect, { target: { value: 'var-1b' } });

    await waitFor(() => {
      expect((variantSelect as HTMLSelectElement).value).toBe('var-1b');
    });
  });

  it('prompts confirmation dialog when output is changed in edit mode', async () => {
    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);
    });

    // Try switching output type to intermediate
    const intermediateBtn = screen.getByText('Ara Ürün / Yarı Mamul');
    fireEvent.click(intermediateBtn);

    // Confirmation dialog should appear
    await waitFor(() => {
      expect(screen.getByText('Reçete Çıktısını Değiştir')).toBeInTheDocument();
      expect(screen.getByText(/Reçetenin çıktısını değiştirmek, bağlı olduğu ürün/i)).toBeInTheDocument();
    });

    // Confirm change
    fireEvent.click(screen.getByRole('button', { name: 'Evet, Değiştir' }));

    await waitFor(() => {
      expect(screen.getByText('-- Ara Ürün / Hammadde Seçiniz --')).toBeInTheDocument();
    });
  });

  it('maps server validation errors to respective form fields without resetting form state', async () => {
    (recipeService.create as any).mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: {
            message: 'Doğrulama hatası oluştu.',
            validationErrors: [
              { message: 'Reçete adı çok kısa.', members: ['Name'] },
              { message: 'Geçersiz ürün varyantı.', members: ['OutputProductVariantId'] },
            ],
          },
        },
      },
    });

    render(<RecipeFormView mode="create" />);

    // Fill valid client data
    const nameInput = screen.getByPlaceholderText('Örn: Dana Antrikot Izgara Reçetesi');
    fireEvent.change(nameInput, { target: { value: 'Test' } });

    await waitFor(() => {
      expect(screen.getByDisplayValue('-- Ürün Seçiniz --')).toBeInTheDocument();
    });
    const prodSelect = screen.getByDisplayValue('-- Ürün Seçiniz --');
    fireEvent.change(prodSelect, { target: { value: 'prod-1' } });

    // Open drawer and add item so client validation passes
    const addBtn = screen.getByRole('button', { name: /Malzeme Ekle/i });
    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(screen.getByDisplayValue('-- Malzeme Seçiniz --')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByDisplayValue('-- Malzeme Seçiniz --'), { target: { value: 'ingdef-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Satırı Ekle/i }));

    // Click Save
    const saveBtn = screen.getByRole('button', { name: /Reçeteyi Kaydet/i });
    fireEvent.click(saveBtn);

    // Form should preserve user input and display mapped server errors
    await waitFor(() => {
      expect(screen.getByText('Reçete adı çok kısa.')).toBeInTheDocument();
      expect(screen.getByText('Geçersiz ürün varyantı.')).toBeInTheDocument();
      expect((nameInput as HTMLInputElement).value).toBe('Test');
    });

    // Saving does not automatically invoke updateProductCost
    expect(recipeService.updateProductCost).not.toHaveBeenCalled();
  });

  it('correctly duplicates recipe: switches to create mode, resets recipeId and invokes create on save', async () => {
    (recipeService.create as any).mockResolvedValue({ id: 'rec-new-copy' });

    render(<RecipeFormView mode="edit" recipeId="rec-001" />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Dana Antrikot Izgara Reçetesi')).toBeInTheDocument();
    });

    // Verify initial button is "Reçeteyi Güncelle"
    expect(screen.getByRole('button', { name: /Reçeteyi Güncelle/i })).toBeInTheDocument();

    // Click "Benzerini Oluştur"
    const duplicateBtn = screen.getByRole('button', { name: /Benzerini Oluştur/i });
    fireEvent.click(duplicateBtn);

    // Verify name has (Kopya)
    await waitFor(() => {
      expect(screen.getByDisplayValue('Dana Antrikot Izgara Reçetesi (Kopya)')).toBeInTheDocument();
    });

    // Verify button switched to "Reçeteyi Kaydet" (create mode)
    const saveBtn = screen.getByRole('button', { name: /Reçeteyi Kaydet/i });
    expect(saveBtn).toBeInTheDocument();

    // Submit the cloned recipe
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(recipeService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Dana Antrikot Izgara Reçetesi (Kopya)',
          items: expect.arrayContaining([
            expect.objectContaining({ ingredientDefinitionId: 'ingdef-1', quantity: 0.25 }),
          ]),
        })
      );
      // update must NOT be called
      expect(recipeService.update).not.toHaveBeenCalled();
    });
  });
});
