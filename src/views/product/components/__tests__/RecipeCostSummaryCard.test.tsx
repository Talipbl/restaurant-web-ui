import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RecipeCostSummaryCard from '../RecipeCostSummaryCard';
import type { RecipeCostDto } from '../../../../api/services/product/recipeService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('RecipeCostSummaryCard Component', () => {
  const mockCostData: RecipeCostDto = {
    recipeId: 'rec-001',
    recipeName: 'Dana Antrikot Izgara',
    outputProductVariantId: 'variant-001',
    outputProductName: 'Dana Antrikot Izgara',
    totalCost: 220.0,
    costPerPortion: 220.0,
    currency: 'TL',
    itemCosts: [
      {
        ingredientDefinitionId: 'ingdef-1',
        ingredientName: 'Dana Antrikot',
        quantity: 0.25,
        unitCode: 'kg',
        quantityInBaseUnit: 0.25,
        baseUnitCode: 'kg',
        unitCost: 800,
        totalCost: 200,
        wastePercentage: 0,
      },
    ],
    subRecipeCosts: [
      {
        subRecipeId: 'sub-001',
        subRecipeName: 'Özel Demi-Glace Sos',
        quantity: 1,
        costPerPortion: 20,
        totalCost: 20,
        currency: 'TL',
      },
    ],
  };

  it('renders cost, sale price, and healthy gross margin calculation', () => {
    render(
      <RecipeCostSummaryCard
        costData={mockCostData}
        salePrice={650}
        portionSize={1}
        portionUnit="portion"
      />
    );

    // Cost per portion & Total cost
    expect(screen.getAllByText('₺220.00').length).toBeGreaterThanOrEqual(1);

    // Sale Price (FED-17)
    expect(screen.getByText('₺650.00')).toBeInTheDocument();

    // Gross Margin: ((650 - 220) / 650) * 100 = 66.15% (Çok İyi)
    expect(screen.getByText(/%66.2/)).toBeInTheDocument();
  });

  it('prefers live draft rows and recalculates the portion cost immediately', () => {
    render(
      <RecipeCostSummaryCard
        costData={mockCostData}
        localItemsFallback={[
          { id: 'draft-1', name: 'Un', quantity: 2, unitCode: 'kg', unitCost: 30, totalCost: 60, type: 'ingredient' },
        ]}
        portionSize={2}
      />
    );

    expect(screen.getAllByText((content) => content.includes('₺30.00')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText((content) => content.includes('₺60.00')).length).toBeGreaterThanOrEqual(1);
  });

  it('triggers onRefresh when independent Yenile button is clicked', () => {
    const handleRefresh = vi.fn();

    render(
      <RecipeCostSummaryCard
        costData={mockCostData}
        salePrice={650}
        onRefresh={handleRefresh}
      />
    );

    const refreshBtn = screen.getByTitle(/Yalnızca maliyeti backend'den yeniden hesapla/i);
    fireEvent.click(refreshBtn);

    expect(handleRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows missing cost warning when an item has zero cost', () => {
    const costDataWithMissing: RecipeCostDto = {
      ...mockCostData,
      itemCosts: [
        {
          ingredientDefinitionId: 'ingdef-2',
          ingredientName: 'Taze Biberiye',
          quantity: 10,
          unitCode: 'g',
          quantityInBaseUnit: 0.01,
          baseUnitCode: 'kg',
          unitCost: 0,
          totalCost: 0,
          wastePercentage: 0,
        },
      ],
    };

    render(
      <RecipeCostSummaryCard
        costData={costDataWithMissing}
        salePrice={500}
      />
    );

    expect(screen.getByText(/Eksik Maliyet Uyarısı/i)).toBeInTheDocument();
    expect(screen.getByText(/malzeme kaleminin birim fiyatı \(₺0.00\) eksik/i)).toBeInTheDocument();
  });

  it('renders API error message and retry button when calculation fails', () => {
    const handleRefresh = vi.fn();

    render(
      <RecipeCostSummaryCard
        costData={null}
        error="Maliyet sunucusu yanıt vermedi"
        onRefresh={handleRefresh}
      />
    );

    expect(screen.getByText('Maliyet API Hatası')).toBeInTheDocument();
    expect(screen.getByText('Maliyet sunucusu yanıt vermedi')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /Tekrar Dene/i });
    fireEvent.click(retryBtn);

    expect(handleRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders analytical decision support links with target _blank', () => {
    render(
      <RecipeCostSummaryCard
        costData={mockCostData}
        salePrice={650}
        recipeId="rec-001"
      />
    );

    const links = screen.getAllByRole('link');
    expect(links.length).toBe(3);

    links.forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    expect(screen.getByText(/Maliyet Analiz Raporu \(FED-39\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Fiyat & Kâr Simülatörü \(FED-40\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Menü Mühendisliği Matrisi \(FED-41\)/i)).toBeInTheDocument();
  });

  it('handles branch-specific pricing, minimum margin threshold alert, and channel pricing with missing data sources', () => {
    render(
      <RecipeCostSummaryCard
        costData={mockCostData}
        salePrice={300} // variant default price -> margin ((300-220)/300)*100 = 26.67%
        branchPrice={260} // branch specific price -> margin ((260-220)/260)*100 = 15.38%
        branchName="Kadıköy Şubesi"
        minMarginThreshold={50} // 50% threshold -> below threshold
        channelPrices={[
          { channelName: 'Restoran / Masada', price: 280 },
          { channelName: 'Yemeksepeti', price: null }, // missing data source
        ]}
      />
    );

    // Variant default price & branch specific price
    expect(screen.getByText('₺300.00')).toBeInTheDocument();
    expect(screen.getByText('₺260.00')).toBeInTheDocument();
    expect(screen.getByText('(Kadıköy Şubesi)')).toBeInTheDocument();

    // Minimum margin threshold alert
    expect(screen.getByText('Eşik Altında!')).toBeInTheDocument();

    // Open channel pricing accordion
    const channelBtn = screen.getByRole('button', { name: /Kanal Bazlı Fiyat ve Marjlar/i });
    fireEvent.click(channelBtn);

    // Restoran channel has price 280
    expect(screen.getByText('Restoran / Masada')).toBeInTheDocument();
    expect(screen.getByText('₺280.00')).toBeInTheDocument();

    // Yemeksepeti channel has missing price -> shows 'Veri kaynağı eksik' badge
    expect(screen.getByText('Yemeksepeti')).toBeInTheDocument();
    expect(screen.getByText('Veri kaynağı eksik')).toBeInTheDocument();
  });
});
