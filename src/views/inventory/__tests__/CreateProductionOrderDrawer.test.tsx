import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CreateProductionOrderDrawer from '../components/CreateProductionOrderDrawer';
import { productionOrderService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

const mockProducibleRecipes = [
  {
    id: 'rec-1',
    name: 'Pizza Hamuru Reçetesi',
    code: 'REC-HAMUR',
    portionSize: 10,
    outputIngredientDefinitionId: 'ing-out-1',
    outputIngredientName: 'Hazır Pizza Hamuru',
    outputUnitCode: 'Adet',
  },
];

const mockSufficientPreview = {
  recipeId: 'rec-1',
  recipeName: 'Pizza Hamuru Reçetesi',
  targetQuantity: 10,
  outputIngredientDefinitionId: 'ing-out-1',
  outputIngredientName: 'Hazır Pizza Hamuru',
  outputUnitCode: 'Adet',
  isAllSufficient: true,
  totalEstimatedCost: 150,
  unitEstimatedCost: 15,
  requirements: [
    {
      ingredientDefinitionId: 'ing-un',
      ingredientName: 'Un (Baklavalık)',
      unitCode: 'kg',
      netQuantity: 5,
      wastePercentage: 0,
      grossQuantity: 5,
      currentStock: 50,
      isSufficient: true,
      unitCost: 20,
      totalCost: 100,
    },
    {
      ingredientDefinitionId: 'ing-maya',
      ingredientName: 'Kuru Maya',
      unitCode: 'paket',
      netQuantity: 2,
      wastePercentage: 0,
      grossQuantity: 2,
      currentStock: 10,
      isSufficient: true,
      unitCost: 25,
      totalCost: 50,
    },
  ],
};

const mockInsufficientPreview = {
  ...mockSufficientPreview,
  isAllSufficient: false,
  requirements: [
    {
      ...mockSufficientPreview.requirements[0],
      currentStock: 2, // only 2 kg available, 5 kg needed
      isSufficient: false,
      missingQuantity: 3,
    },
  ],
};

describe('CreateProductionOrderDrawer Component', () => {
  const handleSuccess = vi.fn();
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(productionOrderService, 'getProducibleRecipes').mockResolvedValue(
      mockProducibleRecipes as any
    );
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <CreateProductionOrderDrawer
          isOpen={true}
          onClose={handleClose}
          onSuccess={handleSuccess}
        />
      </AbpProvider>
    );

  it('renders producible recipes and triggers preview when recipe and target quantity are set', async () => {
    vi.spyOn(productionOrderService, 'preview').mockResolvedValue(
      mockSufficientPreview as any
    );

    renderComponent();

    expect(await screen.findByText(/Yeni Üretim Emri/i)).toBeInTheDocument();

    const recipeSelect = await screen.findByLabelText(/Üretilebilir Reçete Seçiniz/i);
    fireEvent.change(recipeSelect, { target: { value: 'rec-1' } });

    await waitFor(() => {
      expect(productionOrderService.preview).toHaveBeenCalledWith({
        recipeId: 'rec-1',
        targetQuantity: 1,
      });
    });

    expect(await screen.findByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getAllByText('Yeterli').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/150/i).length).toBeGreaterThanOrEqual(1);
  });

  it('disables save button and displays warning when ingredient stock is insufficient', async () => {
    vi.spyOn(productionOrderService, 'preview').mockResolvedValue(
      mockInsufficientPreview as any
    );

    renderComponent();

    const recipeSelect = await screen.findByLabelText(/Üretilebilir Reçete Seçiniz/i);
    fireEvent.change(recipeSelect, { target: { value: 'rec-1' } });

    expect(await screen.findByText(/Yetersiz Bileşen Stoğu!/i)).toBeInTheDocument();
    expect(screen.getByText(/Eksik: 3\.00 kg/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Üretimi Kaydet ve Stoğa İşle/i });
    expect(submitBtn).toBeDisabled();
  });

  it('calculates yield variance and creates production order successfully', async () => {
    vi.spyOn(productionOrderService, 'preview').mockResolvedValue(
      mockSufficientPreview as any
    );

    vi.spyOn(productionOrderService, 'create').mockResolvedValue({
      id: 'po-1',
      orderNumber: 'PRD-2026-001',
      recipeId: 'rec-1',
      recipeName: 'Pizza Hamuru Reçetesi',
      outputIngredientDefinitionId: 'ing-out-1',
      outputIngredientName: 'Hazır Pizza Hamuru',
      outputUnitCode: 'Adet',
      targetQuantity: 10,
      actualQuantity: 12,
      yieldVariance: -2,
      totalCost: 150,
      unitCost: 12.5,
      productionDate: '2026-08-15',
      creationTime: '2026-08-15',
    } as any);

    renderComponent();

    const recipeSelect = await screen.findByLabelText(/Üretilebilir Reçete Seçiniz/i);
    fireEvent.change(recipeSelect, { target: { value: 'rec-1' } });

    await screen.findByText('Un (Baklavalık)');

    // Set Target Quantity to 10
    const targetInput = screen.getByLabelText(/Hedef Miktar/i);
    fireEvent.change(targetInput, { target: { value: '10' } });

    // Modify actual quantity to 12 (Target: 10 -> Variance = -2 Extra output)
    const actualInput = screen.getByLabelText(/Fiili Üretilen Çıktı Miktarı/i);
    fireEvent.change(actualInput, { target: { value: '12' } });

    expect(screen.getByText(/-2\.00 \(Ekstra\)/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Üretimi Kaydet ve Stoğa İşle/i });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    // Confirm dialog
    expect(await screen.findByText(/Üretimi Stoğa İşle/i)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: 'Evet, Üretimi Stoğa İşle' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(productionOrderService.create).toHaveBeenCalledWith({
        recipeId: 'rec-1',
        targetQuantity: 10,
        actualQuantity: 12,
        notes: undefined,
      });
      expect(handleSuccess).toHaveBeenCalled();
    });
  });
});
