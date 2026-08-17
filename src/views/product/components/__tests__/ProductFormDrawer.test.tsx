import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProductFormDrawer from '../ProductFormDrawer';
import {
  productService,
  categoryService,
  ingredientService,
  organizationUnitService,
  productAvailabilityService,
} from '../../../../api/services';
import { ProductStockMode } from '../../../../api/services/product/productService';

vi.mock('../../../../api/services/product/productService', () => ({
  ProductStockMode: {
    Recipe: 0,
    DirectStockLink: 1,
    None: 2,
    Composite: 3,
  },
  productService: {
    get: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/categoryService', () => ({
  categoryService: {
    getList: vi.fn(),
    getLookup: vi.fn(),
  },
}));

vi.mock('../../../../api/services/inventory/ingredientService', () => ({
  ingredientService: {
    getIngredientDefinitionsLookup: vi.fn(),
    getList: vi.fn(),
  },
}));

vi.mock('../../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn(),
  },
}));

vi.mock('../../../../api/services/product/productAvailabilityService', () => ({
  extractOrganizationUnitIds: (availData: any) => {
    if (!availData) return [];
    const rawList = Array.isArray(availData) ? availData : availData.organizationUnitIds || [];
    return rawList
      .filter((item: any) => (typeof item === 'string' ? true : item.isAvailable !== false))
      .map((item: any) => (typeof item === 'string' ? item : item.organizationUnitId || item.id))
      .filter(Boolean);
  },
  productAvailabilityService: {
    getByProduct: vi.fn(),
    setAvailability: vi.fn(),
    updateOrganizationUnits: vi.fn(),
  },
}));

describe('ProductFormDrawer Component', () => {
  const handleClose = vi.fn();
  const handleSuccess = vi.fn();
  const handleErrorToast = vi.fn();

  const mockCategories = [
    { id: 'cat-root', name: 'Yiyecekler', code: 'FOOD', isActive: true, displayOrder: 1 },
    { id: 'cat-burgers', name: 'Burgerler', code: 'BGR', parentCategoryId: 'cat-root', isActive: true, displayOrder: 1 },
    { id: 'cat-inactive', name: 'Eski Menü', code: 'OLD', isActive: false },
  ];

  const mockIngredientDefs = [
    {
      id: 'ing-1',
      name: 'Kutu Kola 330ml',
      code: 'COLA-330',
      baseUnitCode: 'kutu',
      purchaseUnitCodes: ['koli', 'paket'],
      recipeUnitCodes: ['kutu', 'porsiyon'],
    },
    {
      id: 'ing-2',
      name: 'Burger Köftesi 150g',
      code: 'PATTY-150',
      baseUnitCode: 'adet',
      recipeUnitCodes: ['adet', 'porsiyon', 'gram'],
    },
  ];

  const mockOrgUnits = [
    { id: 'ou-1', displayName: 'Merkez Şube', code: 'HQ' },
    { id: 'ou-2', displayName: 'Kadıköy Şube', code: 'KDK' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (categoryService.getList as any).mockResolvedValue(mockCategories);
    (ingredientService.getIngredientDefinitionsLookup as any).mockResolvedValue(mockIngredientDefs);
    (organizationUnitService.getContext as any).mockResolvedValue({
      accessibleOrganizationUnits: mockOrgUnits,
      currentOrganizationUnitId: 'ou-1',
    });
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <ProductFormDrawer
        isOpen={false}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders create mode title, tabs and hierarchical active categories', async () => {
    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Yeni Ürün Ekle')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    expect(screen.getByText('Satış & Menü')).toBeInTheDocument();
    expect(screen.getByText('Stok Davranışı')).toBeInTheDocument();
    expect(screen.getByText('Şubeler')).toBeInTheDocument();

    // Verify hierarchical categories
    expect(screen.getByText('Yiyecekler (FOOD)')).toBeInTheDocument();
    expect(screen.getByText('— ↳ Burgerler (BGR)')).toBeInTheDocument();
    // Inactive category should NOT be in options
    expect(screen.queryByText(/Eski Menü/i)).not.toBeInTheDocument();
  });

  it('strictly narrows DirectStockLink units to base and recipe units of selected ingredient', async () => {
    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    // Switch to Stock tab
    const stockTabBtn = screen.getByText('Stok Davranışı');
    fireEvent.click(stockTabBtn);

    // Choose DirectStockLink
    const directStockOption = screen.getByText('Doğrudan Stoktan Tüket (DirectStockLink)');
    fireEvent.click(directStockOption);

    // Verify Direct Stock inputs appear
    expect(screen.getByLabelText(/Düşülecek Stok Kartı/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tüketim Miktarı/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tüketim Birimi/i)).toBeInTheDocument();

    // Select Kutu Kola
    const ingSelect = screen.getByLabelText(/Düşülecek Stok Kartı/i);
    fireEvent.change(ingSelect, { target: { value: 'ing-1' } });

    await waitFor(() => {
      // Should contain 'kutu' and 'porsiyon' (recipeUnitCodes), but NOT 'koli'
      expect(screen.getByText('kutu (Uyumlu Reçete Birimi)')).toBeInTheDocument();
      expect(screen.getByText('porsiyon (Uyumlu Reçete Birimi)')).toBeInTheDocument();
      expect(screen.queryByText(/koli/i)).not.toBeInTheDocument();
    });
  });

  it('clears direct stock fields when switching from DirectStockLink back to Recipe or None', async () => {
    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    const stockTabBtn = screen.getByText('Stok Davranışı');
    fireEvent.click(stockTabBtn);

    // Choose DirectStockLink and select ingredient
    fireEvent.click(screen.getByText('Doğrudan Stoktan Tüket (DirectStockLink)'));
    const ingSelect = screen.getByLabelText(/Düşülecek Stok Kartı/i);
    fireEvent.change(ingSelect, { target: { value: 'ing-1' } });

    // Now switch back to Recipe mode
    fireEvent.click(screen.getByText('Reçeteden Tüket (Recipe)'));

    // Fill required basic & pricing fields and submit
    fireEvent.click(screen.getByText('Temel Bilgiler'));
    fireEvent.change(screen.getByLabelText(/Ürün Adı/i), { target: { value: 'Burger' } });
    fireEvent.change(screen.getByLabelText(/Ürün Kodu/i), { target: { value: 'PRD_BGR_01' } });
    fireEvent.change(screen.getByLabelText(/Kategori/i), { target: { value: 'cat-burgers' } });

    fireEvent.click(screen.getByText('Satış & Menü'));
    fireEvent.change(screen.getByLabelText(/Satış Fiyatı/i), { target: { value: '150' } });

    (productService.createProduct as any).mockResolvedValueOnce({ id: 'new-prod-123', name: 'Burger' });

    const submitBtn = screen.getByRole('button', { name: 'Ürünü Kaydet' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(productService.createProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Burger',
          code: 'PRD_BGR_01',
          stockMode: ProductStockMode.Recipe,
          stockIngredientDefinitionId: null,
          stockQuantity: null,
          stockUnitCode: null,
        })
      );
      expect(productAvailabilityService.updateOrganizationUnits).toHaveBeenCalledWith(
        'new-prod-123',
        expect.any(Array)
      );
    });
  });

  it('submits Composite stock mode and keeps direct-stock fields empty', async () => {
    (productService.createProduct as any).mockResolvedValueOnce({ id: 'composite-1', name: 'Kombo Menü' });
    render(<ProductFormDrawer isOpen onClose={handleClose} mode="create" onSuccess={handleSuccess} />);
    await waitFor(() => expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Stok Davranışı'));
    fireEvent.click(screen.getByText('Bileşik Ürün (Composite)'));
    expect(screen.getByText(/oluşturulan varsayılan varyantın bileşenleri/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Temel Bilgiler'));
    fireEvent.change(screen.getByLabelText(/Ürün Adı/i), { target: { value: 'Kombo Menü' } });
    fireEvent.change(screen.getByLabelText(/Ürün Kodu/i), { target: { value: 'COMBO_MENU' } });
    fireEvent.change(screen.getByLabelText(/Kategori/i), { target: { value: 'cat-burgers' } });
    fireEvent.click(screen.getByText('Satış & Menü'));
    fireEvent.change(screen.getByLabelText(/Satış Fiyatı/i), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ürünü Kaydet' }));

    await waitFor(() => expect(productService.createProduct).toHaveBeenCalledWith(expect.objectContaining({
      stockMode: ProductStockMode.Composite,
      stockIngredientDefinitionId: null,
      stockQuantity: null,
      stockUnitCode: null,
    })));
  });

  it('handles the backend DuplicateCode error without closing the form', async () => {
    const duplicateErr = new Error('Duplicate product code') as any;
    duplicateErr.code = 'Product:DuplicateCode';
    (productService.createProduct as any).mockRejectedValueOnce(duplicateErr);

    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Ürün Adı/i), { target: { value: 'Cheeseburger' } });
    fireEvent.change(screen.getByLabelText(/Ürün Kodu/i), { target: { value: 'PRD_DUP_01' } });
    fireEvent.change(screen.getByLabelText(/Kategori/i), { target: { value: 'cat-burgers' } });

    fireEvent.click(screen.getByText('Satış & Menü'));
    fireEvent.change(screen.getByLabelText(/Satış Fiyatı/i), { target: { value: '120' } });

    const submitBtn = screen.getByRole('button', { name: 'Ürünü Kaydet' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText('Bu ürün kodu zaten kullanılıyor. Lütfen benzersiz bir kod giriniz.')
      ).toBeInTheDocument();
    });

    // Form must NOT close
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('selects all branches when Tümünü Seç action is clicked', async () => {
    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    const branchesTabBtn = screen.getByText('Şubeler');
    fireEvent.click(branchesTabBtn);

    const selectAllBtn = screen.getByRole('button', { name: 'Tümünü Seç' });
    fireEvent.click(selectAllBtn);

    // Both branches should be in active card summary
    expect(screen.getByText('2 Şube Açık')).toBeInTheDocument();
  });

  it('loads and pre-selects assigned organization units when opening in edit mode', async () => {
    const existingProduct = {
      id: 'prod-edit-1',
      name: 'Mevcut Burger',
      code: 'PRD_EXISTING',
      categoryId: 'cat-burgers',
      price: 200,
      currency: 'TRY',
      unit: 'adet',
      isActive: true,
      stockMode: ProductStockMode.Recipe,
    };

    (productService.get as any).mockResolvedValueOnce(existingProduct);
    (productAvailabilityService.getByProduct as any).mockResolvedValueOnce([
      { organizationUnitId: 'ou-2', isAvailable: true },
    ]);

    render(
      <ProductFormDrawer
        isOpen={true}
        onClose={handleClose}
        mode="edit"
        productId="prod-edit-1"
        product={existingProduct as any}
        onSuccess={handleSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Ürünü Düzenle')).toBeInTheDocument();
      expect(screen.getByText('Temel Bilgiler')).toBeInTheDocument();
    });

    // Verify assigned branch count badge shows 1
    expect(screen.getByText('1 Şube Açık')).toBeInTheDocument();

    const branchesTabBtn = screen.getByText('Şubeler');
    fireEvent.click(branchesTabBtn);

    // Kadıköy Şube (ou-2) should be checked, Merkez Şube (ou-1) unchecked
    expect(screen.getByText('Kadıköy Şube')).toBeInTheDocument();
  });
});
