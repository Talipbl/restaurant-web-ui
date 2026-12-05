import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RecipeItemDrawer from '../RecipeItemDrawer';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


describe('RecipeItemDrawer Component', () => {
  const mockIngredientDefs = [
    { id: 'ingdef-1', name: 'Dana Antrikot', code: 'ET-01', baseUnitCode: 'kg' },
    { id: 'ingdef-2', name: 'Zeytinyağı', code: 'YAG-01', baseUnitCode: 'lt' },
  ];

  const mockIngredients: any = [
    { id: 'ing-1', ingredientDefinitionId: 'ingdef-1', name: 'Dana Antrikot', unitCost: 800, baseUnitCode: 'kg', wastePercentage: 5 },
    { id: 'ing-2', ingredientDefinitionId: 'ingdef-2', name: 'Zeytinyağı', unitCost: 350, baseUnitCode: 'lt', wastePercentage: 0 },
  ];

  it('renders in create mode and calculates row cost including waste percentage', () => {
    const handleSave = vi.fn();
    const handleClose = vi.fn();

    render(
      <RecipeItemDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        ingredientDefs={mockIngredientDefs}
        ingredients={mockIngredients}
        onSave={handleSave}
      />
    );

    expect(screen.getByText('Yeni Malzeme Ekle')).toBeInTheDocument();

    // Select ingredient
    const select = screen.getByDisplayValue('-- Malzeme Seçiniz --');
    fireEvent.change(select, { target: { value: 'ingdef-1' } });

    // Enter quantity 0.5 kg
    const qtyInput = screen.getByPlaceholderText('Örn: 0.25');
    fireEvent.change(qtyInput, { target: { value: '0.5' } });

    // Enter waste 10%
    const wasteInput = screen.getByPlaceholderText('0');
    fireEvent.change(wasteInput, { target: { value: '10' } });

    // Fire formülü backend ile aynıdır: 0.5 * 800 / (1 - 0.10) = 444.44 TL
    expect(screen.getByText('₺444.44')).toBeInTheDocument();

    // Submit
    const submitBtn = screen.getByRole('button', { name: /Satırı Ekle/i });
    fireEvent.click(submitBtn);

    expect(handleSave).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredientDefinitionId: 'ingdef-1',
        quantity: 0.5,
        wastePercentage: 10,
        unitCost: 800,
      })
    );
  });

  it('converts base-unit cost when the selected recipe unit changes', () => {
    const handleSave = vi.fn();
    const ingredients = [{
      ...mockIngredients[0],
      unitConversions: [{ unitCode: 'g', conversionFactor: 0.001, isForRecipe: true, isActive: true }],
    }];
    const definitions = [{
      ...mockIngredientDefs[0],
      recipeUnitCodes: ['kg', 'g'],
    }];

    render(
      <RecipeItemDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        ingredientDefs={definitions}
        ingredients={ingredients}
        onSave={handleSave}
      />
    );

    fireEvent.change(screen.getByDisplayValue('-- Malzeme Seçiniz --'), {
      target: { value: 'ingdef-1' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: /Ölçü Birimi/i }), {
      target: { value: 'g' },
    });
    fireEvent.change(screen.getByPlaceholderText('Örn: 0.25'), { target: { value: '100' } });

    expect(screen.getByText('₺0.80 / g')).toBeInTheDocument();
    expect(screen.getByText('₺84.21')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Satırı Ekle/i }));
    expect(handleSave).toHaveBeenCalledWith(expect.objectContaining({
      unitCode: 'g',
      unitCost: 0.8,
    }));
  });

  it('prevents adding duplicate ingredient if already exists', () => {
    const handleSave = vi.fn();
    const handleClose = vi.fn();

    render(
      <RecipeItemDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        ingredientDefs={mockIngredientDefs}
        ingredients={mockIngredients}
        existingIngredientIds={['ingdef-1']}
        onSave={handleSave}
      />
    );

    // Select existing ingredient
    const select = screen.getByDisplayValue('-- Malzeme Seçiniz --');
    fireEvent.change(select, { target: { value: 'ingdef-1' } });

    const submitBtn = screen.getByRole('button', { name: /Satırı Ekle/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Bu malzeme reçetede zaten mevcut/i)).toBeInTheDocument();
    expect(handleSave).not.toHaveBeenCalled();
  });

  it('validates required fields and invalid quantity', () => {
    const handleSave = vi.fn();
    const handleClose = vi.fn();

    render(
      <RecipeItemDrawer
        isOpen={true}
        onClose={handleClose}
        mode="create"
        ingredientDefs={mockIngredientDefs}
        ingredients={mockIngredients}
        onSave={handleSave}
      />
    );

    const submitBtn = screen.getByRole('button', { name: /Satırı Ekle/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Lütfen bir hammadde malzemesi seçin/i)).toBeInTheDocument();
  });

  it('restricts unit selection to only defined/compatible recipe units of the selected ingredient', () => {
    const customIngredientDefs = [
      {
        id: 'ingdef-cheese',
        name: 'Cheddar Peyniri',
        code: 'PEY-01',
        baseUnitCode: 'pcs',
        recipeUnitCodes: ['pcs', 'package'],
      },
    ];

    render(
      <RecipeItemDrawer
        isOpen={true}
        onClose={vi.fn()}
        mode="create"
        ingredientDefs={customIngredientDefs}
        ingredients={[]}
        onSave={vi.fn()}
      />
    );

    // Before selecting ingredient, UnitSelect should be disabled
    const unitSelect = screen.getByRole('combobox', { name: /Ölçü Birimi/i });
    expect(unitSelect).toBeDisabled();

    // Select Cheddar Peyniri
    const select = screen.getByDisplayValue('-- Malzeme Seçiniz --');
    fireEvent.change(select, { target: { value: 'ingdef-cheese' } });

    // Now UnitSelect should be enabled
    expect(unitSelect).not.toBeDisabled();
    expect(screen.getByText(/Tanımlı reçete birimleri:/i)).toBeInTheDocument();
    expect(screen.getByText('Adet')).toBeInTheDocument();
    expect(screen.getByText('Paket')).toBeInTheDocument();
    // Incompatible units like 'Kilogram' should NOT be present in options
    expect(screen.queryByText('Kilogram')).not.toBeInTheDocument();
  });
});
