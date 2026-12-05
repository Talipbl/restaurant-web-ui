import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RecipeManagementView from '../RecipeManagementView';
import { recipeService } from '../../../api/services/product/recipeService';
import { productService } from '../../../api/services/product/productService';
import { organizationUnitService } from '../../../api/services/shared/organizationUnitService';

const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: '/recipes' } }),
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
    getList: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../../api/services/product/productService', () => ({
  productService: {
    getList: vi.fn(),
  },
}));

vi.mock('../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getAll: vi.fn(),
    getContext: vi.fn(),
  },
}));

describe('RecipeManagementView Standard List View', () => {
  const mockRecipes = [
    {
      id: 'rec-1',
      outputProductVariantId: 'variant-1',
      outputProductName: 'Dana Antrikot Izgara',
      name: 'Dana Antrikot Izgara Reçetesi',
      description: 'Izgara antrikot porsiyon reçetesi',
      portionSize: 1,
      portionUnit: 'Porsiyon',
      isActive: true,
      currentVersionNumber: 2,
      organizationUnitIds: ['ou-1'],
      organizationUnitNames: ['Kadıköy-1'],
      costPerPortion: 450.0,
      currency: 'TL',
      items: [],
      subRecipes: [],
    },
    {
      id: 'rec-2',
      outputProductVariantId: 'variant-2',
      outputProductName: 'Deniz Mahsülleri Risotto',
      name: 'Deniz Mahsülleri Risotto Reçetesi',
      description: 'Risotto reçetesi',
      portionSize: 1,
      portionUnit: 'Porsiyon',
      isActive: false,
      currentVersionNumber: 1,
      organizationUnitIds: [],
      organizationUnitNames: [],
      costPerPortion: 380.0,
      currency: 'TL',
      items: [],
      subRecipes: [],
    },
  ];

  const mockProducts = {
    items: [
      {
        id: 'prod-1', name: 'Dana Antrikot Izgara', code: 'ANTRIKOT', price: 650, isActive: true,
        variants: [{ id: 'variant-1', name: 'Porsiyon', code: 'ANTRIKOT-1', isActive: true }],
      },
    ],
  };

  const mockBranches = [
    { id: 'ou-1', displayName: 'Kadıköy-1' },
    { id: 'ou-2', displayName: 'Merkez' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (recipeService.getList as any).mockResolvedValue({ totalCount: 2, items: mockRecipes });
    (productService.getList as any).mockResolvedValue(mockProducts);
    (organizationUnitService.getAll as any).mockResolvedValue(mockBranches);
    (organizationUnitService.getContext as any).mockResolvedValue({
      currentOrganizationUnitId: 'ou-1',
      accessibleOrganizationUnits: mockBranches,
    });
    (recipeService.activate as any).mockResolvedValue({ ...mockRecipes[1], isActive: true });
    (recipeService.deactivate as any).mockResolvedValue({ ...mockRecipes[0], isActive: false });
    (recipeService.delete as any).mockResolvedValue(undefined);
    (organizationUnitService.getAll as any).mockResolvedValue([
      { id: 'ou-1', displayName: 'Kadıköy-1' },
      { id: 'ou-2', displayName: 'Merkez Şube' },
    ]);
  });

  it('renders standard PageHeader, StatsGrid, FilterBar and DataTable with recipes', async () => {
    render(<RecipeManagementView />);

    // Check PageHeader & Stats Cards
    expect(screen.getByText('Reçete Yönetimi')).toBeInTheDocument();
    expect(screen.getByText('Toplam Reçete')).toBeInTheDocument();
    expect(screen.getByText('Aktif Reçeteler')).toBeInTheDocument();
    expect(screen.getByText('Şubeye Özel Reçete')).toBeInTheDocument();

    // Check Data Rows in Table
    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getAllByText('Deniz Mahsülleri Risotto').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Kadıköy-1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Tüm Şubeler/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/450\.00/).length).toBeGreaterThanOrEqual(1);
  });

  it('uses the active organization unit as the initial recipe-list filter', async () => {
    render(<RecipeManagementView />);

    await waitFor(() => {
      expect(recipeService.getList).toHaveBeenCalledWith(expect.objectContaining({
        organizationUnitId: 'ou-1',
      }));
    });
  });

  it('filters data by search input', async () => {
    render(<RecipeManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);
    });

    const searchInput = screen.getByPlaceholderText('Ürün veya reçete adı ara...');
    fireEvent.change(searchInput, { target: { value: 'Risotto' } });

    await waitFor(() => {
      expect(screen.getByText('Risotto reçetesi')).toBeInTheDocument();
    });
    expect(screen.queryByText('Izgara antrikot porsiyon reçetesi')).not.toBeInTheDocument();
  });

  it('searches products and variants on demand before applying the variant filter', async () => {
    render(<RecipeManagementView />);

    expect(productService.getList).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ürün / varyant ara...' }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Antrikot' } });

    await waitFor(() => {
      expect(productService.getList).toHaveBeenCalledWith({
        filter: 'Antrikot',
        isActive: true,
        maxResultCount: 50,
      });
    });

    fireEvent.click(await screen.findByText('Dana Antrikot Izgara — Porsiyon'));

    await waitFor(() => {
      expect(recipeService.getList).toHaveBeenLastCalledWith(expect.objectContaining({
        productVariantId: 'variant-1',
      }));
    });
  });


  it('toggles recipe active/passive status', async () => {
    render(<RecipeManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);
    });

    const deactivateBtn = screen.getByTitle('Pasife Al');
    fireEvent.click(deactivateBtn);

    await waitFor(() => {
      expect(recipeService.deactivate).toHaveBeenCalledWith('rec-1');
    });
  });

  it('opens ConfirmDialog and deletes recipe when confirmed', async () => {
    render(<RecipeManagementView />);

    await waitFor(() => {
      expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);
    });

    const deleteButtons = screen.getAllByTitle('Sil');
    expect(deleteButtons.length).toBeGreaterThan(0);
    fireEvent.click(deleteButtons[0]);

    // Check ConfirmDialog appearance
    expect(screen.getByText('Reçeteyi Sil')).toBeInTheDocument();
    expect(screen.getByText(/silmek istediğinize emin misiniz/i)).toBeInTheDocument();

    const confirmBtn = screen.getByText('Evet, Sil');
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(recipeService.delete).toHaveBeenCalledWith('rec-1');
    });
  });

  it('renders intermediate product badge for recipes with outputIngredientDefinitionId', async () => {
    const intermediateRecipe = {
      id: 'rec-3',
      outputProductVariantId: null,
      outputIngredientDefinitionId: 'ing-def-1',
      outputIngredientDefinitionName: 'Domates Sosu (Yarı Mamul)',
      name: 'Domates Sosu Reçetesi',
      portionSize: 1,
      portionUnit: 'kg',
      isActive: true,
      currentVersionNumber: 1,
      organizationUnitIds: [],
      organizationUnitNames: [],
      costPerPortion: null,
      items: [],
      subRecipes: [],
    };

    (recipeService.getList as any).mockResolvedValue({
      totalCount: 3,
      items: [...mockRecipes, intermediateRecipe],
    });

    render(<RecipeManagementView />);

    await waitFor(() => {
      expect(screen.getByText('Domates Sosu (Yarı Mamul)')).toBeInTheDocument();
    });

    expect(screen.getByText('Ara Ürün')).toBeInTheDocument();
    expect(screen.getAllByText('Şube Seçiniz').length).toBeGreaterThan(0);
  });
});
