import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  ChefHat,
  Calculator,
  Scale,
  Copy,
  Layers,
  CheckCircle2,
  History,
  Building2,
  GitBranch,
  ChevronUp,
  ChevronDown,
  Edit2,
  Undo2,
  AlertTriangle,
  Power,
  DollarSign,
  Loader2,
  Globe,
  X,
  GitCompare,
  Eye,
  Calendar,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useLocalization } from '../../context/AbpContext';
import {
  recipeService,
  type RecipeDto,
  type CreateRecipeDto,
  type UpdateRecipeDto,
  type CreateRecipeItemDto,
  type CreateRecipeSubRecipeDto,
  type RecipeCostDto,
  type RecipeVersionSummaryDto,
  type RecipeVersionDetailDto,
} from '../../api/services/product/recipeService';
import { productService, type ProductLookupDto } from '../../api/services/product/productService';
import { categoryService, type CategoryDto } from '../../api/services/product/categoryService';
import {
  ingredientService,
  type IngredientDto,
  type IngredientDefinitionLookupDto,
} from '../../api/services/inventory/ingredientService';
import { organizationUnitService, type OrganizationUnitDto } from '../../api/services/shared/organizationUnitService';
import { parseApiError, type ParsedApiError } from '../../utils/apiErrorHandler';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { UNIT_OPTIONS, type UnitCode, getUnitLabel } from '../../constants/units';
import UnitSelect from '../../components/common/UnitSelect';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Toast from '../../components/common/Toast';
import { Modal, ModalHeader } from '../../components/common/Modal';
import RecipeItemDrawer, { type RecipeLineItemState } from './components/RecipeItemDrawer';
import { calculateRecipeLineTotal } from '../../utils/recipeCost';
import RecipeSubRecipeDrawer, { type RecipeSubRecipeLineState } from './components/RecipeSubRecipeDrawer';
import RecipeCostSummaryCard, { type LocalCostItem } from './components/RecipeCostSummaryCard';
import ProductCostSyncDrawer from './components/ProductCostSyncDrawer';
import RecipeBranchScopeDrawer from './components/RecipeBranchScopeDrawer';
import RecipeVersionCompareModal from './components/RecipeVersionCompareModal';
import RecipeVersionDetailModal from './components/RecipeVersionDetailModal';

export type OutputType = 'main_product' | 'intermediate' | 'sub_recipe';

interface DeletedRowSnapshot {
  item?: RecipeLineItemState;
  subRecipe?: RecipeSubRecipeLineState;
  index: number;
  type: 'ingredient' | 'sub_recipe';
}

export interface RecipeFormViewProps {
  mode: 'create' | 'edit';
  recipeId?: string;
}

export const RecipeFormView: React.FC<RecipeFormViewProps> = ({ mode, recipeId }) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  // Mode & Recipe ID local states to support duplicating/cloning in-place into create mode
  const [currentMode, setCurrentMode] = useState<'create' | 'edit'>(mode);
  const [currentRecipeId, setCurrentRecipeId] = useState<string | undefined>(recipeId);

  useEffect(() => {
    setCurrentMode(mode);
    setCurrentRecipeId(recipeId);
  }, [mode, recipeId]);

  // ── 1. Page & Loading State ──────────────────────────────────────────────
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type?: 'success' | 'error' | 'info';
    action?: { label: string; onClick: () => void };
  } | null>(null);

  // Lookups
  const [products, setProducts] = useState<ProductLookupDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [ingredientDefs, setIngredientDefs] = useState<IngredientDefinitionLookupDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [availableRecipes, setAvailableRecipes] = useState<RecipeDto[]>([]);
  const [branches, setBranches] = useState<OrganizationUnitDto[]>([]);

  // ── 2. Form Fields ───────────────────────────────────────────────────────
  const [outputType, setOutputType] = useState<OutputType>('main_product');
  const [selectedParentProductId, setSelectedParentProductId] = useState<string>('');
  const [selectedProductVariantId, setSelectedProductVariantId] = useState<string>('');
  const [selectedOutputIngredientDefId, setSelectedOutputIngredientDefId] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [portionSize, setPortionSize] = useState<number>(1);
  const [portionUnit, setPortionUnit] = useState<UnitCode>('portion');
  const [branchScope, setBranchScope] = useState<'tenant-wide' | 'specific'>('tenant-wide');
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [currentVersionNumber, setCurrentVersionNumber] = useState<number>(1);
  const [isActive, setIsActive] = useState<boolean>(true);

  // Output Change Confirmation State (Backend dönüşümü: Çıktı değişikliği onay gerektirir)
  const [isOutputChangeConfirmOpen, setIsOutputChangeConfirmOpen] = useState(false);
  const [pendingChange, setPendingChange] = useState<{
    type: 'outputType' | 'product' | 'variant' | 'intermediate';
    targetOutputType?: OutputType;
    targetParentProductId?: string;
    targetProductVariantId?: string;
    targetIngredientDefId?: string;
  } | null>(null);

  // Status & Product Cost Sync Action States
  const [isStatusConfirmOpen, setIsStatusConfirmOpen] = useState(false);
  const [isStatusUpdating, setIsStatusUpdating] = useState(false);
  const [isProductCostSyncOpen, setIsProductCostSyncOpen] = useState(false);

  // Lines: Separate Ingredients & SubRecipes
  const [items, setItems] = useState<RecipeLineItemState[]>([]);
  const [subRecipes, setSubRecipes] = useState<RecipeSubRecipeLineState[]>([]);

  // Drawers State
  const [isItemDrawerOpen, setIsItemDrawerOpen] = useState(false);
  const [itemDrawerMode, setItemDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<RecipeLineItemState | null>(null);

  const [isSubRecipeDrawerOpen, setIsSubRecipeDrawerOpen] = useState(false);
  const [subRecipeDrawerMode, setSubRecipeDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingSubRecipe, setEditingSubRecipe] = useState<RecipeSubRecipeLineState | null>(null);

  const [isBranchScopeDrawerOpen, setIsBranchScopeDrawerOpen] = useState(false);

  // Undo deletion snapshot
  const [lastDeleted, setLastDeleted] = useState<DeletedRowSnapshot | null>(null);

  // Backend Official Cost & Standalone Refresh
  const [backendCost, setBackendCost] = useState<RecipeCostDto | null>(null);
  const [loadingCost, setLoadingCost] = useState<boolean>(false);
  const [costError, setCostError] = useState<string | null>(null);
  const [costCalculatedAt, setCostCalculatedAt] = useState<Date | null>(null);

  // Tab & Versions History State
  const [activeMainTab, setActiveMainTab] = useState<'editor' | 'versions'>('editor');
  const [versionHistory, setVersionHistory] = useState<RecipeVersionSummaryDto[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [versionHistoryError, setVersionHistoryError] = useState<string | null>(null);
  const [selectedFromVersion, setSelectedFromVersion] = useState<number | null>(null);

  const [selectedToVersion, setSelectedToVersion] = useState<number | null>(null);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedDetailVersion, setSelectedDetailVersion] = useState<RecipeVersionSummaryDto | null>(null);

  // Modals & Action States
  const [isPortionModalOpen, setIsPortionModalOpen] = useState(false);
  const [portionMultiplier, setPortionMultiplier] = useState<number>(2);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [initialData, setInitialData] = useState<any>(null);

  // ── 3. Load Initial & Lookup Data ────────────────────────────────────────
  useEffect(() => {
    let isMounted = true;

    const initData = async () => {
      setLoading(mode === 'edit');
      try {
        const [prodRes, catRes, ingDefsRes, ingsRes, recRes, ouCtx] = await Promise.all([
          productService.getLookup(),
          categoryService.getList(),
          ingredientService.getIngredientDefinitionsLookup(),
          ingredientService.getList({ maxResultCount: 1000 }),
          recipeService.getList({ maxResultCount: 1000 }),
          organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
        ]);

        if (!isMounted) return;

        const loadedProducts = Array.isArray(prodRes) ? prodRes : [];
        setProducts(loadedProducts);
        setCategories(Array.isArray(catRes) ? catRes : []);
        setIngredientDefs(Array.isArray(ingDefsRes) ? ingDefsRes : []);
        setIngredients(ingsRes?.items || (Array.isArray(ingsRes) ? ingsRes : []));
        setAvailableRecipes(recRes?.items || (Array.isArray(recRes) ? recRes : []));

        let branchList = ouCtx?.accessibleOrganizationUnits || [];
        if (!branchList.length) {
          branchList = await organizationUnitService.getAll().catch(() => []);
        }
        setBranches(branchList);

        if (mode === 'edit' && recipeId) {
          setError(null);
          const [rec, costData] = await Promise.all([
            recipeService.get(recipeId),
            recipeService.calculateCost(recipeId).catch(() => null),
          ]);

          if (!isMounted) return;

          if (costData) {
            setBackendCost(costData);
          }

          if (rec.outputProductVariantId) {
            setOutputType('main_product');
            setSelectedProductVariantId(rec.outputProductVariantId);
            const matched = loadedProducts.find((p) => p.id === rec.outputProductVariantId);
            if (matched) {
              setSelectedParentProductId(matched.productId || matched.id);
            }
          } else if (rec.outputIngredientDefinitionId) {
            setOutputType('intermediate');
            setSelectedOutputIngredientDefId(rec.outputIngredientDefinitionId);
          } else {
            setOutputType('sub_recipe');
          }

          setName(rec.name || '');
          setDescription(rec.description || '');
          setPortionSize(rec.portionSize || 1);
          setPortionUnit((rec.portionUnit as UnitCode) || 'portion');
          setCurrentVersionNumber(rec.currentVersionNumber || 1);
          setIsActive(rec.isActive ?? true);

          const ouIds = rec.organizationUnitIds || [];
          if (ouIds.length === 0) {
            setBranchScope('tenant-wide');
            setSelectedBranchIds([]);
          } else {
            setBranchScope('specific');
            setSelectedBranchIds(ouIds);
          }

          const mappedItems: RecipeLineItemState[] = (rec.items || []).map((it, idx) => {
            const ingredientDefinitionId = it.ingredientDefinitionId || it.ingredientId || '';
            const itemCost = costData?.itemCosts?.find(
              (cost) => cost.ingredientDefinitionId === ingredientDefinitionId
            );
            const quantity = it.quantity || 1;
            const wastePercentage = itemCost?.wastePercentage ?? it.wastePercentage ?? 0;
            const yieldFactor = 1 - wastePercentage / 100;
            const selectedUnitCost = itemCost && quantity > 0 && yieldFactor > 0
              ? itemCost.totalCost * yieldFactor / quantity
              : it.unitCost || 0;

            return {
              id: it.id || `item-${Date.now()}-${idx}`,
              ingredientDefinitionId,
              ingredientName: it.ingredientName,
              quantity,
              unitCode: (it.unitCode as UnitCode) || 'kg',
              unitCost: selectedUnitCost,
              wastePercentage,
              notes: it.notes || '',
              displayOrder: idx,
            };
          });

          const mappedSubRecipes: RecipeSubRecipeLineState[] = (rec.subRecipes || []).map((sr, idx) => {
            const quantity = sr.quantity || 1;
            const subRecipeCost = costData?.subRecipeCosts?.find(
              (cost) => cost.subRecipeId === sr.subRecipeId
            );
            return {
              id: sr.id || `sub-${Date.now()}-${idx}`,
              subRecipeId: sr.subRecipeId,
              subRecipeName: sr.subRecipeName,
              quantity,
              unitCode: 'Porsiyon',
              costPerPortion: subRecipeCost && quantity > 0
                ? subRecipeCost.totalCost / quantity
                : sr.cost || 0,
              displayOrder: idx,
            };
          });

          setItems(mappedItems);
          setSubRecipes(mappedSubRecipes);

          setInitialData({
            outputType: rec.outputProductVariantId ? 'main_product' : rec.outputIngredientDefinitionId ? 'intermediate' : 'sub_recipe',
            selectedProductVariantId: rec.outputProductVariantId || '',
            selectedOutputIngredientDefId: rec.outputIngredientDefinitionId || '',
            name: rec.name || '',
            description: rec.description || '',
            portionSize: rec.portionSize || 1,
            portionUnit: rec.portionUnit || 'portion',
            selectedBranchIds: ouIds,
            items: mappedItems,
            subRecipes: mappedSubRecipes,
          });
        } else {
          setItems([]);
          setSubRecipes([]);
          setInitialData({
            outputType: 'main_product',
            selectedProductVariantId: '',
            selectedOutputIngredientDefId: '',
            name: '',
            description: '',
            portionSize: 1,
            portionUnit: 'portion',
            selectedBranchIds: [],
            items: [],
            subRecipes: [],
          });
        }
      } catch (err: any) {
        if (isMounted) {
          console.warn('Lookup veya reçete yüklenirken hata oluştu:', err);
          if (mode === 'edit') {
            const parsed = parseApiError(err, 'Reçete detayları yüklenemedi.');
            setError(parsed);
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initData();

    return () => {
      isMounted = false;
    };
  }, [mode, recipeId]);


  // ── 4. Unsaved Changes Guard & Memos ────────────────────────────────────
  // Unique parent products from lookup
  const parentProducts = useMemo(() => {
    const map = new Map<string, { id: string; name: string; variantCount: number }>();
    products.forEach((p) => {
      const pid = p.productId || p.id;
      const baseName = p.name.includes(' - ') ? p.name.split(' - ')[0] : p.name;
      const existing = map.get(pid);
      if (!existing) {
        map.set(pid, { id: pid, name: baseName, variantCount: 1 });
      } else {
        existing.variantCount += 1;
      }
    });
    return Array.from(map.values());
  }, [products]);

  // Variants belonging to the currently selected product
  const variantsForSelectedProduct = useMemo(() => {
    if (!selectedParentProductId) return [];
    return products.filter((p) => (p.productId || p.id) === selectedParentProductId);
  }, [products, selectedParentProductId]);

  const isDirty = useMemo(() => {
    if (!initialData) return false;
    return (
      name !== initialData.name ||
      description !== initialData.description ||
      portionSize !== initialData.portionSize ||
      portionUnit !== initialData.portionUnit ||
      selectedProductVariantId !== initialData.selectedProductVariantId ||
      selectedOutputIngredientDefId !== initialData.selectedOutputIngredientDefId ||
      selectedBranchIds.length !== initialData.selectedBranchIds?.length ||
      items.length !== initialData.items?.length ||
      subRecipes.length !== initialData.subRecipes?.length ||
      items.some((it, i) => it.ingredientDefinitionId !== initialData.items?.[i]?.ingredientDefinitionId || it.quantity !== initialData.items?.[i]?.quantity || it.wastePercentage !== initialData.items?.[i]?.wastePercentage) ||
      subRecipes.some((sr, i) => sr.subRecipeId !== initialData.subRecipes?.[i]?.subRecipeId || sr.quantity !== initialData.subRecipes?.[i]?.quantity)
    );
  }, [name, description, portionSize, portionUnit, selectedProductVariantId, selectedOutputIngredientDefId, selectedBranchIds, items, subRecipes, initialData]);

  useUnsavedChangesWarning(isDirty && !saving);

  // ── Output Change Handlers with Impact Confirmation ──────────────────────
  const requestOutputTypeChange = (newType: OutputType) => {
    if (newType === outputType) return;
    const hasConfiguredOutput = Boolean(
      selectedProductVariantId || selectedOutputIngredientDefId || (currentMode === 'edit' && initialData)
    );
    if (hasConfiguredOutput && (items.length > 0 || currentMode === 'edit')) {
      setPendingChange({
        type: 'outputType',
        targetOutputType: newType,
      });
      setIsOutputChangeConfirmOpen(true);
    } else {
      applyOutputTypeChange(newType);
    }
  };

  const applyOutputTypeChange = (newType: OutputType) => {
    setOutputType(newType);
    if (newType === 'main_product') {
      setSelectedOutputIngredientDefId('');
    } else if (newType === 'intermediate') {
      setSelectedParentProductId('');
      setSelectedProductVariantId('');
    } else {
      setSelectedParentProductId('');
      setSelectedProductVariantId('');
      setSelectedOutputIngredientDefId('');
    }
  };

  const handleSelectParentProduct = (newParentId: string) => {
    if (newParentId === selectedParentProductId) return;
    const matchingVariants = products.filter((p) => (p.productId || p.id) === newParentId);
    const targetVariantId = matchingVariants.length === 1 ? matchingVariants[0].id : '';

    if (currentMode === 'edit' && selectedProductVariantId && targetVariantId !== selectedProductVariantId) {
      setPendingChange({
        type: 'product',
        targetParentProductId: newParentId,
        targetProductVariantId: targetVariantId,
      });
      setIsOutputChangeConfirmOpen(true);
    } else {
      setSelectedParentProductId(newParentId);
      setSelectedProductVariantId(targetVariantId);
      if (matchingVariants.length === 1 && !name) {
        setName(`${matchingVariants[0].name} Reçetesi`);
      }
    }
  };

  const handleSelectVariant = (newVariantId: string) => {
    if (newVariantId === selectedProductVariantId) return;

    if (currentMode === 'edit' && selectedProductVariantId && newVariantId !== selectedProductVariantId) {
      setPendingChange({
        type: 'variant',
        targetProductVariantId: newVariantId,
      });
      setIsOutputChangeConfirmOpen(true);
    } else {
      setSelectedProductVariantId(newVariantId);
      const v = products.find((p) => p.id === newVariantId);
      if (v && !name) {
        setName(`${v.name} Reçetesi`);
      }
    }
  };

  const handleConfirmOutputChange = () => {
    if (!pendingChange) return;
    if (pendingChange.type === 'outputType' && pendingChange.targetOutputType) {
      applyOutputTypeChange(pendingChange.targetOutputType);
    } else if (pendingChange.type === 'product') {
      setSelectedParentProductId(pendingChange.targetParentProductId || '');
      setSelectedProductVariantId(pendingChange.targetProductVariantId || '');
      const v = products.find((p) => p.id === pendingChange.targetProductVariantId);
      if (v && !name) setName(`${v.name} Reçetesi`);
    } else if (pendingChange.type === 'variant' && pendingChange.targetProductVariantId) {
      setSelectedProductVariantId(pendingChange.targetProductVariantId);
      const v = products.find((p) => p.id === pendingChange.targetProductVariantId);
      if (v && !name) setName(`${v.name} Reçetesi`);
    } else if (pendingChange.type === 'intermediate') {
      setSelectedOutputIngredientDefId(pendingChange.targetIngredientDefId || '');
      const ingDef = ingredientDefs.find((d) => d.id === pendingChange.targetIngredientDefId);
      if (ingDef && !name) setName(`${ingDef.name} Reçetesi`);
    }
    setPendingChange(null);
    setIsOutputChangeConfirmOpen(false);
    setToast({
      message: 'Reçete çıktısı başarıyla güncellendi.',
      type: 'info',
    });
  };


  // ── 5. Drawer Handlers (Add / Edit Item & SubRecipe) ──────────────────────
  const handleOpenAddItemDrawer = () => {
    setEditingItem(null);
    setItemDrawerMode('create');
    setIsItemDrawerOpen(true);
  };

  const handleOpenEditItemDrawer = (itemToEdit: RecipeLineItemState) => {
    setEditingItem(itemToEdit);
    setItemDrawerMode('edit');
    setIsItemDrawerOpen(true);
  };

  const handleSaveItemFromDrawer = (savedItem: RecipeLineItemState) => {
    if (itemDrawerMode === 'create') {
      setItems((prev) => [...prev, { ...savedItem, displayOrder: prev.length }]);
      setToast({ message: `"${savedItem.ingredientName}" malzemesi eklendi.`, type: 'success' });
    } else {
      setItems((prev) => prev.map((it) => (it.id === savedItem.id ? savedItem : it)));
      setToast({ message: `"${savedItem.ingredientName}" malzemesi güncellendi.`, type: 'success' });
    }
  };

  const handleOpenAddSubRecipeDrawer = () => {
    setEditingSubRecipe(null);
    setSubRecipeDrawerMode('create');
    setIsSubRecipeDrawerOpen(true);
  };

  const handleOpenEditSubRecipeDrawer = (subToEdit: RecipeSubRecipeLineState) => {
    setEditingSubRecipe(subToEdit);
    setSubRecipeDrawerMode('edit');
    setIsSubRecipeDrawerOpen(true);
  };

  const handleSaveSubRecipeFromDrawer = (savedSub: RecipeSubRecipeLineState) => {
    if (subRecipeDrawerMode === 'create') {
      setSubRecipes((prev) => [...prev, { ...savedSub, displayOrder: prev.length }]);
      setToast({ message: `"${savedSub.subRecipeName}" alt reçetesi eklendi.`, type: 'success' });
    } else {
      setSubRecipes((prev) => prev.map((sr) => (sr.id === savedSub.id ? savedSub : sr)));
      setToast({ message: `"${savedSub.subRecipeName}" alt reçetesi güncellendi.`, type: 'success' });
    }
  };

  // ── 6. Delete & Undo Mechanisms ──────────────────────────────────────────
  const handleRestoreDeleted = (snapshot: DeletedRowSnapshot) => {
    if (snapshot.type === 'ingredient' && snapshot.item) {
      const restored = snapshot.item;
      setItems((prev) => {
        const next = [...prev];
        next.splice(snapshot.index, 0, restored);
        return next;
      });
      setToast({ message: `"${restored.ingredientName}" geri yüklendi.`, type: 'success' });
    } else if (snapshot.type === 'sub_recipe' && snapshot.subRecipe) {
      const restored = snapshot.subRecipe;
      setSubRecipes((prev) => {
        const next = [...prev];
        next.splice(snapshot.index, 0, restored);
        return next;
      });
      setToast({ message: `"${restored.subRecipeName}" geri yüklendi.`, type: 'success' });
    }
  };

  const handleDeleteItem = (index: number) => {
    const itemToDelete = items[index];
    if (!itemToDelete) return;

    const snapshot: DeletedRowSnapshot = { item: itemToDelete, index, type: 'ingredient' };
    setItems((prev) => prev.filter((_, i) => i !== index));

    setToast({
      message: `"${itemToDelete.ingredientName || 'Malzeme'}" satırı silindi.`,
      type: 'info',
      action: {
        label: 'Geri Al',
        onClick: () => handleRestoreDeleted(snapshot),
      },
    });
  };

  const handleDeleteSubRecipe = (index: number) => {
    const subToDelete = subRecipes[index];
    if (!subToDelete) return;

    const snapshot: DeletedRowSnapshot = { subRecipe: subToDelete, index, type: 'sub_recipe' };
    setSubRecipes((prev) => prev.filter((_, i) => i !== index));

    setToast({
      message: `"${subToDelete.subRecipeName || 'Alt Reçete'}" satırı silindi.`,
      type: 'info',
      action: {
        label: 'Geri Al',
        onClick: () => handleRestoreDeleted(snapshot),
      },
    });
  };

  // ── 7. Reordering (Move Up / Down) ────────────────────────────────────────
  const handleMoveItem = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;

    setItems((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next.map((it, idx) => ({ ...it, displayOrder: idx }));
    });
  };

  const handleMoveSubRecipe = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= subRecipes.length) return;

    setSubRecipes((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next.map((sr, idx) => ({ ...sr, displayOrder: idx }));
    });
  };

  // ── 8. Live Cost Calculations ────────────────────────────────────────────
  const totalIngredientsCost = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = Number(it.quantity) || 0;
      const c = Number(it.unitCost) || 0;
      const w = Number(it.wastePercentage) || 0;
      return acc + calculateRecipeLineTotal(q, c, w);
    }, 0);
  }, [items]);

  const totalSubRecipesCost = useMemo(() => {
    return subRecipes.reduce(
      (acc, sr) => acc + (Number(sr.quantity) || 0) * (Number(sr.costPerPortion) || 0),
      0
    );
  }, [subRecipes]);

  const totalRawCost = useMemo(() => {
    return totalIngredientsCost + totalSubRecipesCost;
  }, [totalIngredientsCost, totalSubRecipesCost]);

  const costPerPortion = useMemo(() => {
    if (!portionSize || portionSize <= 0) return 0;
    return totalRawCost / portionSize;
  }, [totalRawCost, portionSize]);

  // Target Selling Price and Potential Margin (x3 reference standard)
  const selectedVariant = useMemo(() => {
    return products.find((p) => p.id === selectedProductVariantId);
  }, [products, selectedProductVariantId]);

  const targetSalePrice = useMemo(() => {
    if (selectedVariant && selectedVariant.price && selectedVariant.price > 0) {
      return selectedVariant.price;
    }
    return costPerPortion * 3;
  }, [selectedVariant, costPerPortion]);

  const potentialMargin = useMemo(() => {
    if (targetSalePrice <= 0) return 0;
    const margin = ((targetSalePrice - costPerPortion) / targetSalePrice) * 100;
    return Math.max(0, Math.min(100, margin));
  }, [targetSalePrice, costPerPortion]);


  // Cost Distribution Breakdown (Ingredients vs Sub-recipes)
  const costDistribution = useMemo(() => {
    if (totalRawCost <= 0) return [];
    const ingContrib = items
      .filter((it) => it.ingredientDefinitionId)
      .map((it) => {
        const q = Number(it.quantity) || 0;
        const c = Number(it.unitCost) || 0;
        const w = Number(it.wastePercentage) || 0;
        const tot = calculateRecipeLineTotal(q, c, w);
        return {
          name: it.ingredientName || 'Malzeme',
          type: 'ingredient',
          total: tot,
          percentage: Number(((tot / totalRawCost) * 100).toFixed(1)),
        };
      });

    const subContrib = subRecipes
      .filter((sr) => sr.subRecipeId)
      .map((sr) => {
        const tot = (Number(sr.quantity) || 0) * (Number(sr.costPerPortion) || 0);
        return {
          name: sr.subRecipeName || 'Alt Reçete',
          type: 'sub_recipe',
          total: tot,
          percentage: Number(((tot / totalRawCost) * 100).toFixed(1)),
        };
      });

    return [...ingContrib, ...subContrib].sort((a, b) => b.total - a.total);
  }, [items, subRecipes, totalRawCost]);

  // ── 9. Branch Scope Handlers ─────────────────────────────────────────────
  const toggleBranchSelection = (branchId: string) => {
    setSelectedBranchIds((prev) =>
      prev.includes(branchId) ? prev.filter((id) => id !== branchId) : [...prev, branchId]
    );
  };

  const selectAllBranches = () => {
    setSelectedBranchIds(branches.map((b) => b.id));
  };

  const clearBranchSelection = () => {
    setSelectedBranchIds([]);
  };

  // ── 10. Version History Fetcher ──────────────────────────────────────────
  const handleFetchVersions = async () => {
    if (!currentRecipeId) return;
    setLoadingVersions(true);
    setVersionHistoryError(null);
    try {
      const vers = await recipeService.getVersions(currentRecipeId);
      setVersionHistory(vers || []);
      if (vers && vers.length > 0) {
        const maxVer = Math.max(...vers.map((v) => v.versionNumber));
        setCurrentVersionNumber(maxVer);
      }
      if (vers && vers.length >= 2) {
        setSelectedFromVersion(vers[vers.length - 1].versionNumber);
        setSelectedToVersion(vers[0].versionNumber);
      } else if (vers && vers.length === 1) {
        setSelectedFromVersion(vers[0].versionNumber);
        setSelectedToVersion(vers[0].versionNumber);
      }
    } catch (err: any) {
      const parsed = parseApiError(err, 'Versiyon geçmişi alınamadı.');
      setVersionHistoryError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoadingVersions(false);
    }
  };


  // ── 11. Standalone Cost Refresh ──────────────────────────────────────────
  const handleRefreshCostOnly = async () => {
    if (!currentRecipeId) return;
    setLoadingCost(true);
    setCostError(null);
    try {
      const costData = await recipeService.calculateCost(currentRecipeId);
      setBackendCost(costData);
      setCostCalculatedAt(new Date());
      setToast({ message: 'Reçete maliyet verileri güncellendi.', type: 'success' });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Maliyet hesaplanırken hata oluştu.');
      setCostError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoadingCost(false);
    }
  };

  // Local fallback cost items for real-time draft previews
  const localCostItemsFallback = useMemo<LocalCostItem[]>(() => {
    const ingItems: LocalCostItem[] = items.map((it) => {
      const q = Number(it.quantity) || 0;
      const c = Number(it.unitCost) || 0;
      const w = Number(it.wastePercentage) || 0;
      return {
        id: it.id,
        name: it.ingredientName || 'Malzeme',
        quantity: q,
        unitCode: it.unitCode,
        unitCost: c,
        wastePercentage: w,
        totalCost: calculateRecipeLineTotal(q, c, w),
        type: 'ingredient',
      };
    });

    const subItems: LocalCostItem[] = subRecipes.map((sr) => {
      const q = Number(sr.quantity) || 0;
      const c = Number(sr.costPerPortion) || 0;
      return {
        id: sr.id,
        name: sr.subRecipeName || 'Alt Reçete',
        quantity: q,
        unitCode: 'Porsiyon',
        unitCost: c,
        wastePercentage: 0,
        totalCost: q * c,
        type: 'sub_recipe',
      };
    });

    return [...ingItems, ...subItems];
  }, [items, subRecipes]);

  // ── 12. Safe Status (Activate / Deactivate) Action ───────────────────────
  const handleToggleStatus = async () => {
    if (!currentRecipeId) return;
    setIsStatusUpdating(true);
    try {
      if (isActive) {
        await recipeService.deactivate(currentRecipeId);
        setIsActive(false);
        setToast({ message: 'Reçete başarıyla pasife alındı.', type: 'info' });
      } else {
        await recipeService.activate(currentRecipeId);
        setIsActive(true);
        setToast({ message: 'Reçete başarıyla aktif edildi.', type: 'success' });
      }
    } catch (err: any) {
      const parsed = parseApiError(err, 'Reçete durumu güncellenirken hata oluştu.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setIsStatusUpdating(false);
      setIsStatusConfirmOpen(false);
    }
  };

  // ── 13. Quick Actions ────────────────────────────────────────────────────
  const handleApplyPortionScale = () => {
    if (!portionMultiplier || portionMultiplier <= 0) return;
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        quantity: Number((it.quantity * portionMultiplier).toFixed(3)),
      }))
    );
    setSubRecipes((prev) =>
      prev.map((sr) => ({
        ...sr,
        quantity: Number((sr.quantity * portionMultiplier).toFixed(3)),
      }))
    );
    setPortionSize((prev) => Number((prev * portionMultiplier).toFixed(2)));
    setIsPortionModalOpen(false);
    setToast({
      message: `Reçete miktarları ${portionMultiplier}x çarpanı ile başarıyla ölçeklendi.`,
      type: 'success',
    });
  };

  const handleDuplicateRecipe = () => {
    setCurrentMode('create');
    setCurrentRecipeId(undefined);
    setName((prev) => (prev ? (prev.includes('(Kopya)') ? prev : `${prev} (Kopya)`) : 'Yeni Reçete (Kopya)'));
    setToast({
      message: 'Reçete yeni oluşturma moduna geçirildi. Kaydettiğinizde yeni bir reçete olarak kaydedilecektir.',
      type: 'info',
    });
  };

  const handleDeleteRecipe = async () => {
    if (!currentRecipeId) return;
    try {
      await recipeService.delete(currentRecipeId);
      setToast({ message: 'Reçete başarıyla silindi.', type: 'success' });
      setTimeout(() => navigate({ to: '/recipes' }), 500);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Reçete silinirken bir hata oluştu.');
      setToast({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    }
  };

  // ── 14. Form Validation & Submission ─────────────────────────────────────
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!name.trim()) {
      errors.name = 'Reçete adı zorunludur.';
    }

    if (outputType === 'main_product' && !selectedProductVariantId) {
      errors.productId = 'Lütfen reçetenin ait olduğu ürün varyantını seçin.';
    }

    if (outputType === 'intermediate' && !selectedOutputIngredientDefId) {
      errors.outputIngredientId = 'Lütfen üretilecek ara ürün hammadde tanımını seçin.';
    }

    if (!portionSize || portionSize <= 0) {
      errors.portionSize = 'Porsiyon sayısı 0\'dan büyük bir değer olmalıdır.';
    }

    if (!portionUnit) {
      errors.portionUnit = 'Porsiyon birimi zorunludur.';
    }

    if (branchScope === 'specific' && selectedBranchIds.length === 0) {
      errors.branchScope = 'Özel şube kapsamı seçildiğinde en az 1 şube belirlemelisiniz.';
    }

    if (items.length === 0 && subRecipes.length === 0) {
      errors.items = 'Reçeteye en az bir malzeme veya alt reçete satırı eklemelisiniz.';
    }

    // Check duplicate ingredients
    const seenIngs = new Set<string>();
    items.forEach((it, idx) => {
      if (!it.ingredientDefinitionId) {
        errors[`item_${idx}_ing`] = 'Lütfen bir malzeme seçin.';
      } else if (seenIngs.has(it.ingredientDefinitionId)) {
        errors[`item_${idx}_ing`] = 'Mükerrer malzeme satırı tespit edildi.';
      } else {
        seenIngs.add(it.ingredientDefinitionId);
      }

      if (!it.quantity || it.quantity <= 0) {
        errors[`item_${idx}_qty`] = 'Miktar 0\'dan büyük olmalıdır.';
      }
    });

    // Check duplicate sub-recipes
    const seenSubs = new Set<string>();
    subRecipes.forEach((sr, idx) => {
      if (!sr.subRecipeId) {
        errors[`sub_${idx}_rec`] = 'Lütfen bir alt reçete seçin.';
      } else if (seenSubs.has(sr.subRecipeId)) {
        errors[`sub_${idx}_rec`] = 'Mükerrer alt reçete satırı tespit edildi.';
      } else if (currentRecipeId && sr.subRecipeId === currentRecipeId) {
        errors[`sub_${idx}_rec`] = 'Döngüsel reçete referansı: Bir reçete kendi kendisini içeremez.';
      } else {
        seenSubs.add(sr.subRecipeId);
      }

      if (!sr.quantity || sr.quantity <= 0) {
        errors[`sub_${idx}_qty`] = 'Miktar 0\'dan büyük olmalıdır.';
      }
    });

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      setToast({
        message: 'Lütfen formdaki zorunlu alanları ve satır hatalarını giderin.',
        type: 'error',
      });
      return;
    }

    setSaving(true);
    setError(null);

    const mappedItemDtos: CreateRecipeItemDto[] = items
      .filter((it) => it.ingredientDefinitionId)
      .map((it, idx) => ({
        ingredientDefinitionId: it.ingredientDefinitionId,
        quantity: Number(it.quantity),
        unitCode: it.unitCode,
        wastePercentage: Number(it.wastePercentage) || 0,
        notes: it.notes,
        displayOrder: idx,
      }));

    const mappedSubRecipeDtos: CreateRecipeSubRecipeDto[] = subRecipes
      .filter((sr) => sr.subRecipeId)
      .map((sr, idx) => ({
        subRecipeId: sr.subRecipeId,
        quantity: Number(sr.quantity),
        notes: sr.notes,
        displayOrder: idx,
      }));

    try {
      if (currentMode === 'create') {
        const createPayload: CreateRecipeDto = {
          name: name.trim(),
          description: description.trim(),
          portionSize: Number(portionSize),
          portionUnit: String(portionUnit),
          outputProductVariantId: outputType === 'main_product' ? selectedProductVariantId : null,
          outputIngredientDefinitionId: outputType === 'intermediate' ? selectedOutputIngredientDefId : null,
          organizationUnitIds: branchScope === 'tenant-wide' ? [] : selectedBranchIds,
          items: mappedItemDtos,
          subRecipes: mappedSubRecipeDtos,
        };

        await recipeService.create(createPayload);
        setToast({ message: 'Reçete başarıyla oluşturuldu.', type: 'success' });
      } else if (currentMode === 'edit' && currentRecipeId) {
        const updatePayload: UpdateRecipeDto = {
          name: name.trim(),
          description: description.trim(),
          portionSize: Number(portionSize),
          portionUnit: String(portionUnit),
          outputIngredientDefinitionId: outputType === 'intermediate' ? selectedOutputIngredientDefId : null,
          items: mappedItemDtos,
          subRecipes: mappedSubRecipeDtos,
        };

        await recipeService.update(currentRecipeId, updatePayload);

        // Şube kapsamı güncellenmesi gerekiyorsa
        if (branchScope === 'tenant-wide' || selectedBranchIds.length > 0) {
          await recipeService.setOrganizationUnits(
            currentRecipeId,
            branchScope === 'tenant-wide' ? [] : selectedBranchIds
          );
        }

        setToast({ message: 'Reçete başarıyla güncellendi.', type: 'success' });
      }

      setTimeout(() => {
        navigate({ to: '/recipes' });
      }, 600);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Reçete kaydedilirken sunucu hatası oluştu.');
      setError(parsed);

      // Server validation errors are mapped to form fields without losing form data
      if (parsed.validationErrors && parsed.validationErrors.length > 0) {
        const fieldErrors: Record<string, string> = {};
        parsed.validationErrors.forEach((ve) => {
          const msg = ve.message;
          ve.members?.forEach((member) => {
            const lower = member.charAt(0).toLowerCase() + member.slice(1);
            fieldErrors[lower] = msg;
            if (lower === 'outputProductVariantId' || lower === 'productVariantId') {
              fieldErrors.productId = msg;
            }
            if (lower === 'outputIngredientDefinitionId') {
              fieldErrors.outputIngredientId = msg;
            }
          });
        });
        setFormErrors((prev) => ({ ...prev, ...fieldErrors }));
      }

      setToast({
        message: `${parsed.title}: ${parsed.message}`,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };


  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* ── TOP HEADER / ACTION BAR ───────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate({ to: '/recipes' })}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer shadow-2xs"
            title={l('GoBack', 'Geri Dön')}
          >
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {currentMode === 'create' ? 'Yeni Reçete Oluştur' : 'Reçete Düzenle'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="size-3" />
                {currentMode === 'create' ? 'Yeni Taslak' : `Versiyon v${currentVersionNumber}`}
              </span>

              {/* Aktif / Pasif Canlı Rozeti */}
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                {isActive ? 'Aktif' : 'Pasif'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentRecipeId ? `Reçete ID: ${currentRecipeId}` : 'İçerik, malzeme ve alt reçete satırları'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {currentMode === 'edit' && (
            <>
              {/* Güvenli Aktif/Pasif Değiştirme Butonu */}
              <button
                type="button"
                onClick={() => setIsStatusConfirmOpen(true)}
                disabled={isStatusUpdating}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}
                title={isActive ? 'Reçeteyi pasife al' : 'Reçeteyi aktif et'}
              >
                <Power className="size-4" />
                <span>{isStatusUpdating ? 'Güncelleniyor...' : isActive ? 'Pasife Al' : 'Aktif Et'}</span>
              </button>

              {/* Ürün Maliyetini Güncelle Butonu (Ayrı Güvenli Aksiyon) */}
              {outputType === 'main_product' && selectedProductVariantId && (
                <button
                  type="button"
                  onClick={() => setIsProductCostSyncOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-all cursor-pointer border border-blue-200"
                  title={l('WriteCalculatedRecipeCostToMainProduct', 'Hesaplanan reçete maliyetini ana menü ürününe yaz')}
                >
                  <DollarSign className="size-4" />
                  <span>{l('UpdateProductCost', 'Ürün Maliyetini Güncelle')}</span>
                </button>
              )}


              <button
                type="button"
                onClick={() => {
                  setActiveMainTab('versions');
                  handleFetchVersions();
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border ${
                  activeMainTab === 'versions'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/20'
                    : 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200'
                }`}
              >
                <History className="size-4" />
                <span>{l('VersionHistory', 'Sürüm Geçmişi')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => navigate({ to: '/recipes' })}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
          >
            <Save className="size-4" />
            <span>{saving ? 'Kaydediliyor...' : 'Kaydet'}</span>
          </button>
        </div>
      </div>

      {/* ── SEKMELER (EDITOR vs SÜRÜM GEÇMİŞİ & KARŞILAŞTIRMA) ──────────────── */}
      {currentMode === 'edit' && (
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveMainTab('editor')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeMainTab === 'editor'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ChefHat className="size-4" />
            <span>{l('RecipeEditor', 'Reçete Düzenleyici')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMainTab('versions');
              handleFetchVersions();
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeMainTab === 'versions'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="size-4" />
            <span>{l('VersionHistoryAndComparison', 'Sürüm Geçmişi & Karşılaştırma')}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                activeMainTab === 'versions'
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              v{currentVersionNumber}
            </span>
          </button>
        </div>
      )}

      {/* ── MAIN CONTENT (EDITOR TAB OR VERSIONS TAB) ─────────────────────── */}
      {activeMainTab === 'editor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SOL KOLON: Form ve Satırlar (8/12) */}
        <div className="lg:col-span-8 space-y-6">
          {/* KART 1: GENEL BİLGİLER */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <ChefHat className="size-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Genel Bilgiler</h2>
            </div>

            {/* Çıktı Türü Segmented Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Reçete Çıktı Türü
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => requestOutputTypeChange('main_product')}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    outputType === 'main_product'
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-1 ring-emerald-500'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-bold text-sm">{l('MainProduct', 'Ana Ürün')}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{l('MenuProductOfferedForSale', 'Satışa sunulan menü ürünü')}</p>
                </button>

                <button
                  type="button"
                  onClick={() => requestOutputTypeChange('intermediate')}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    outputType === 'intermediate'
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-1 ring-emerald-500'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-bold text-sm">{l('IntermediateSemiFinished', 'Ara Ürün / Yarı Mamul')}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{l('IngredientProductionAddedToStock', 'Stoğa giren hammadde üretimi')}</p>
                </button>

                <button
                  type="button"
                  onClick={() => requestOutputTypeChange('sub_recipe')}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    outputType === 'sub_recipe'
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-950 ring-1 ring-emerald-500'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-bold text-sm">{l('SubRecipeBundle', 'Alt Reçete (Demet)')}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{l('UsedOnlyInRecipes', 'Yalnızca reçetelerde kullanılır')}</p>
                </button>
              </div>
            </div>

            {/* Reçete Adı & Ürün / Varyant Seçimi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Reçete Adı <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={l('ExampleRecipeName', 'Örn: Dana Antrikot Izgara Reçetesi')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 ${
                    formErrors.name ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200 focus:ring-emerald-500'
                  }`}
                />
                {formErrors.name && <p className="text-xs text-red-500">{formErrors.name}</p>}
              </div>

              {/* Çıktı Seçicisi: Backend Dönüşümü 17 Ağustos 2026 - Ürün ve Varyant Seçimi */}
              {outputType === 'main_product' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      İlişkili Ürün <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={selectedParentProductId}
                      onChange={(e) => handleSelectParentProduct(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 cursor-pointer ${
                        formErrors.productId ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200 focus:ring-emerald-500'
                      }`}
                    >
                      <option value="">{l('ChooseProduct', '-- Ürün Seçiniz --')}</option>
                      {parentProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.variantCount > 1 ? `(${p.variantCount} Varyant)` : ''}
                        </option>
                      ))}
                    </select>
                    {formErrors.productId && <p className="text-xs text-red-500">{formErrors.productId}</p>}
                  </div>

                  {/* Varyant Seçimi & Tek Varyant Özeti */}
                  {selectedParentProductId && (
                    <>
                      {variantsForSelectedProduct.length === 1 ? (
                        <div className="p-3 rounded-xl border border-emerald-100 bg-emerald-50/50 flex items-center justify-between text-xs text-emerald-900">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span className="font-semibold">
                              Tek Varyant: {variantsForSelectedProduct[0].name} ({variantsForSelectedProduct[0].code})
                            </span>
                          </div>
                          <span className="font-bold text-emerald-700 font-mono">
                            {variantsForSelectedProduct[0].price} TL
                          </span>
                        </div>
                      ) : variantsForSelectedProduct.length > 1 ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                            Ürün Varyantı <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={selectedProductVariantId}
                            onChange={(e) => handleSelectVariant(e.target.value)}
                            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 cursor-pointer ${
                              formErrors.productId ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200 focus:ring-emerald-500'
                            }`}
                          >
                            <option value="">{l('ChooseVariant', '-- Varyant Seçiniz --')}</option>
                            {variantsForSelectedProduct.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} ({v.code}) - {v.price} TL
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              )}

              {outputType === 'intermediate' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Üretilecek Ara Ürün <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedOutputIngredientDefId}
                    onChange={(e) => {
                      const newId = e.target.value;
                      if (mode === 'edit' && selectedOutputIngredientDefId && newId !== selectedOutputIngredientDefId) {
                        setPendingChange({
                          type: 'intermediate',
                          targetIngredientDefId: newId,
                        });
                        setIsOutputChangeConfirmOpen(true);
                      } else {
                        setSelectedOutputIngredientDefId(newId);
                        const ingDef = ingredientDefs.find((d) => d.id === newId);
                        if (ingDef && !name) setName(`${ingDef.name} Reçetesi`);
                      }
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 cursor-pointer ${
                      formErrors.outputIngredientId ? 'border-red-300 ring-2 ring-red-100' : 'border-slate-200 focus:ring-emerald-500'
                    }`}
                  >
                    <option value="">{l('SelectIntermediateOrIngredient', '-- Ara Ürün / Hammadde Seçiniz --')}</option>
                    {ingredientDefs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.baseUnitCode})
                      </option>
                    ))}
                  </select>
                  {formErrors.outputIngredientId && <p className="text-xs text-red-500">{formErrors.outputIngredientId}</p>}
                </div>
              )}

              {outputType === 'sub_recipe' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Kategori / Tür
                  </label>
                  <input
                    type="text"
                    disabled
                    value="Alt Reçete (Phantom / Demet)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500"
                  />
                </div>
              )}
            </div>


            {/* Porsiyon Bilgileri (Ortak UNIT_OPTIONS'tan) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Porsiyon Sayısı (Referans) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={portionSize}
                    onChange={(e) => setPortionSize(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <Scale className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Porsiyon Birimi <span className="text-red-500">*</span>
                </label>
                <UnitSelect
                  value={portionUnit}
                  onChange={(val) => setPortionUnit(val as UnitCode)}
                />
              </div>
            </div>

            {/* ŞUBE KAPSAMI KARTI & CHIP GÖRÜNÜMÜ */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 text-slate-500" />
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Şube Kapsamı
                  </label>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      branchScope === 'tenant-wide'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : selectedBranchIds.length > 0
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {branchScope === 'tenant-wide'
                      ? 'Tüm Şubelerde Geçerli'
                      : `${selectedBranchIds.length} Şube Seçili`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsBranchScopeDrawerOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer self-start sm:self-auto"
                >
                  <Edit2 className="size-3.5" />
                  <span>{l('EditScope', 'Kapsamı Düzenle')}</span>
                </button>
              </div>

              {/* Kapsam Gösterim Alanı */}
              {branchScope === 'tenant-wide' ? (
                <div className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/40 flex items-start gap-3 text-xs text-blue-900">
                  <Globe className="size-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">{l('CentralRecipeTenantWide', 'Merkezi Reçete (Tenant Geneli)')}</p>
                    <p className="text-blue-700 text-[11px] leading-relaxed">
                      Reçete restoran zincirinizdeki mevcut tüm şubelerde ve yeni açılacak şubelerde otomatik olarak geçerlidir.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedBranchIds.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-amber-200 bg-amber-50/40 text-center space-y-2">
                      <p className="text-xs text-amber-800 font-medium">
                        Özel şube kapsamı seçildi ancak henüz hiçbir şube atanmadı.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsBranchScopeDrawerOpen(true)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 transition-colors cursor-pointer"
                      >
                        + Şube Seçimi Yap
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedBranchIds.map((id) => {
                        const b = branches.find((ou) => ou.id === id);
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-900 text-xs font-semibold border border-blue-200 shadow-2xs group"
                          >
                            <Building2 className="size-3.5 text-blue-600" />
                            <span>{b?.displayName || `Şube (${id.slice(0, 8)})`}</span>
                            <button
                              type="button"
                              onClick={() => setSelectedBranchIds((prev) => prev.filter((ouId) => ouId !== id))}
                              className="p-0.5 rounded-md hover:bg-blue-200 text-blue-700 transition-colors cursor-pointer"
                              title={l('RemoveBranchFromScope', 'Şubeyi kapsamdan çıkar')}
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {formErrors.branchScope && <p className="text-xs text-red-500">{formErrors.branchScope}</p>}
                </div>
              )}
            </div>
          </div>

          {/* KART 2: REÇETE SATIRLARI (DRAWER ENTEGRASYONLU GELİŞMİŞ EDİTÖR) */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <Layers className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">{l('RecipeLines', 'Reçete Satırları')}</h2>
                  <p className="text-xs text-slate-500">
                    Toplam {items.length} malzeme, {subRecipes.length} alt reçete kalemi
                  </p>
                </div>
              </div>

              {/* Drawer Açıcı Butonlar */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenAddItemDrawer}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer border border-emerald-200"
                >
                  <Plus className="size-4" />
                  <span>Malzeme Ekle</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddSubRecipeDrawer}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer border border-indigo-200"
                >
                  <GitBranch className="size-4" />
                  <span>{l('AddSubRecipe', 'Alt Reçete Ekle')}</span>
                </button>
              </div>
            </div>

            {/* Satır Doğrulama Hata Uyarısı */}
            {formErrors.items && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formErrors.items}</span>
              </div>
            )}

            {/* BİRLEŞİK SATIR TABLOSU */}
            {items.length === 0 && subRecipes.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 space-y-3">
                <Layers className="size-8 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">{l('NoLinesInRecipeYet', 'Reçetede henüz satır bulunmuyor')}</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Reçetenizin maliyetini oluşturmak için yukarıdaki <strong>"Malzeme Ekle"</strong> veya <strong>{l('AddSubRecipe', '"Alt Reçete Ekle"')}</strong> butonlarını kullanın.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-3 w-12 text-center">{l('SortOrderLabel', 'Sıra')}</th>
                      <th className="p-3 w-28">{l('TypeLabel', 'Tür')}</th>
                      <th className="p-3">{l('MaterialOrSubRecipe', 'Malzeme / Alt Reçete')}</th>
                      <th className="p-3 text-right">Miktar & Birim</th>
                      <th className="p-3 text-center">Fire (%)</th>
                      <th className="p-3 text-right">Birim Maliyet</th>
                      <th className="p-3 text-right">Toplam Maliyet</th>
                      <th className="p-3 w-24 text-center">{l('TransactionsLabel', 'İşlemler')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {/* 1. HAMMADDE SATIRLARI */}
                    {items.map((item, idx) => {
                      const q = Number(item.quantity) || 0;
                      const c = Number(item.unitCost) || 0;
                      const w = Number(item.wastePercentage) || 0;
                      const lineTotal = q * c * (1 + w / 100);
                      const hasRowError = formErrors[`item_${idx}_ing`] || formErrors[`item_${idx}_qty`];

                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            hasRowError ? 'bg-red-50/40' : ''
                          }`}
                        >
                          {/* Sıralama */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveItem(idx, 'up')}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title={l('MoveUp', 'Yukarı Taşı')}
                              >
                                <ChevronUp className="size-3.5" />
                              </button>
                              <span className="font-bold text-slate-500 text-[11px] min-w-[14px]">
                                {idx + 1}
                              </span>
                              <button
                                type="button"
                                disabled={idx === items.length - 1}
                                onClick={() => handleMoveItem(idx, 'down')}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title={l('MoveDown', 'Aşağı Taşı')}
                              >
                                <ChevronDown className="size-3.5" />
                              </button>
                            </div>
                          </td>

                          {/* Tür */}
                          <td className="p-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Hammadde
                            </span>
                          </td>

                          {/* İsim & Notlar */}
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {item.ingredientName || 'Malzeme Seçilmedi'}
                            </div>
                            {item.notes && (
                              <div className="text-[11px] text-slate-500 italic mt-0.5">
                                {item.notes}
                              </div>
                            )}
                            {hasRowError && (
                              <div className="text-[11px] text-red-600 font-bold mt-0.5">
                                {formErrors[`item_${idx}_ing`] || formErrors[`item_${idx}_qty`]}
                              </div>
                            )}
                          </td>

                          {/* Miktar & Birim */}
                          <td className="p-3 text-right font-semibold text-slate-800">
                            {item.quantity} {getUnitLabel(item.unitCode)}
                          </td>

                          {/* Fire Oranı */}
                          <td className="p-3 text-center">
                            {item.wastePercentage && item.wastePercentage > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                %{item.wastePercentage}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono">%0</span>
                            )}
                          </td>

                          {/* Birim Maliyet */}
                          <td className="p-3 text-right font-mono text-slate-600">
                            ₺{Number(item.unitCost || 0).toFixed(2)}
                          </td>

                          {/* Toplam Maliyet */}
                          <td className="p-3 text-right font-mono font-bold text-emerald-700">
                            ₺{lineTotal.toFixed(2)}
                          </td>

                          {/* İşlemler */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditItemDrawer(item)}
                                className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                title={l('EditMaterial', 'Malzemeyi Düzenle')}
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(idx)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title="Malzemeyi Sil"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* 2. ALT REÇETE SATIRLARI */}
                    {subRecipes.map((sub, idx) => {
                      const subTotal = (Number(sub.quantity) || 0) * (Number(sub.costPerPortion) || 0);
                      const hasRowError = formErrors[`sub_${idx}_rec`] || formErrors[`sub_${idx}_qty`];

                      return (
                        <tr
                          key={sub.id}
                          className={`hover:bg-indigo-50/40 transition-colors ${
                            hasRowError ? 'bg-red-50/40' : ''
                          }`}
                        >
                          {/* Sıralama */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSubRecipe(idx, 'up')}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title={l('MoveUp', 'Yukarı Taşı')}
                              >
                                <ChevronUp className="size-3.5" />
                              </button>
                              <span className="font-bold text-slate-500 text-[11px] min-w-[14px]">
                                {idx + 1}
                              </span>
                              <button
                                type="button"
                                disabled={idx === subRecipes.length - 1}
                                onClick={() => handleMoveSubRecipe(idx, 'down')}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                                title={l('MoveDown', 'Aşağı Taşı')}
                              >
                                <ChevronDown className="size-3.5" />
                              </button>
                            </div>
                          </td>

                          {/* Tür */}
                          <td className="p-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <GitBranch className="size-3" />
                              Alt Reçete
                            </span>
                          </td>

                          {/* İsim & Notlar */}
                          <td className="p-3">
                            <div className="font-semibold text-indigo-950">
                              {sub.subRecipeName || 'Alt Reçete Seçilmedi'}
                            </div>
                            {sub.notes && (
                              <div className="text-[11px] text-slate-500 italic mt-0.5">
                                {sub.notes}
                              </div>
                            )}
                            {hasRowError && (
                              <div className="text-[11px] text-red-600 font-bold mt-0.5">
                                {formErrors[`sub_${idx}_rec`] || formErrors[`sub_${idx}_qty`]}
                              </div>
                            )}
                          </td>

                          {/* Miktar & Birim */}
                          <td className="p-3 text-right font-semibold text-slate-800">
                            {sub.quantity} Porsiyon
                          </td>

                          {/* Fire Oranı (Alt reçeteler için geçerli değil) */}
                          <td className="p-3 text-center text-slate-400 font-mono">-</td>

                          {/* Porsiyon Maliyeti */}
                          <td className="p-3 text-right font-mono text-slate-600">
                            ₺{Number(sub.costPerPortion || 0).toFixed(2)}
                          </td>

                          {/* Toplam Maliyet */}
                          <td className="p-3 text-right font-mono font-bold text-indigo-700">
                            ₺{subTotal.toFixed(2)}
                          </td>

                          {/* İşlemler */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditSubRecipeDrawer(sub)}
                                className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                title={l('EditSubRecipe', 'Alt Reçeteyi Düzenle')}
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubRecipe(idx)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                title={l('DeleteSubRecipe', 'Alt Reçeteyi Sil')}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tablo Altı Toplam Bilgisi */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
              <div className="flex items-center gap-3">
                <span>Hammadde: <strong className="text-slate-800">₺{totalIngredientsCost.toFixed(2)}</strong></span>
                <span>•</span>
                <span>Alt Reçete: <strong className="text-slate-800">₺{totalSubRecipesCost.toFixed(2)}</strong></span>
              </div>
              <div className="text-sm font-bold text-slate-900">
                ARA TOPLAM: <span className="text-emerald-700 font-mono">₺{totalRawCost.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* KART 3: HAZIRLIK NOTLARI */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h2 className="text-base font-bold text-slate-900">{l('PrepNotesAndDescription', 'Hazırlık Notları & Açıklama')}</h2>
            <textarea
              rows={4}
              placeholder={l('PrepAndPresentationStepsPlaceholder', 'Hazırlık ve sunum aşamalarını, pişirme sürelerini buraya girebilirsiniz...')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-y"
            />
          </div>
        </div>

        {/* SAĞ KOLON: Sabit Maliyet Özeti & Hızlı İşlemler (4/12) */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-6">
          {/* MALİYET ÖZETİ BİLEŞENİ (STANDALONE REFRESH & ANALYTICS) */}
          <RecipeCostSummaryCard
            costData={backendCost}
            localItemsFallback={localCostItemsFallback}
            salePrice={selectedVariant?.price ?? null}
            branchName={
              branchScope === 'specific' && selectedBranchIds.length === 1
                ? branches.find((b) => b.id === selectedBranchIds[0])?.displayName
                : undefined
            }
            portionSize={portionSize}
            portionUnit={portionUnit}
            loading={loadingCost}
            error={costError}
            calculatedAt={costCalculatedAt}
            onRefresh={currentMode === 'edit' && currentRecipeId ? handleRefreshCostOnly : undefined}
            recipeId={currentRecipeId}
          />



          {/* BİRİNCİL KAYDET BUTONU */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="w-full py-3.5 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
            >
              <Save className="size-4" />
              <span>{saving ? 'Kaydediliyor...' : currentMode === 'create' ? 'Reçeteyi Kaydet' : 'Reçeteyi Güncelle'}</span>
            </button>
          </div>

          {/* HIZLI İŞLEMLER KARTI */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
              Hızlı İşlemler
            </h3>

            <button
              type="button"
              onClick={() => setIsPortionModalOpen(true)}
              className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Scale className="size-4" />
              </div>
              <span>{l('ChangePortioning', 'Porsiyonlamayı Değiştir')}</span>
            </button>

            <button
              type="button"
              onClick={handleDuplicateRecipe}
              className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <div className="p-1.5 rounded-lg bg-sky-50 text-sky-600">
                <Copy className="size-4" />
              </div>
              <span>{l('Duplicate', 'Benzerini Oluştur')}</span>
            </button>

            {currentMode === 'edit' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMainTab('versions');
                    handleFetchVersions();
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                    <History className="size-4" />
                  </div>
                  <span>Sürüm Geçmişi & Karşılaştırma (v{currentVersionNumber})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDeleteDialogOpen(true)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <div className="p-1.5 rounded-lg bg-red-50 text-red-600">
                    <Trash2 className="size-4" />
                  </div>
                  <span>{l('DeleteRecipe', 'Reçeteyi Sil')}</span>
                </button>
              </>
            )}
          </div>
        </div>
        </div>
      ) : (
        /* ── SÜRÜM GEÇMİŞİ & KARŞILAŞTIRMA SEKMESİ (TAM GENİŞLİK) ────────── */
        <div className="space-y-6">
          {/* 1. Sürüm Karşılaştırma Seçim Kartı */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <GitCompare className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    İki Sürüm Arasındaki Farkları Karşılaştır
                  </h3>
                  <p className="text-xs text-slate-500">
                    Malzeme, miktar, birim ve porsiyon maliyet farklarını yan yana salt okunur inceleyin
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={
                  !selectedFromVersion ||
                  !selectedToVersion ||
                  selectedFromVersion === selectedToVersion
                }
                onClick={() => setIsCompareModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition-all shadow-md shadow-indigo-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <GitCompare className="size-4" />
                <span>{l('CompareSelectedVersions', 'Seçili Sürümleri Karşılaştır')}</span>
              </button>
            </div>

            {/* Sürüm Seçiciler */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-center">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Kaynak Sürüm (A)
                </label>
                <select
                  value={selectedFromVersion ?? ''}
                  onChange={(e) => setSelectedFromVersion(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="">{l('ChooseSourceVersion', '-- Kaynak Sürüm Seçiniz --')}</option>
                  {versionHistory.map((v) => (
                    <option key={v.id} value={v.versionNumber}>
                      v{v.versionNumber} ({new Date(v.validFrom).toLocaleDateString('tr-TR')} - {v.validTo ? new Date(v.validTo).toLocaleDateString('tr-TR') : 'Canlı'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center text-slate-400 py-1">
                <ArrowRight className="size-5 hidden md:block" />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Hedef Sürüm (B)
                </label>
                <select
                  value={selectedToVersion ?? ''}
                  onChange={(e) => setSelectedToVersion(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="">{l('ChooseTargetVersion', '-- Hedef Sürüm Seçiniz --')}</option>
                  {versionHistory.map((v) => (
                    <option key={v.id} value={v.versionNumber}>
                      v{v.versionNumber} ({new Date(v.validFrom).toLocaleDateString('tr-TR')} - {v.validTo ? new Date(v.validTo).toLocaleDateString('tr-TR') : 'Canlı'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedFromVersion && selectedToVersion && selectedFromVersion === selectedToVersion && (
              <p className="text-xs text-amber-700 font-semibold bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                Lütfen karşılaştırmak için birbirinden farklı iki sürüm seçiniz.
              </p>
            )}
          </div>

          {/* 2. Sürüm Geçmişi Tablosu */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <History className="size-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Kayıtlı Sürüm Geçmişi ({versionHistory.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={handleFetchVersions}
                disabled={loadingVersions}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {loadingVersions ? 'Yenileniyor...' : 'Listeyi Yenile'}
              </button>
            </div>

            {loadingVersions ? (
              <div className="py-12 text-center text-slate-400 space-y-2">
                <Loader2 className="size-6 animate-spin mx-auto text-blue-600" />
                <p className="text-xs">{l('LoadingVersionHistory', 'Sürüm geçmişi yükleniyor...')}</p>
              </div>
            ) : versionHistoryError ? (
              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{l('VersionHistoryLoadFailed', 'Sürüm Geçmişi Yüklenemedi')}</p>
                    <p className="mt-0.5 text-rose-700">{versionHistoryError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleFetchVersions}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-100 hover:bg-rose-200 transition-colors cursor-pointer shrink-0"
                >
                  Tekrar Dene
                </button>
              </div>
            ) : versionHistory.length === 0 ? (
              <div className="py-12 text-center text-slate-400 space-y-1">
                <History className="size-8 mx-auto stroke-1 text-slate-300" />
                <p className="text-xs font-medium">{l('NoVersionHistoryForRecipe', 'Bu reçeteye ait geçmiş sürüm kaydı bulunamadı.')}</p>
              </div>
            ) : (

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                      <th className="p-3.5">{l('VersionLabel', 'Sürüm')}</th>
                      <th className="p-3.5">{l('ValidityRange', 'Geçerlilik Aralığı')}</th>
                      <th className="p-3.5">{l('ContentSummary', 'İçerik Özeti')}</th>
                      <th className="p-3.5">Porsiyon</th>
                      <th className="p-3.5 text-center">{l('ComparisonSelection', 'Karşılaştırma Seçimi')}</th>
                      <th className="p-3.5 text-right">{l('TransactionsLabel', 'İşlemler')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {versionHistory.map((v) => {
                      const isCurrent = !v.validTo;
                      const isSelectedFrom = selectedFromVersion === v.versionNumber;
                      const isSelectedTo = selectedToVersion === v.versionNumber;

                      return (
                        <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="p-3.5 font-bold">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-slate-900 font-mono">v{v.versionNumber}</span>
                              {isCurrent ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Canlı Sürüm
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                  Kapanmış
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="size-3 text-slate-400" />
                              <span>
                                {new Date(v.validFrom).toLocaleDateString('tr-TR')}{' '}
                                -{' '}
                                {v.validTo
                                  ? new Date(v.validTo).toLocaleDateString('tr-TR')
                                  : 'Şu ana kadar (Canlı)'}
                              </span>
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-700 font-medium">
                            {v.itemCount} hammadde, {v.subRecipeCount} alt reçete
                          </td>
                          <td className="p-3.5 font-mono text-slate-600">
                            {v.portionSize || 1} {getUnitLabel(v.portionUnit || 'portion')}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedFromVersion(v.versionNumber)}
                                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer border ${
                                  isSelectedFrom
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                }`}
                              >
                                {isSelectedFrom ? '✓ A (Kaynak)' : 'A Yap'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedToVersion(v.versionNumber)}
                                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer border ${
                                  isSelectedTo
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                }`}
                              >
                                {isSelectedTo ? '✓ B (Hedef)' : 'B Yap'}
                              </button>
                            </div>
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetailVersion(v);
                                setIsDetailModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                            >
                              <Eye className="size-3.5 text-slate-500" />
                              <span>{l('ReviewContent', 'İçeriği İncele')}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── RECIPE ITEM DRAWER ────────────────────────────────────────────── */}
      <RecipeItemDrawer
        isOpen={isItemDrawerOpen}
        onClose={() => setIsItemDrawerOpen(false)}
        mode={itemDrawerMode}
        item={editingItem}
        ingredientDefs={ingredientDefs}
        ingredients={ingredients}
        existingIngredientIds={items.map((i) => i.ingredientDefinitionId)}
        onSave={handleSaveItemFromDrawer}
      />

      {/* ── RECIPE SUB-RECIPE DRAWER ──────────────────────────────────────── */}
      <RecipeSubRecipeDrawer
        isOpen={isSubRecipeDrawerOpen}
        onClose={() => setIsSubRecipeDrawerOpen(false)}
        mode={subRecipeDrawerMode}
        subRecipe={editingSubRecipe}
        currentRecipeId={currentRecipeId}
        availableRecipes={availableRecipes}
        existingSubRecipeIds={subRecipes.map((s) => s.subRecipeId)}
        onSave={handleSaveSubRecipeFromDrawer}
      />

      {/* ── RECIPE VERSION COMPARE MODAL ──────────────────────────────────── */}
      {currentRecipeId && selectedFromVersion && selectedToVersion && (
        <RecipeVersionCompareModal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          recipeId={currentRecipeId}
          recipeName={name}
          fromVersionNumber={selectedFromVersion}
          toVersionNumber={selectedToVersion}
        />
      )}

      {/* ── RECIPE VERSION DETAIL MODAL ───────────────────────────────────── */}
      {currentRecipeId && selectedDetailVersion && (
        <RecipeVersionDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setSelectedDetailVersion(null);
          }}
          recipeId={currentRecipeId}
          recipeName={name}
          versionSummary={selectedDetailVersion}
        />
      )}

      {/* ── PORTION SCALE MODAL ────────────────────────────────────────── */}
      <Modal
        isOpen={isPortionModalOpen}
        onClose={() => setIsPortionModalOpen(false)}
        maxWidthClass="max-w-[480px]"
      >
        <ModalHeader
          title={l('ChangePortioning', 'Porsiyonlamayı Değiştir')}
          subtitle={l('ScaleAllMaterialQuantitiesProportionally', 'Tüm malzeme miktarlarını orantılı ölçekleyin')}
          icon={Scale}
          onClose={() => setIsPortionModalOpen(false)}
        />
        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-500">
            Tüm reçete ve alt reçete satırlarının miktarlarını ve referans porsiyonu orantılı olarak çarpanla güncelleyin.
          </p>

          <div className="flex items-center gap-2">
            {[0.5, 2, 5, 10].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPortionMultiplier(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  portionMultiplier === m
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {m}x
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">{l('CustomMultiplier', 'Özel Çarpan')}</label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={portionMultiplier}
              onChange={(e) => setPortionMultiplier(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsPortionModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleApplyPortionScale}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
            >
              Uygula
            </button>
          </div>
        </div>
      </Modal>

      {/* ── STATUS TOGGLE CONFIRM DIALOG ──────────────────────────────── */}
      <ConfirmDialog
        isOpen={isStatusConfirmOpen}
        onClose={() => setIsStatusConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={isActive ? 'Reçeteyi Pasife Al' : 'Reçeteyi Aktif Et'}
        message={
          isActive
            ? 'Bu reçeteyi pasife almak istediğinize emin misiniz? Pasif reçeteler menü üretim ve satışında kullanılamaz.'
            : 'Bu reçeteyi aktif etmek istediğinize emin misiniz? Reçete şubelerinizde kullanıma hazır hale gelecektir.'
        }
        confirmText={isActive ? 'Evet, Pasife Al' : 'Evet, Aktif Et'}
        cancelText="Vazgeç"
        variant={isActive ? 'warning' : 'info'}
      />

      {/* ── OUTPUT CHANGE CONFIRMATION DIALOG ───────────────────────────── */}
      <ConfirmDialog
        isOpen={isOutputChangeConfirmOpen}
        onClose={() => {
          setPendingChange(null);
          setIsOutputChangeConfirmOpen(false);
        }}
        onConfirm={handleConfirmOutputChange}
        title={l('ChangeRecipeOutput', 'Reçete Çıktısını Değiştir')}
        message="Reçetenin çıktısını değiştirmek, bağlı olduğu ürün/yarı mamulün maliyet hesaplamalarını ve sürüm geçmişi bağlamını etkileyecektir. Bu değişikliği onaylıyor musunuz?"
        confirmText="Evet, Değiştir"
        cancelText="Vazgeç"
        variant="warning"
      />

      {/* ── DELETE CONFIRM DIALOG ───────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDeleteRecipe}
        title={l('DeleteRecipe', 'Reçeteyi Sil')}
        message="Bu reçeteyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz."
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
      />

      {/* ── PRODUCT COST SYNC DRAWER ────────────────────────────────────── */}
      {currentRecipeId && (
        <ProductCostSyncDrawer
          isOpen={isProductCostSyncOpen}
          onClose={() => setIsProductCostSyncOpen(false)}
          recipeId={currentRecipeId}
          recipeName={name}
          productName={selectedVariant?.name || 'Ana Ürün'}
          variantName={selectedVariant?.name}
          recipeVersion={currentVersionNumber}
          branchScopeName={
            branchScope === 'tenant-wide'
              ? 'Tüm Şubeler (Genel)'
              : branches
                  .filter((b) => selectedBranchIds.includes(b.id))
                  .map((b) => b.displayName)
                  .join(', ') || 'Seçili Şube'
          }
          currentProductCost={backendCost?.costPerPortion ?? costPerPortion}
          newCalculatedCost={costPerPortion}
          salePrice={selectedVariant?.price ?? 0}
          onSuccess={() => {
            setToast({
              message: `"${selectedVariant?.name || 'Ürün'}" varyant maliyeti başarıyla güncellendi.`,
              type: 'success',
            });
          }}
        />
      )}



      {/* ── RECIPE BRANCH SCOPE DRAWER ─────────────────────────────────── */}
      <RecipeBranchScopeDrawer
        isOpen={isBranchScopeDrawerOpen}
        onClose={() => setIsBranchScopeDrawerOpen(false)}
        recipeId={currentRecipeId}
        recipeName={name}
        initialBranchScope={branchScope}
        initialBranchIds={selectedBranchIds}
        onSave={(scope, branchIds) => {
          setBranchScope(scope);
          setSelectedBranchIds(branchIds);
          setToast({
            message: 'Şube kapsamı başarıyla güncellendi.',
            type: 'success',
          });
        }}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* ── TOAST NOTIFICATIONS ─────────────────────────────────────────── */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          action={toast.action}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default RecipeFormView;
