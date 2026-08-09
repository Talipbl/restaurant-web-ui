import React, { createContext, useContext, useState, useCallback } from 'react';
import { categoryService } from '../api/services/categoryService';
import type { CategoryDto, CreateUpdateCategoryDto } from '../api/services/categoryService';
import { ingredientService } from '../api/services/ingredientService';
import type { IngredientDto, CreateIngredientDto, UpdateIngredientDto } from '../api/services/ingredientService';
import { productService } from '../api/services/productService';
import type { ProductDto, CreateProductDto, UpdateProductDto } from '../api/services/productService';
import { recipeService } from '../api/services/recipeService';
import type { RecipeDto, CreateUpdateRecipeDto } from '../api/services/recipeService';
import { tableService } from '../api/services/tableService';
import type { TableDto, CreateTableDto, UpdateTableDto } from '../api/services/tableService';
import { orderService } from '../api/services/orderService';
import type { OrderDto, CreateOrderDto, AddOrderLineDto, AddPaymentDto } from '../api/services/orderService';

// ── Yeniden export et (bileşenler doğrudan import edebilir) ────────────────
export type { CategoryDto, CreateUpdateCategoryDto };
export type { IngredientDto, CreateIngredientDto, UpdateIngredientDto };
export type { ProductDto, CreateProductDto, UpdateProductDto };
export type { RecipeDto, CreateUpdateRecipeDto };
export type { TableDto, CreateTableDto, UpdateTableDto };
export type { OrderDto, CreateOrderDto, AddOrderLineDto, AddPaymentDto };

// ── Context tipleri ───────────────────────────────────────────────────────
interface RestaurantContextType {
  // ── Kategoriler ──────────────────────────────────────────────────────────
  categories: CategoryDto[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  fetchCategories: () => Promise<void>;
  addCategory: (input: CreateUpdateCategoryDto) => Promise<void>;
  updateCategory: (id: string, input: CreateUpdateCategoryDto) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  // ── Hammaddeler ──────────────────────────────────────────────────────────
  ingredients: IngredientDto[];
  ingredientsLoading: boolean;
  ingredientsError: string | null;
  fetchIngredients: () => Promise<void>;
  addIngredient: (input: CreateIngredientDto) => Promise<void>;
  updateIngredient: (id: string, input: UpdateIngredientDto) => Promise<void>;
  deleteIngredient: (id: string) => Promise<void>;

  // ── Ürünler ──────────────────────────────────────────────────────────────
  products: ProductDto[];
  productsLoading: boolean;
  productsError: string | null;
  fetchProducts: () => Promise<void>;
  addProduct: (input: CreateProductDto) => Promise<void>;
  updateProduct: (id: string, input: UpdateProductDto) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  // ── Reçeteler ────────────────────────────────────────────────────────────
  recipes: RecipeDto[];
  recipesLoading: boolean;
  recipesError: string | null;
  fetchRecipes: () => Promise<void>;
  getProductRecipe: (productId: string) => RecipeDto | undefined;
  saveRecipe: (dto: CreateUpdateRecipeDto, existingId?: string) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;

  // ── Masalar ──────────────────────────────────────────────────────────────
  tables: TableDto[];
  tablesLoading: boolean;
  tablesError: string | null;
  fetchTables: () => Promise<void>;
  addTable: (input: CreateTableDto) => Promise<TableDto>;
  updateTable: (id: string, input: UpdateTableDto) => Promise<TableDto>;
  deleteTable: (id: string) => Promise<void>;

  // ── Siparişler ────────────────────────────────────────────────────────────
  orders: OrderDto[];
  ordersLoading: boolean;
  ordersError: string | null;
  fetchOrders: () => Promise<void>;

  // ── Hesaplamalar (client-side, ingredientler yüklendikten sonra) ─────────
  calculateProductCost: (productId: string) => number;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ── State ─────────────────────────────────────────────────────────────────
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [ingredientsLoading, setIngredientsLoading] = useState(false);
  const [ingredientsError, setIngredientsError] = useState<string | null>(null);

  const [products, setProducts] = useState<ProductDto[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [recipes, setRecipes] = useState<RecipeDto[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [recipesError, setRecipesError] = useState<string | null>(null);

  const [tables, setTables] = useState<TableDto[]>([]);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [tablesError, setTablesError] = useState<string | null>(null);

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // ── Kategori CRUD ─────────────────────────────────────────────────────────
  const fetchCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const result = await categoryService.getList({ maxResultCount: 200 });
      setCategories(result.items);
    } catch (err: any) {
      setCategoriesError(err?.message ?? 'Kategoriler yüklenirken hata oluştu.');
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const addCategory = useCallback(async (input: CreateUpdateCategoryDto) => {
    await categoryService.create(input);
    await fetchCategories();
  }, [fetchCategories]);

  const updateCategory = useCallback(async (id: string, input: CreateUpdateCategoryDto) => {
    await categoryService.update(id, input);
    await fetchCategories();
  }, [fetchCategories]);

  const deleteCategory = useCallback(async (id: string) => {
    await categoryService.delete(id);
    await fetchCategories();
  }, [fetchCategories]);

  // ── Hammadde CRUD ─────────────────────────────────────────────────────────
  const fetchIngredients = useCallback(async () => {
    setIngredientsLoading(true);
    setIngredientsError(null);
    try {
      const result = await ingredientService.getList({ maxResultCount: 500 });
      setIngredients(result.items);
    } catch (err: any) {
      setIngredientsError(err?.message ?? 'Hammaddeler yüklenirken hata oluştu.');
    } finally {
      setIngredientsLoading(false);
    }
  }, []);

  const addIngredient = useCallback(async (input: CreateIngredientDto) => {
    await ingredientService.create(input);
    await fetchIngredients();
  }, [fetchIngredients]);

  const updateIngredient = useCallback(async (id: string, input: UpdateIngredientDto) => {
    await ingredientService.update(id, input);
    await fetchIngredients();
  }, [fetchIngredients]);

  const deleteIngredient = useCallback(async (id: string) => {
    await ingredientService.delete(id);
    await fetchIngredients();
  }, [fetchIngredients]);

  // ── Ürün CRUD ─────────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const result = await productService.getList({ maxResultCount: 500 });
      setProducts(result.items);
    } catch (err: any) {
      setProductsError(err?.message ?? 'Ürünler yüklenirken hata oluştu.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const addProduct = useCallback(async (input: CreateProductDto) => {
    await productService.create(input);
    await fetchProducts();
  }, [fetchProducts]);

  const updateProduct = useCallback(async (id: string, input: UpdateProductDto) => {
    await productService.update(id, input);
    await fetchProducts();
  }, [fetchProducts]);

  const deleteProduct = useCallback(async (id: string) => {
    await productService.delete(id);
    await fetchProducts();
  }, [fetchProducts]);

  // ── Reçete CRUD ───────────────────────────────────────────────────────────
  const fetchRecipes = useCallback(async () => {
    setRecipesLoading(true);
    setRecipesError(null);
    try {
      const result = await recipeService.getList();
      setRecipes(result.items);
    } catch (err: any) {
      setRecipesError(err?.message ?? 'Reçeteler yüklenirken hata oluştu.');
    } finally {
      setRecipesLoading(false);
    }
  }, []);

  const getProductRecipe = useCallback((productId: string): RecipeDto | undefined => {
    return recipes.find(r => r.productId === productId);
  }, [recipes]);

  const saveRecipe = useCallback(async (dto: CreateUpdateRecipeDto, existingId?: string) => {
    if (existingId) {
      await recipeService.update(existingId, dto);
    } else {
      await recipeService.create(dto);
    }
    await fetchRecipes();
  }, [fetchRecipes]);

  const deleteRecipe = useCallback(async (id: string) => {
    await recipeService.delete(id);
    await fetchRecipes();
  }, [fetchRecipes]);

  // ── Masa CRUD ─────────────────────────────────────────────────────────────
  const fetchTables = useCallback(async () => {
    setTablesLoading(true);
    setTablesError(null);
    try {
      const result = await tableService.getList({ maxResultCount: 200 });
      setTables(result.items);
    } catch (err: any) {
      setTablesError(err?.message ?? 'Masalar yüklenirken hata oluştu.');
    } finally {
      setTablesLoading(false);
    }
  }, []);

  const addTable = useCallback(async (input: CreateTableDto) => {
    const res = await tableService.create(input);
    await fetchTables();
    return res;
  }, [fetchTables]);

  const updateTable = useCallback(async (id: string, input: UpdateTableDto) => {
    const res = await tableService.update(id, input);
    await fetchTables();
    return res;
  }, [fetchTables]);

  const deleteTable = useCallback(async (id: string) => {
    await tableService.delete(id);
    await fetchTables();
  }, [fetchTables]);

  // ── Sipariş CRUD ──────────────────────────────────────────────────────────
  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const result = await orderService.getList({ maxResultCount: 200 });
      setOrders(result.items);
    } catch (err: any) {
      setOrdersError(err?.message ?? 'Siparişler yüklenirken hata oluştu.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  // ── Client-side maliyet hesaplama ─────────────────────────────────────────
  const calculateProductCost = useCallback((productId: string): number => {
    const recipe = recipes.find(r => r.productId === productId);
    if (!recipe) return 0;

    if (recipe.totalCost != null) return recipe.totalCost;

    const itemsList = recipe.items || (recipe as any).ingredients || [];
    return itemsList.reduce((total: number, item: any) => {
      const ing = ingredients.find(i => i.id === item.ingredientId);
      if (!ing) return total;
      return total + ing.unitCost * item.quantity;
    }, 0);
  }, [recipes, ingredients]);

  return (
    <RestaurantContext.Provider value={{
      categories, categoriesLoading, categoriesError,
      fetchCategories, addCategory, updateCategory, deleteCategory,

      ingredients, ingredientsLoading, ingredientsError,
      fetchIngredients, addIngredient, updateIngredient, deleteIngredient,

      products, productsLoading, productsError,
      fetchProducts, addProduct, updateProduct, deleteProduct,

      recipes, recipesLoading, recipesError,
      fetchRecipes, getProductRecipe, saveRecipe, deleteRecipe,

      tables, tablesLoading, tablesError,
      fetchTables, addTable, updateTable, deleteTable,

      orders, ordersLoading, ordersError,
      fetchOrders,

      calculateProductCost,
    }}>
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (context === undefined) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};
