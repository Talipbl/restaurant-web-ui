import type { IngredientUnitConversionDto } from '../api/services/inventory/ingredientService';

export function getRecipeUnitCost(
  baseUnitCost: number,
  baseUnitCode: string,
  selectedUnitCode: string,
  conversions: IngredientUnitConversionDto[] = []
): number {
  if (selectedUnitCode.toLowerCase() === baseUnitCode.toLowerCase()) {
    return baseUnitCost;
  }

  const conversion = conversions.find((item) => {
    if (item.isActive === false || item.isForRecipe === false) return false;
    const sourceUnit = item.fromUnitCode || item.unitCode;
    const targetUnit = item.toUnitCode || baseUnitCode;
    return sourceUnit?.toLowerCase() === selectedUnitCode.toLowerCase()
      && targetUnit.toLowerCase() === baseUnitCode.toLowerCase();
  });

  return conversion ? baseUnitCost * conversion.conversionFactor : baseUnitCost;
}

export function calculateRecipeLineTotal(
  quantity: number,
  unitCost: number,
  wastePercentage: number
): number {
  const yieldFactor = 1 - wastePercentage / 100;
  return yieldFactor > 0 ? quantity * unitCost / yieldFactor : 0;
}
