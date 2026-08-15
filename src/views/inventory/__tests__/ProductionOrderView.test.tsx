import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ProductionOrderView from '../ProductionOrderView';
import { productionOrderService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

let mockRestaurantContextValue = {
  currentOuId: 'ou-1',
  currentOu: { id: 'ou-1', displayName: 'Merkez Mutfak' },
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockOrders = [
  {
    id: 'po-1',
    orderNumber: 'PRD-2026-001',
    recipeId: 'rec-1',
    recipeName: 'Pizza Hamuru Reçetesi',
    outputIngredientDefinitionId: 'ing-out-1',
    outputIngredientName: 'Hazır Pizza Hamuru',
    outputUnitCode: 'Adet',
    targetQuantity: 50,
    actualQuantity: 50,
    yieldVariance: 0,
    totalCost: 500,
    unitCost: 10,
    productionDate: '2026-08-15T00:00:00Z',
    creationTime: '2026-08-15T00:00:00Z',
  },
];

const mockRecipes = [
  {
    id: 'rec-1',
    name: 'Pizza Hamuru Reçetesi',
    outputIngredientName: 'Hazır Pizza Hamuru',
    outputUnitCode: 'Adet',
  },
];

describe('ProductionOrderView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockRestaurantContextValue = {
      currentOuId: 'ou-1',
      currentOu: { id: 'ou-1', displayName: 'Merkez Mutfak' },
      isBranchSelected: true,
      selectBranch: vi.fn(),
      clearBranch: vi.fn(),
      refreshBranchContext: vi.fn(),
    };

    vi.spyOn(productionOrderService, 'getList').mockResolvedValue({
      totalCount: 1,
      items: mockOrders as any,
    });

    vi.spyOn(productionOrderService, 'getProducibleRecipes').mockResolvedValue(
      mockRecipes as any
    );
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <ProductionOrderView />
      </AbpProvider>
    );

  it('renders production orders list and stats', async () => {
    renderComponent();

    expect(await screen.findByText('Üretim Emirleri')).toBeInTheDocument();
    expect(screen.getByText('PRD-2026-001')).toBeInTheDocument();
    expect(screen.getAllByText('Pizza Hamuru Reçetesi').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Hazır Pizza Hamuru')).toBeInTheDocument();
    expect(screen.getAllByText('50 Adet').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/500/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders legacy orders that have no recorded costs', async () => {
    vi.spyOn(productionOrderService, 'getList').mockResolvedValue({
      totalCount: 1,
      items: [
        {
          ...mockOrders[0],
          totalCost: undefined,
          unitCost: undefined,
        },
      ] as any,
    });

    renderComponent();

    expect(await screen.findByText('PRD-2026-001')).toBeInTheDocument();
    expect(screen.getAllByText(/₺0[,.]00/).length).toBeGreaterThanOrEqual(2);
  });

  it('opens CreateProductionOrderDrawer when clicking Yeni Üretim Emri button', async () => {
    renderComponent();

    const newBtn = await screen.findByRole('button', { name: /Yeni Üretim Emri/i });
    fireEvent.click(newBtn);

    expect(await screen.findByRole('heading', { name: /Yeni Üretim Emri/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Üretilebilir Reçete Seçiniz/i)).toBeInTheDocument();
  });
});
