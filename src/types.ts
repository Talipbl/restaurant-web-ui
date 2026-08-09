export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: 'kg' | 'g' | 'litre' | 'ml' | 'adet';
  costPerUnit: number; // Cost for 1 unit (e.g. cost of 1 kg beef, or 1 piece of bun)
  stockQuantity: number; // Current remaining stock
  minStockLimit: number; // Alert threshold when stock falls below this
}

export interface RecipeItem {
  ingredientId: string;
  quantity: number; // Required quantity of the ingredient for 1 unit of product
}

export interface Recipe {
  productId: string;
  ingredients: RecipeItem[];
}

export interface Product {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  isActive: boolean;
  description?: string;
}
