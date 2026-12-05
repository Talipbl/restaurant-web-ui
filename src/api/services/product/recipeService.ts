import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface RecipeItemDto {
  id?: string;
  ingredientDefinitionId?: string;
  ingredientId?: string;
  ingredientName?: string;
  ingredientCode?: string;
  unitCode?: string;
  quantity: number;
  unitCost?: number;
  wastePercentage?: number;
  notes?: string;
}

export interface RecipeSubRecipeDto {
  id?: string;
  subRecipeId: string;
  subRecipeName?: string;
  quantity: number;
  unitCode?: string;
  cost?: number;
}

export interface RecipeDto {
  id: string;
  outputProductVariantId?: string | null;
  outputProductName?: string | null;
  name: string;
  description?: string;
  portionSize: number;
  portionUnit: string;
  isActive: boolean;
  currentVersionNumber?: number;
  currentVersionValidFrom?: string;
  organizationUnitIds: string[];
  organizationUnitNames: string[];
  items: RecipeItemDto[];
  subRecipes: RecipeSubRecipeDto[];
  outputIngredientDefinitionId?: string | null;
  outputIngredientDefinitionName?: string | null;
  costPerPortion?: number | null;
  currency?: string;
  creationTime?: string;
}

export interface GetRecipeListDto {
  filter?: string;
  productVariantId?: string;
  isActive?: boolean;
  organizationUnitId?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

export interface CreateRecipeItemDto {
  ingredientDefinitionId: string;
  quantity: number;
  unitCode: string;
  wastePercentage?: number;
  notes?: string;
  displayOrder?: number;
}

export interface CreateRecipeSubRecipeDto {
  subRecipeId: string;
  quantity: number;
  notes?: string;
  displayOrder?: number;
}

export interface CreateRecipeDto {
  outputProductVariantId?: string | null;
  outputIngredientDefinitionId?: string | null;
  name?: string | null;
  description?: string;
  portionSize: number;
  portionUnit: string;
  items: CreateRecipeItemDto[];
  subRecipes?: CreateRecipeSubRecipeDto[];
  organizationUnitIds?: string[] | null;
}

export interface UpdateRecipeDto {
  name?: string | null;
  description?: string;
  portionSize: number;
  portionUnit?: string;
  items: CreateRecipeItemDto[];
  subRecipes?: CreateRecipeSubRecipeDto[];
  outputIngredientDefinitionId?: string | null;
}

export interface RecipeItemCostDto {
  ingredientDefinitionId: string;
  ingredientName: string;
  quantity: number;
  unitCode: string;
  quantityInBaseUnit?: number;
  baseUnitCode?: string;
  unitCost: number;
  totalCost: number;
  wastePercentage?: number;
}

export interface RecipeSubRecipeCostDto {
  subRecipeId: string;
  subRecipeName: string;
  quantity: number;
  costPerPortion?: number;
  totalCost: number;
  isStockTracked?: boolean;
  currency?: string;
}

export interface RecipeCostDto {
  recipeId: string;
  recipeName: string;
  outputProductVariantId?: string | null;
  outputProductName?: string | null;
  outputIngredientDefinitionId?: string | null;
  outputIngredientDefinitionName?: string | null;
  portionSize?: number;
  portionUnit?: string;
  totalCost: number;
  costPerPortion: number;
  currency: string;
  itemCosts: RecipeItemCostDto[];
  subRecipeCosts: RecipeSubRecipeCostDto[];
}

export interface RecipeVersionSummaryDto {
  id: string;
  versionNumber: number;
  validFrom: string;
  validTo?: string | null;
  itemCount: number;
  subRecipeCount: number;
  portionSize?: number;
  portionUnit?: string;
}

export interface RecipeVersionDetailDto {
  recipeId: string;
  versionNumber: number;
  validFrom: string;
  validTo?: string | null;
  isCurrent: boolean;
  portionSize: number;
  portionUnit: string;
  outputIngredientDefinitionId?: string | null;
  outputIngredientDefinitionName?: string | null;
  items: RecipeItemDto[];
  subRecipes: RecipeSubRecipeDto[];
}

export interface CompareRecipeVersionsDto {
  fromVersionNumber?: number | null;
  toVersionNumber?: number | null;
}

export interface RecipeVersionItemChangeDto {
  ingredientDefinitionId: string;
  ingredientName: string;
  oldQuantity: number;
  oldUnitCode: string;
  newQuantity: number;
  newUnitCode: string;
  oldCost: number;
  newCost: number;
}

export interface RecipeVersionSubRecipeChangeDto {
  subRecipeId: string;
  subRecipeName: string;
  oldQuantity: number;
  newQuantity: number;
  oldCost: number;
  newCost: number;
}

export interface RecipeVersionCompareDto {
  recipeId: string;
  fromVersionNumber: number;
  fromValidFrom: string;
  fromValidTo?: string | null;
  isFromCurrent: boolean;
  fromCostPerPortion: number;
  toVersionNumber: number;
  toValidFrom: string;
  toValidTo?: string | null;
  isToCurrent: boolean;
  toCostPerPortion: number;
  currency: string;
  costPerPortionDifference: number;
  addedItems: RecipeItemCostDto[];
  removedItems: RecipeItemCostDto[];
  changedItems: RecipeVersionItemChangeDto[];
  addedSubRecipes: RecipeSubRecipeCostDto[];
  removedSubRecipes: RecipeSubRecipeCostDto[];
  changedSubRecipes: RecipeVersionSubRecipeChangeDto[];
}

const ENDPOINT = '/recipes';
const LOCAL_STORAGE_KEY = '__recipes_db_mock';
const MOCK_FALLBACK_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_API_MOCK_FALLBACK === 'true';

const INITIAL_MOCK_RECIPES: RecipeDto[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    outputProductVariantId: 'variant-001',
    outputProductName: 'Dana Antrikot Izgara',
    name: 'Dana Antrikot Izgara Reçetesi',
    description: 'Kömür ızgarasında pişirilen antrikot porsiyon reçetesi',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: true,
    currentVersionNumber: 2,
    currentVersionValidFrom: '2024-06-01T00:00:00Z',
    organizationUnitIds: ['11111111-1111-1111-1111-111111111111'],
    organizationUnitNames: ['Kadıköy-1'],
    costPerPortion: 450.0,
    currency: 'TL',
    creationTime: '2024-05-12T14:30:00Z',
    items: [
      {
        id: 'item-1',
        ingredientId: 'ing-1',
        ingredientName: 'Dana Antrikot',
        unitCode: 'kg',
        quantity: 0.35,
        unitCost: 1100.0,
        wastePercentage: 5,
      },
      {
        id: 'item-2',
        ingredientId: 'ing-2',
        ingredientName: 'Kaya Tuzu & Taze Tane Karabiber',
        unitCode: 'g',
        quantity: 5,
        unitCost: 0.5,
      },
      {
        id: 'item-3',
        ingredientId: 'ing-3',
        ingredientName: 'Köy Tereyağı',
        unitCode: 'kg',
        quantity: 0.05,
        unitCost: 420.0,
      },
    ],
    subRecipes: [],
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    outputProductVariantId: 'variant-002',
    outputProductName: 'Kuzu İncik Konfit',
    name: 'Kuzu İncik Konfit Reçetesi',
    description: '8 saat düşük ısıda fırınlanmış kuzu incik',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: true,
    organizationUnitIds: ['11111111-1111-1111-1111-111111111111'],
    organizationUnitNames: ['Kadıköy-1'],
    costPerPortion: 520.5,
    currency: 'TL',
    creationTime: '2024-05-10T11:20:00Z',
    items: [
      {
        id: 'item-4',
        ingredientId: 'ing-4',
        ingredientName: 'Kuzu İncik',
        unitCode: 'adet',
        quantity: 1,
        unitCost: 380.0,
      },
      {
        id: 'item-5',
        ingredientId: 'ing-5',
        ingredientName: 'Kök Sebzeler & Arpacık Soğan',
        unitCode: 'kg',
        quantity: 0.2,
        unitCost: 85.0,
      },
    ],
    subRecipes: [],
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    outputProductVariantId: 'variant-003',
    outputProductName: 'Deniz Mahsülleri Risotto',
    name: 'Deniz Mahsülleri Risotto Reçetesi',
    description: 'Arborio pirinci, kalamar, jumbo karides ve parmesan',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: false,
    organizationUnitIds: ['22222222-2222-2222-2222-222222222222'],
    organizationUnitNames: ['Vadi İstanbul'],
    costPerPortion: 380.0,
    currency: 'TL',
    creationTime: '2024-05-08T16:45:00Z',
    items: [
      {
        id: 'item-6',
        ingredientId: 'ing-6',
        ingredientName: 'Arborio Pirinci',
        unitCode: 'kg',
        quantity: 0.12,
        unitCost: 180.0,
      },
      {
        id: 'item-7',
        ingredientId: 'ing-7',
        ingredientName: 'Jumbo Karides & Kalamar',
        unitCode: 'kg',
        quantity: 0.18,
        unitCost: 750.0,
      },
    ],
    subRecipes: [],
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    outputProductVariantId: 'variant-004',
    outputProductName: 'Tiramisu Klasik',
    name: 'İtalyan Tiramisu Reçetesi',
    description: 'Mascarpone peyniri ve espresso ile taze hazırlanır',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: true,
    organizationUnitIds: [],
    organizationUnitNames: [],
    costPerPortion: 120.25,
    currency: 'TL',
    creationTime: '2024-05-05T09:15:00Z',
    items: [
      {
        id: 'item-8',
        ingredientId: 'ing-8',
        ingredientName: 'Mascarpone Peyniri',
        unitCode: 'kg',
        quantity: 0.1,
        unitCost: 450.0,
      },
      {
        id: 'item-9',
        ingredientId: 'ing-9',
        ingredientName: 'Savoiardi Bisküvi & Espresso',
        unitCode: 'porsiyon',
        quantity: 1,
        unitCost: 75.25,
      },
    ],
    subRecipes: [],
  },
  {
    id: '10000000-0000-0000-0000-000000000005',
    outputProductVariantId: 'variant-005',
    outputProductName: 'Sezar Salata',
    name: 'Izgara Tavuklu Sezar Salata',
    description: 'Marul, parmesan talaşı, kruton ve özel sezar sosu',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: false,
    organizationUnitIds: ['33333333-3333-3333-3333-333333333333'],
    organizationUnitNames: ['Nişantaşı Şube'],
    costPerPortion: 185.0,
    currency: 'TL',
    creationTime: '2024-05-01T15:30:00Z',
    items: [
      {
        id: 'item-10',
        ingredientId: 'ing-10',
        ingredientName: 'Taze Marul',
        unitCode: 'adet',
        quantity: 1,
        unitCost: 35.0,
      },
      {
        id: 'item-11',
        ingredientId: 'ing-11',
        ingredientName: 'Izgara Tavuk Fileto',
        unitCode: 'kg',
        quantity: 0.18,
        unitCost: 260.0,
      },
    ],
    subRecipes: [],
  },
  {
    id: '10000000-0000-0000-0000-000000000006',
    outputProductVariantId: 'variant-006',
    outputProductName: 'Geleneksel Mercimek Çorbası',
    name: 'Süzme Kırmızı Mercimek Çorbası',
    description: 'Tereyağlı pul biber sosu ve limon dilimi eşliğinde',
    portionSize: 1,
    portionUnit: 'Porsiyon',
    isActive: true,
    organizationUnitIds: [],
    organizationUnitNames: [],
    costPerPortion: 65.0,
    currency: 'TL',
    creationTime: '2024-04-28T08:00:00Z',
    items: [
      {
        id: 'item-12',
        ingredientId: 'ing-12',
        ingredientName: 'Kırmızı Mercimek',
        unitCode: 'kg',
        quantity: 0.08,
        unitCost: 65.0,
      },
    ],
    subRecipes: [],
  },
];

function getStoredMockRecipes(): RecipeDto[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Mock recipes parsing error:', err);
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_MOCK_RECIPES));
  return INITIAL_MOCK_RECIPES;
}

function saveStoredMockRecipes(recipes: RecipeDto[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(recipes));
  } catch (err) {
    console.warn('Mock recipes save error:', err);
  }
}

export const recipeService = {
  async getList(input?: GetRecipeListDto): Promise<PagedResultDto<RecipeDto>> {
    try {
      const params: Record<string, any> = {
        filter: input?.filter,
        productVariantId: input?.productVariantId,
        isActive: input?.isActive,
        organizationUnitId: input?.organizationUnitId,
        sorting: input?.sorting,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 500,
      };

      const { data } = await apiClient.get<PagedResultDto<RecipeDto>>(ENDPOINT, { params });
      if (data && typeof data === 'object' && Array.isArray(data.items)) {
        return data;
      }
      if (Array.isArray(data)) {
        return { totalCount: (data as any).length, items: data };
      }
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      console.warn('GET /api/recipes API çağrısı başarısız, demo/fallback modunda çalışılıyor:', error);
    }

    // Fallback Mock Logic
    let all = getStoredMockRecipes();

    // 1. Text Filter (Name, OutputProductName, Description)
    if (input?.filter && input.filter.trim()) {
      const q = input.filter.toLowerCase().trim();
      all = all.filter(
        (r) =>
          (r.name && r.name.toLowerCase().includes(q)) ||
          (r.outputProductName && r.outputProductName.toLowerCase().includes(q)) ||
          (r.description && r.description.toLowerCase().includes(q))
      );
    }

    // 2. Product ID Filter
    if (input?.productVariantId) {
      all = all.filter((r) => r.outputProductVariantId === input.productVariantId);
    }

    // 3. IsActive Filter
    if (typeof input?.isActive === 'boolean') {
      all = all.filter((r) => r.isActive === input.isActive);
    }

    // 4. Organization Unit / Branch Filter
    if (input?.organizationUnitId && input.organizationUnitId !== 'all') {
      all = all.filter(
        (r) =>
          r.organizationUnitIds.length === 0 || // tenant-wide
          r.organizationUnitIds.includes(input.organizationUnitId!)
      );
    }

    // 5. Sorting
    if (input?.sorting) {
      const [field, direction] = input.sorting.split(' ');
      const isDesc = direction?.toLowerCase() === 'desc';
      all = [...all].sort((a: any, b: any) => {
        const valA = a[field] ?? '';
        const valB = b[field] ?? '';
        let cmp = 0;
        if (typeof valA === 'number' && typeof valB === 'number') {
          cmp = valA - valB;
        } else {
          cmp = String(valA).localeCompare(String(valB));
        }
        return isDesc ? -cmp : cmp;
      });
    }

    const totalCount = all.length;
    const skipCount = input?.skipCount ?? 0;
    const maxResultCount = input?.maxResultCount ?? 500;
    const items = all.slice(skipCount, skipCount + maxResultCount);

    return {
      totalCount,
      items,
    };
  },

  async getRecipes(input?: GetRecipeListDto): Promise<PagedResultDto<RecipeDto>> {
    return this.getList(input);
  },

  async get(id: string): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.get<RecipeDto>(`${ENDPOINT}/${id}`);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const found = all.find((r) => r.id === id);
      if (found) return found;
      throw new Error('Reçete bulunamadı.');
    }
  },

  async create(input: CreateRecipeDto): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.post<RecipeDto>(ENDPOINT, input);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const newId = `rec-${Date.now()}`;
      const newRecipe: RecipeDto = {
        id: newId,
        outputProductVariantId: input.outputProductVariantId || null,
        outputIngredientDefinitionId: input.outputIngredientDefinitionId || null,
        name: input.name || 'Yeni Reçete',
        description: input.description,
        portionSize: input.portionSize,
        portionUnit: input.portionUnit,
        isActive: true,
        organizationUnitIds: input.organizationUnitIds || [],
        organizationUnitNames: (input.organizationUnitIds || []).length === 0 ? [] : ['Seçili Şube'],
        costPerPortion: 0,
        currency: 'TL',
        creationTime: new Date().toISOString(),
        items: input.items.map((item, i) => ({
          id: `item-${Date.now()}-${i}`,
          ingredientDefinitionId: item.ingredientDefinitionId,
          ingredientId: item.ingredientDefinitionId,
          quantity: item.quantity,
          unitCode: item.unitCode,
          notes: item.notes,
        })),
        subRecipes: (input.subRecipes || []).map((sr, i) => ({
          id: `sub-${Date.now()}-${i}`,
          subRecipeId: sr.subRecipeId,
          quantity: sr.quantity,
        })),
      };
      all.unshift(newRecipe);
      saveStoredMockRecipes(all);
      return newRecipe;
    }
  },

  async update(id: string, input: UpdateRecipeDto): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.put<RecipeDto>(`${ENDPOINT}/${id}`, input);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const idx = all.findIndex((r) => r.id === id);
      if (idx !== -1) {
        const existing = all[idx];
        const updated: RecipeDto = {
          ...existing,
          name: input.name || existing.name,
          description: input.description,
          portionSize: input.portionSize,
          portionUnit: input.portionUnit || existing.portionUnit,
          outputIngredientDefinitionId: input.outputIngredientDefinitionId,
          items: input.items.map((item, i) => ({
            id: existing.items[i]?.id || `item-${Date.now()}-${i}`,
            ingredientDefinitionId: item.ingredientDefinitionId,
            ingredientId: item.ingredientDefinitionId,
            quantity: item.quantity,
            unitCode: item.unitCode,
            notes: item.notes,
          })),
          subRecipes: (input.subRecipes || []).map((sr, i) => ({
            id: `sub-${Date.now()}-${i}`,
            subRecipeId: sr.subRecipeId,
            quantity: sr.quantity,
          })),
        };
        all[idx] = updated;
        saveStoredMockRecipes(all);
        return updated;
      }
      throw new Error('Reçete bulunamadı.');
    }
  },

  async activate(id: string): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.post<RecipeDto>(`${ENDPOINT}/${id}/activate`);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const idx = all.findIndex((r) => r.id === id);
      if (idx !== -1) {
        all[idx].isActive = true;
        saveStoredMockRecipes(all);
        return all[idx];
      }
      throw new Error('Reçete bulunamadı.');
    }
  },

  async deactivate(id: string): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.post<RecipeDto>(`${ENDPOINT}/${id}/deactivate`);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const idx = all.findIndex((r) => r.id === id);
      if (idx !== -1) {
        all[idx].isActive = false;
        saveStoredMockRecipes(all);
        return all[idx];
      }
      throw new Error('Reçete bulunamadı.');
    }
  },

  async calculateCost(id: string): Promise<RecipeCostDto> {
    try {
      const { data } = await apiClient.get<RecipeCostDto>(`${ENDPOINT}/${id}/cost`);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const rec = all.find((r) => r.id === id);
      if (!rec) throw new Error('Reçete bulunamadı.');

      const itemCosts: RecipeItemCostDto[] = (rec.items || []).map((it) => {
        const uCost = it.unitCost ?? 0;
        const tCost = (it.quantity || 0) * uCost;
        return {
          ingredientDefinitionId: it.ingredientDefinitionId || it.ingredientId || '',
          ingredientName: it.ingredientName || 'Malzeme',
          quantity: it.quantity || 0,
          unitCode: it.unitCode || 'kg',
          unitCost: uCost,
          totalCost: tCost,
          wastePercentage: it.wastePercentage || 0,
        };
      });

      const subRecipeCosts: RecipeSubRecipeCostDto[] = (rec.subRecipes || []).map((sr) => {
        const matched = all.find((r) => r.id === sr.subRecipeId);
        const costPerPortion = matched?.costPerPortion ?? 0;
        const total = (sr.quantity || 0) * costPerPortion;
        return {
          subRecipeId: sr.subRecipeId,
          subRecipeName: sr.subRecipeName || matched?.name || 'Alt Reçete',
          quantity: sr.quantity || 0,
          costPerPortion,
          totalCost: total,
          currency: 'TL',
        };
      });

      const totalItemsCost = itemCosts.reduce((sum, item) => sum + item.totalCost, 0);
      const totalSubRecipesCost = subRecipeCosts.reduce((sum, item) => sum + item.totalCost, 0);
      const totalCost = totalItemsCost + totalSubRecipesCost;
      const costPerPortion = rec.portionSize > 0 ? totalCost / rec.portionSize : totalCost;

      return {
        recipeId: rec.id,
        recipeName: rec.name,
        outputProductVariantId: rec.outputProductVariantId,
        outputProductName: rec.outputProductName,
        outputIngredientDefinitionId: rec.outputIngredientDefinitionId,
        outputIngredientDefinitionName: rec.outputIngredientDefinitionName,
        portionSize: rec.portionSize,
        portionUnit: rec.portionUnit,
        totalCost,
        costPerPortion,
        currency: rec.currency || 'TL',
        itemCosts,
        subRecipeCosts,
      };
    }
  },

  async getVersions(id: string): Promise<RecipeVersionSummaryDto[]> {
    try {
      const { data } = await apiClient.get<RecipeVersionSummaryDto[]>(`${ENDPOINT}/${id}/versions`);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const rec = all.find((r) => r.id === id);
      if (!rec) return [];
      const currentVer = rec.currentVersionNumber || 1;
      const list: RecipeVersionSummaryDto[] = [
        {
          id: `ver-${id}-${currentVer}`,
          versionNumber: currentVer,
          validFrom: rec.currentVersionValidFrom || rec.creationTime || new Date().toISOString(),
          validTo: null,
          itemCount: (rec.items || []).length,
          subRecipeCount: (rec.subRecipes || []).length,
          portionSize: rec.portionSize,
          portionUnit: rec.portionUnit,
        },
      ];
      if (currentVer > 1) {
        for (let v = currentVer - 1; v >= 1; v--) {
          list.push({
            id: `ver-${id}-${v}`,
            versionNumber: v,
            validFrom: '2024-01-01T00:00:00Z',
            validTo: rec.currentVersionValidFrom || '2024-06-01T00:00:00Z',
            itemCount: Math.max(1, (rec.items || []).length - 1),
            subRecipeCount: (rec.subRecipes || []).length,
            portionSize: rec.portionSize,
            portionUnit: rec.portionUnit,
          });
        }
      }
      return list;
    }
  },

  async getVersionAtDate(id: string, asOf: string): Promise<RecipeVersionDetailDto> {
    try {
      const cleanAsOf = new Date(asOf).toISOString();
      const { data } = await apiClient.get<RecipeVersionDetailDto>(`${ENDPOINT}/${id}/versions/at-date`, {
        params: { asOf: cleanAsOf },
      });
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const rec = all.find((r) => r.id === id);
      if (!rec) throw new Error('Reçete bulunamadı.');

      return {
        recipeId: id,
        versionNumber: rec.currentVersionNumber || 1,
        validFrom: rec.currentVersionValidFrom || new Date().toISOString(),
        validTo: null,
        isCurrent: true,
        portionSize: rec.portionSize || 1,
        portionUnit: rec.portionUnit || 'portion',
        outputIngredientDefinitionId: rec.outputIngredientDefinitionId,
        outputIngredientDefinitionName: rec.outputIngredientDefinitionName,
        items: rec.items || [],
        subRecipes: rec.subRecipes || [],
      };
    }
  },

  async compareVersions(id: string, input: CompareRecipeVersionsDto): Promise<RecipeVersionCompareDto> {
    try {
      const { data } = await apiClient.post<RecipeVersionCompareDto>(`${ENDPOINT}/${id}/versions/compare`, {
        fromVersionNumber: input.fromVersionNumber ?? null,
        toVersionNumber: input.toVersionNumber ?? null,
      });
      return data;
    } catch (error) {

      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const rec = all.find((r) => r.id === id);
      const fromVer = input.fromVersionNumber || 1;
      const toVer = input.toVersionNumber || 2;
      const fromCost = rec?.costPerPortion || 200;
      const toCost = (rec?.costPerPortion || 200) + 20;

      return {
        recipeId: id,
        fromVersionNumber: fromVer,
        fromValidFrom: '2024-01-01T00:00:00Z',
        fromValidTo: '2024-06-01T00:00:00Z',
        isFromCurrent: false,
        fromCostPerPortion: fromCost,
        toVersionNumber: toVer,
        toValidFrom: '2024-06-01T00:00:00Z',
        toValidTo: null,
        isToCurrent: true,
        toCostPerPortion: toCost,
        currency: rec?.currency || 'TL',
        costPerPortionDifference: toCost - fromCost,
        addedItems: [
          {
            ingredientDefinitionId: 'ingdef-added',
            ingredientName: 'Taze Biberiye',
            quantity: 0.02,
            unitCode: 'kg',
            unitCost: 150,
            totalCost: 3,
            wastePercentage: 0,
          },
        ],
        removedItems: [],
        changedItems: [
          {
            ingredientDefinitionId: 'ingdef-changed',
            ingredientName: 'Dana Antrikot',
            oldQuantity: 0.3,
            oldUnitCode: 'kg',
            newQuantity: 0.35,
            newUnitCode: 'kg',
            oldCost: 330,
            newCost: 385,
          },
        ],
        addedSubRecipes: [],
        removedSubRecipes: [],
        changedSubRecipes: [],
      };
    }
  },

  async setOrganizationUnits(id: string, organizationUnitIds: string[]): Promise<RecipeDto> {
    try {
      const { data } = await apiClient.put<RecipeDto>(`${ENDPOINT}/${id}/organization-units`, organizationUnitIds);
      return data;
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const idx = all.findIndex((r) => r.id === id);
      if (idx !== -1) {
        all[idx].organizationUnitIds = organizationUnitIds;
        saveStoredMockRecipes(all);
        return all[idx];
      }
      throw new Error('Reçete bulunamadı.');
    }
  },

  async updateProductCost(id: string): Promise<void> {
    try {
      await apiClient.post(`${ENDPOINT}/${id}/update-product-cost`);
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      console.warn('POST /api/recipes/{id}/update-product-cost API çağrısı başarısız, mock modda güncelleniyor:', error);
      const all = getStoredMockRecipes();
      const rec = all.find((r) => r.id === id);
      if (rec && rec.outputProductVariantId) {
        console.log(`Product variant ${rec.outputProductVariantId} cost updated to ${rec.costPerPortion}`);
      }
    }
  },

  async delete(id: string): Promise<void> {
    try {
      await apiClient.delete(`${ENDPOINT}/${id}`);
    } catch (error) {
      if (!MOCK_FALLBACK_ENABLED) throw error;
      const all = getStoredMockRecipes();
      const filtered = all.filter((r) => r.id !== id);
      saveStoredMockRecipes(filtered);
    }
  },

  async deleteRecipe(id: string): Promise<void> {
    return this.delete(id);
  },
};

export default recipeService;
