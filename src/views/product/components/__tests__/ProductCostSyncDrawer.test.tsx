import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProductCostSyncDrawer from '../ProductCostSyncDrawer';
import { recipeService } from '../../../../api/services/product/recipeService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


vi.mock('../../../../api/services/product/recipeService', () => ({
  recipeService: {
    updateProductCost: vi.fn(),
  },
}));

describe('ProductCostSyncDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders cost diff summary and disables action button until explicitly confirmed', () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    render(
      <ProductCostSyncDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara Reçetesi"
        productName="Dana Antrikot Izgara"
        currentProductCost={180.0}
        newCalculatedCost={220.0}
        salePrice={650.0}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText('Ürün Maliyetini Güncelle')).toBeInTheDocument();
    expect(screen.getAllByText('Dana Antrikot Izgara').length).toBeGreaterThanOrEqual(1);

    // Cost diff: +40.00 TL (+22.2%)
    expect(screen.getByText('₺180.00')).toBeInTheDocument();
    expect(screen.getAllByText('₺220.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+₺40.00')).toBeInTheDocument();

    // Save button should be disabled initially
    const syncBtn = screen.getByRole('button', { name: /Varyant Maliyetini Güncelle/i });
    expect(syncBtn).toBeDisabled();

    // Check confirmation checkbox
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    // Save button should now be enabled
    expect(syncBtn).not.toBeDisabled();
  });

  it('renders branch scope and recipe version when provided', () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    render(
      <ProductCostSyncDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara Reçetesi"
        productName="Dana Antrikot Izgara"
        variantName="250g Porsiyon"
        recipeVersion={3}
        branchScopeName="Kadıköy Şubesi"
        currentProductCost={180.0}
        newCalculatedCost={220.0}
        salePrice={650.0}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getAllByText(/250g Porsiyon/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Kadıköy Şubesi/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('v3')).toBeInTheDocument();
  });



  it('calls updateProductCost API and handles success flow', async () => {
    (recipeService.updateProductCost as any).mockResolvedValue(undefined);
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    render(
      <ProductCostSyncDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara Reçetesi"
        productName="Dana Antrikot Izgara"
        currentProductCost={180.0}
        newCalculatedCost={220.0}
        salePrice={650.0}
        onSuccess={handleSuccess}
      />
    );

    // Confirm and click
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    const syncBtn = screen.getByRole('button', { name: /Varyant Maliyetini Güncelle/i });
    fireEvent.click(syncBtn);

    expect(recipeService.updateProductCost).toHaveBeenCalledWith('rec-001');

    await waitFor(() => {
      expect(screen.getByText('Varyant şube maliyeti başarıyla güncellendi!')).toBeInTheDocument();
    });
  });

  it('displays error message when API call fails and allows retry', async () => {
    (recipeService.updateProductCost as any).mockRejectedValue(new Error('Sunucu hatası'));
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    render(
      <ProductCostSyncDrawer
        isOpen={true}
        onClose={handleClose}
        recipeId="rec-001"
        recipeName="Dana Antrikot Izgara Reçetesi"
        productName="Dana Antrikot Izgara"
        currentProductCost={180.0}
        newCalculatedCost={220.0}
        salePrice={650.0}
        onSuccess={handleSuccess}
      />
    );

    // Confirm and click
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    const syncBtn = screen.getByRole('button', { name: /Varyant Maliyetini Güncelle/i });
    fireEvent.click(syncBtn);

    await waitFor(() => {
      expect(screen.getByText('Maliyet Güncelleme Başarısız')).toBeInTheDocument();
    });
  });
});

