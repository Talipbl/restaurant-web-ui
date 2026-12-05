import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProductionOrderDetailDrawer from '../components/ProductionOrderDetailDrawer';
import { productionOrderService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockProductionOrder = {
  id: 'po-1',
  orderNumber: 'PRD-2026-001',
  recipeId: 'rec-1',
  recipeName: 'Pizza Hamuru Reçetesi',
  outputIngredientDefinitionId: 'ing-out-1',
  outputIngredientName: 'Hazır Pizza Hamuru',
  outputUnitCode: 'Adet',
  targetQuantity: 10,
  actualQuantity: 10,
  yieldVariance: 0,
  totalCost: 150,
  unitCost: 15,
  productionDate: '2026-08-15T00:00:00Z',
  creationTime: '2026-08-15T00:00:00Z',
  notes: 'Standart parti üretimi.',
  consumedIngredients: [
    {
      ingredientDefinitionId: 'ing-un',
      ingredientName: 'Un (Baklavalık)',
      unitCode: 'kg',
      quantity: 5,
      unitCost: 20,
      totalCost: 100,
    },
    {
      ingredientDefinitionId: 'ing-maya',
      ingredientName: 'Kuru Maya',
      unitCode: 'paket',
      quantity: 2,
      unitCost: 25,
      totalCost: 50,
    },
  ],
};

describe('ProductionOrderDetailDrawer Component', () => {
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(productionOrderService, 'get').mockResolvedValue(
      mockProductionOrder as any
    );
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <ProductionOrderDetailDrawer
          isOpen={true}
          onClose={handleClose}
          productionOrderId="po-1"
        />
      </AbpProvider>
    );

  it('renders official immutable production order details and consumed ingredients table', async () => {
    renderComponent();

    expect((await screen.findAllByText('PRD-2026-001')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Pizza Hamuru Reçetesi/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Hazır Pizza Hamuru')).toBeInTheDocument();
    expect(screen.getByText('Stoğa İşlendi')).toBeInTheDocument();
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getByText('5 kg')).toBeInTheDocument();
    expect(screen.getByText('Kuru Maya')).toBeInTheDocument();
    expect(screen.getByText('%100 Hedefe Uygun')).toBeInTheDocument();
  });
});
