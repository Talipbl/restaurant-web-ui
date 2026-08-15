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
  {
    id: 'po-2',
    productionOrderNumber: 'PO-2026-888',
    recipeId: 'rec-2',
    recipeName: 'Domates Sosu Reçetesi',
    outputIngredientDefinitionId: 'ing-out-2',
    outputIngredientName: 'Özel Pizza Sosu',
    outputUnitCode: 'kg',
    targetQuantity: 20,
    actualQuantity: 22,
    yieldVariance: -2,
    totalCost: 440,
    unitCost: 20,
    productionDate: '2026-08-14T00:00:00Z',
    creationTime: '2026-08-14T00:00:00Z',
  },
];

const mockRecipes = [
  {
    id: 'rec-1',
    name: 'Pizza Hamuru Reçetesi',
    outputIngredientName: 'Hazır Pizza Hamuru',
    outputUnitCode: 'Adet',
  },
  {
    id: 'rec-2',
    name: 'Domates Sosu Reçetesi',
    outputIngredientName: 'Özel Pizza Sosu',
    outputUnitCode: 'kg',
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
      totalCount: 2,
      items: mockOrders as any,
    });

    vi.spyOn(productionOrderService, 'getProducibleRecipes').mockResolvedValue(
      mockRecipes as any
    );
  });

  it('renders production orders table with both orderNumber and productionOrderNumber DTO fields', async () => {
    render(
      <AbpProvider>
        <ProductionOrderView />
      </AbpProvider>
    );

    expect(await screen.findByText('PRD-2026-001')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-888')).toBeInTheDocument();
    expect(screen.getAllByText('Pizza Hamuru Reçetesi').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Domates Sosu Reçetesi').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('%100 Tam')).toBeInTheDocument();
    expect(screen.getByText('+2 (Verimli)')).toBeInTheDocument();
  });

  it('filters orders by client-side search query', async () => {
    render(
      <AbpProvider>
        <ProductionOrderView />
      </AbpProvider>
    );

    expect(await screen.findByText('PRD-2026-001')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Üretim no, reçete veya çıktı ara...');
    fireEvent.change(searchInput, { target: { value: 'PO-2026-888' } });

    expect(screen.getByText('PO-2026-888')).toBeInTheDocument();
    expect(screen.queryByText('PRD-2026-001')).not.toBeInTheDocument();
  });

  it('opens Create Production Order Drawer on button click', async () => {
    render(
      <AbpProvider>
        <ProductionOrderView />
      </AbpProvider>
    );

    expect(await screen.findByText('PRD-2026-001')).toBeInTheDocument();

    const newBtn = screen.getByRole('button', { name: /Yeni Üretim Emri/i });
    fireEvent.click(newBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Yeni Üretim Emri').length).toBeGreaterThanOrEqual(2);
  });
});
