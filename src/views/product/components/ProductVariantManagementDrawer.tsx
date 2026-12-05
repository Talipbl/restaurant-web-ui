import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Trash2,
  Save,
  Check,
  XCircle,
  Info,
  TrendingUp,
  History,
  DollarSign,
  Building2,
  ShieldAlert,
  Layers,
  Scale,
  RefreshCw,
  Tag,
  Loader2,
  SquarePen,
  X,
  Search,
  Barcode,
} from 'lucide-react';
import VariantBarcodeTab from './VariantBarcodeTab';
import Drawer from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import UnitSelect from '../../../components/common/UnitSelect';
import {
  ingredientService,
  organizationUnitService,
  productService,
  departmentService,
  type IngredientDefinitionLookupDto,
  type IngredientDto,
  type ProductDto,
  type DepartmentLookupDto,
} from '../../../api/services';
import {
  productVariantService,
  type ProductCostSnapshotDto,
  type ProductVariantDto,
  type UpdateProductVariantDto,
  type ProductComponentDto,
  type SetProductComponentDto,
} from '../../../api/services/product/productVariantService';
import {
  productVariantPriceService,
  type ProductVariantPriceDto,
} from '../../../api/services/product/productVariantPriceService';
import { ProductStockMode, SalesChannel } from '../../../api/models/commerce';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { productAllergenService, type ProductAllergenInfoDto } from '../../../api/services/inventory/productAllergenService';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { ALLERGEN_OPTIONS, getAllergenLabel } from '../../../constants/allergens';
import { getRecipeUnitCost } from '../../../utils/recipeCost';

interface Props {
  isOpen: boolean;
  product: ProductDto | null;
  onClose: () => void;
  onSuccess: (message?: string) => void;
  onError: (message: string) => void;
}

type TabType = 'general' | 'branches_pricing' | 'cost' | 'allergens' | 'components' | 'barcodes';

export interface CellEditState {
  branchId: string;
  branchName: string;
  salesChannel: SalesChannel | null;
  currentEffectivePrice: number;
  currentSourceBadge: 'varyant+şube+kanal' | 'varyant+şube' | 'varyant varsayılanı';
  currentSourceDescription: string;
  existingPriceId?: string;
}

const emptyVariant = (product?: ProductDto | null): UpdateProductVariantDto => ({
  name: '',
  price: product?.price ?? 0,
  unit: product?.unit ?? 'adet',
  displayOrder: 0,
  stockMode: product?.stockMode ?? ProductStockMode.Recipe,
  stockIngredientDefinitionId: null,
  stockQuantity: null,
  stockUnitCode: null,
  departmentId: null,
});

export function getStockModeBadge(mode?: ProductStockMode) {
  switch (mode) {
    case ProductStockMode.Recipe:
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Reçeteli
        </span>
      );
    case ProductStockMode.DirectStockLink:
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
          Doğrudan Stok
        </span>
      );
    case ProductStockMode.None:
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          Stoksuz
        </span>
      );
    case ProductStockMode.Composite:
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
          Kombo / Paket
        </span>
      );
    default:
      return <span className="text-[10px] text-slate-400">-</span>;
  }
}

export default function ProductVariantManagementDrawer({
  isOpen,
  product,
  onClose,
  onSuccess,
  onError,
}: Props) {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreateVariants = isGranted('Product.Products.Create');
  const canUpdateVariants = isGranted('Product.Products.Update');
  const canDeleteVariants = isGranted('Product.Products.Delete');
  const canViewAllergens = isGranted('Inventory.Allergens.View');
  const canManageAllergenOverride = isGranted('Inventory.Allergens.ManageManualOverride');

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<TabType>('general');

  // Data States
  const [variants, setVariants] = useState<ProductVariantDto[]>([]);
  const [selected, setSelected] = useState<ProductVariantDto | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [form, setForm] = useState<UpdateProductVariantDto>(emptyVariant(product));
  const [newVariantCode, setNewVariantCode] = useState('');

  // Sub-resource States
  const [prices, setPrices] = useState<ProductVariantPriceDto[]>([]);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [initialBranchIds, setInitialBranchIds] = useState<string[]>([]);
  const [variantBranchMap, setVariantBranchMap] = useState<Record<string, string[]>>({});
  const [branches, setBranches] = useState<Array<{ id: string; displayName: string }>>([]);
  const [ingredientDefinitions, setIngredientDefinitions] = useState<IngredientDefinitionLookupDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);
  const [history, setHistory] = useState<ProductCostSnapshotDto[]>([]);
  const [allergenInfo, setAllergenInfo] = useState<ProductAllergenInfoDto | null>(null);
  const [components, setComponents] = useState<ProductComponentDto[]>([]);
  const [initialComponents, setInitialComponents] = useState<ProductComponentDto[]>([]);
  const [componentRows, setComponentRows] = useState<
    Array<{ id?: string; componentProductVariantId: string; quantity: number; error?: string }>
  >([]);
  const [lookupVariants, setLookupVariants] = useState<
    Array<{
      id: string;
      productId: string;
      productName: string;
      variantName: string;
      variantCode: string;
      price: number;
      unit: string;
      stockMode: ProductStockMode;
    }>
  >([]);
  const [componentsSaving, setComponentsSaving] = useState(false);

  // Form Controls
  const [costBranchId, setCostBranchId] = useState('');
  const [currentOrganizationUnitId, setCurrentOrganizationUnitId] = useState('');
  const [manualAllergens, setManualAllergens] = useState<string[]>([]);
  const [crossContaminationNote, setCrossContaminationNote] = useState('');

  // Cell Editing State (Matrix Drawer / Modal)
  const [cellEditing, setCellEditing] = useState<CellEditState | null>(null);
  const [cellPriceInput, setCellPriceInput] = useState<number | ''>('');

  // Loading States
  const [loading, setLoading] = useState(false);
  const [subResourceLoading, setSubResourceLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Compatible stock units computed before render
  const compatibleStockUnits = useMemo(() => {
    const ingredient = ingredientDefinitions.find((item) => item.id === form.stockIngredientDefinitionId);
    if (!ingredient) return [];
    return Array.from(new Set([ingredient.baseUnitCode, ...(ingredient.recipeUnitCodes ?? [])].filter(Boolean)));
  }, [ingredientDefinitions, form.stockIngredientDefinitionId]);

  // Ürün listesi zaten varyantları içerir. Yalnızca yazma işleminden sonra sunucudaki
  // güncel durumu almak gerektiğinde varyant listesini tekrar iste.
  const load = useCallback(async (selectVariantId?: string, refreshVariants = false) => {
    if (!product) return;
    setLoading(true);
    try {
      const [listRes, contextRes, ingredientDefinitionsRes, ingredientsRes] = await Promise.all([
        refreshVariants || !product.variants?.length
          ? productVariantService.getList(product.id).catch(() => [])
          : Promise.resolve(product.variants),
        organizationUnitService.getContext(true).catch(() => ({
          accessibleOrganizationUnits: [],
          currentOrganizationUnitId: null,
        })),
        ingredientService.getIngredientDefinitionsLookup().catch(() => []),
        ingredientService.getList({ isActive: true, maxResultCount: 500 }).catch(() => ({ items: [] })),
      ]);

      setVariants(listRes);
      setBranches((contextRes.accessibleOrganizationUnits ?? []).map((x) => ({ id: x.id, displayName: x.displayName || x.id })));
      setCurrentOrganizationUnitId(contextRes.currentOrganizationUnitId ?? '');
      setIngredientDefinitions(ingredientDefinitionsRes);
      setIngredients(ingredientsRes.items ?? []);

      // Load branch maps safely without throwing on individual items
      const branchEntries = await Promise.all(
        listRes.map(async (variant) => [variant.id, await productVariantService.getOrganizationUnitIds(variant.id).catch(() => [])] as const)
      );
      setVariantBranchMap(Object.fromEntries(branchEntries));

      // Determine selected variant
      let nextSelected: ProductVariantDto | null = null;
      if (selectVariantId) {
        nextSelected = listRes.find((x) => x.id === selectVariantId) ?? null;
      }
      if (!nextSelected) {
        nextSelected = listRes.find((x) => x.isDefault) ?? listRes[0] ?? null;
      }
      setSelected(nextSelected);
      setIsCreatingNew(!nextSelected && listRes.length === 0);
    } catch (error) {
      onError(parseApiError(error, 'Varyantlar yüklenemedi.').message);
    } finally {
      setLoading(false);
    }
  }, [product, onError]);

  useEffect(() => {
    if (isOpen && product) {
      void load();
    }
  }, [isOpen, product, load]);

  // Load Sub-Resources for Selected Variant
  const loadVariantDetails = useCallback(async (variant: ProductVariantDto) => {
    if (!product) return;
    setSubResourceLoading(true);
    setForm({
      name: variant.name ?? '',
      price: variant.price,
      unit: variant.unit,
      displayOrder: variant.displayOrder,
      stockMode: variant.stockMode,
      stockIngredientDefinitionId: variant.stockIngredientDefinitionId ?? null,
      stockQuantity: variant.stockQuantity ?? null,
      stockUnitCode: variant.stockUnitCode ?? null,
      departmentId: variant.departmentId ?? null,
    });

    try {
      const [nextPrices, nextBranches, nextHistory, nextAllergens, nextComponents] = await Promise.all([
        productVariantPriceService.getList(variant.id).catch(() => []),
        productVariantService.getOrganizationUnitIds(variant.id).catch(() => []),
        productVariantService.getCostHistory(variant.id).catch(() => []),
        canViewAllergens ? productAllergenService.get(product.id).catch(() => null) : Promise.resolve(null),
        variant.stockMode === ProductStockMode.Composite
          ? productVariantService.getComponents(variant.id, costBranchId || currentOrganizationUnitId || undefined).catch(() => [])
          : Promise.resolve([]),
      ]);

      setPrices(nextPrices);
      setBranchIds(nextBranches);
      setInitialBranchIds(nextBranches);
      setHistory(nextHistory);
      setAllergenInfo(nextAllergens);
      setComponents(nextComponents);
      setInitialComponents(nextComponents);
      setComponentRows(
        nextComponents.map((c) => ({
          id: c.id,
          componentProductVariantId: c.componentProductVariantId,
          quantity: c.quantity,
        }))
      );
      setManualAllergens(nextAllergens?.allergenNames ?? []);
      setCrossContaminationNote(nextAllergens?.crossContaminationNote ?? '');
    } catch {
      // Sub-resource failures are caught gracefully and do not block variant editing
    } finally {
      setSubResourceLoading(false);
    }
  }, [canViewAllergens, costBranchId, currentOrganizationUnitId, product]);

  // Load Available Product Variants for Component Selection
  const loadLookupVariants = useCallback(async () => {
    try {
      const prodRes = await productService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] }));
      const prods = prodRes?.items || [];
      setLookupVariants(prods.flatMap((p) => (p.variants || []).map((v) => ({
        id: v.id,
        productId: p.id,
        productName: p.name,
        variantName: v.name || v.code,
        variantCode: v.code || '',
        price: v.price,
        unit: v.unit || '',
        stockMode: v.stockMode ?? ProductStockMode.Recipe,
      }))));
    } catch (err) {
      console.warn('Failed to load lookup variants:', err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadLookupVariants();
      void departmentService.getLookup().then(setDepartments).catch(() => setDepartments([]));
    }
  }, [isOpen, loadLookupVariants]);

  useEffect(() => {
    if (selected && !isCreatingNew) {
      void loadVariantDetails(selected);
    } else if (isCreatingNew) {
      setForm(emptyVariant(product));
      setPrices([]);
      setBranchIds([]);
      setInitialBranchIds([]);
      setHistory([]);
      setAllergenInfo(null);
      setComponents([]);
      setInitialComponents([]);
      setComponentRows([]);
      setManualAllergens([]);
      setCrossContaminationNote('');
    }
  }, [selected, isCreatingNew, product, loadVariantDetails]);

  // Component Row Management Handlers
  const handleAddComponentRow = () => {
    const currentSelectedIds = new Set(componentRows.map((r) => r.componentProductVariantId));
    const firstAvailable = lookupVariants.find(
      (v) => v.id !== selected?.id && !currentSelectedIds.has(v.id)
    );

    setComponentRows((prev) => [
      ...prev,
      {
        componentProductVariantId: firstAvailable ? firstAvailable.id : '',
        quantity: 1,
      },
    ]);
  };

  const handleRemoveComponentRow = (index: number) => {
    setComponentRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateComponentRow = (
    index: number,
    field: 'componentProductVariantId' | 'quantity',
    value: string | number
  ) => {
    setComponentRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        return {
          ...row,
          [field]: value,
          error: undefined,
        };
      })
    );
  };

  const handleResetComponents = () => {
    setComponentRows(
      initialComponents.map((c) => ({
        id: c.id,
        componentProductVariantId: c.componentProductVariantId,
        quantity: c.quantity,
      }))
    );
  };

  const handleSaveComponents = async () => {
    if (!selected || !product) return;

    // Validation 1: All rows must have a variant selected
    const hasEmpty = componentRows.some((r) => !r.componentProductVariantId);
    if (hasEmpty) {
      onError('Tüm bileşen satırlarında bir ürün varyantı seçilmelidir.');
      return;
    }

    // Validation 2: Quantities must be positive
    let hasInvalidQty = false;
    const updatedRows = componentRows.map((r) => {
      const num = Number(r.quantity);
      if (isNaN(num) || num <= 0) {
        hasInvalidQty = true;
        return { ...r, error: 'Miktar sıfırdan büyük olmalıdır.' };
      }
      return r;
    });

    if (hasInvalidQty) {
      setComponentRows(updatedRows);
      onError('Bileşen miktarları sıfırdan büyük pozitif bir değer olmalıdır.');
      return;
    }

    // Validation 3: Duplicate variant detection
    const seen = new Set<string>();
    for (const r of updatedRows) {
      if (seen.has(r.componentProductVariantId)) {
        onError('Aynı ürün varyantı bileşen listesine birden fazla kez eklenemez.');
        return;
      }
      seen.add(r.componentProductVariantId);
    }

    // Validation 4: Self-referencing forbidden
    if (updatedRows.some((r) => r.componentProductVariantId === selected.id)) {
      onError('Bir varyant kendisini doğrudan bileşen olarak içeremez.');
      return;
    }

    setComponentsSaving(true);
    try {
      const payload: SetProductComponentDto[] = updatedRows.map((r) => ({
        componentProductVariantId: r.componentProductVariantId,
        quantity: Number(r.quantity),
      }));

      await productVariantService.setComponents(selected.id, payload);
      const resolvedComponents = await productVariantService.getComponents(
        selected.id, costBranchId || currentOrganizationUnitId || undefined
      );
      setComponents(resolvedComponents);
      setInitialComponents(resolvedComponents);
      setComponentRows(
        resolvedComponents.map((c) => ({
          id: c.id,
          componentProductVariantId: c.componentProductVariantId,
          quantity: c.quantity,
        }))
      );
      const msg = 'Bileşen listesi başarıyla güncellendi.';
      onSuccess(msg);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Bileşenler kaydedilemedi.');
      onError(parsed.message);
    } finally {
      setComponentsSaving(false);
    }
  };

  // Pre-save Full-Replace Diff Computation
  const componentDiff = useMemo(() => {
    const initialMap = new Map(initialComponents.map((c) => [c.componentProductVariantId, c.quantity]));
    const currentMap = new Map(componentRows.map((r) => [r.componentProductVariantId, Number(r.quantity)]));

    const added: Array<{ variantId: string; quantity: number }> = [];
    const removed: Array<{ variantId: string; quantity: number }> = [];
    const changed: Array<{ variantId: string; oldQty: number; newQty: number }> = [];

    currentMap.forEach((qty, varId) => {
      if (!varId) return;
      if (!initialMap.has(varId)) {
        added.push({ variantId: varId, quantity: qty });
      } else {
        const oldQty = initialMap.get(varId)!;
        if (oldQty !== qty) {
          changed.push({ variantId: varId, oldQty, newQty: qty });
        }
      }
    });

    initialMap.forEach((oldQty, varId) => {
      if (!currentMap.has(varId)) {
        removed.push({ variantId: varId, quantity: oldQty });
      }
    });

    const hasChanges = added.length > 0 || removed.length > 0 || changed.length > 0;
    return { added, removed, changed, hasChanges };
  }, [initialComponents, componentRows]);

  // Channel Label Helper
  const getChannelLabel = useCallback((channel: SalesChannel | null): string => {
    if (channel === null) return 'Tüm Kanallar (Şube Geneli)';
    if (channel === SalesChannel.InStore) return 'Restoran / Masada (InStore)';
    if (channel === SalesChannel.Phone) return 'Telefon / Gel-Al (Phone)';
    if (channel === SalesChannel.OnlinePlatform) return 'Online Platform (OnlinePlatform)';
    return 'Bilinmeyen Kanal';
  }, []);

  // Price Resolution Logic: Branch+Channel -> Branch/General -> Variant Default
  const resolvePrice = useCallback((branchId: string, channel: SalesChannel | null) => {
    const channelPrice = prices.find(
      (p) => p.organizationUnitId === branchId && p.salesChannel === channel
    );
    const branchDefaultPrice = prices.find(
      (p) => p.organizationUnitId === branchId && p.salesChannel == null
    );

    if (channel !== null && channelPrice) {
      return {
        price: channelPrice.price,
        badge: 'varyant+şube+kanal' as const,
        badgeLabel: 'Özel Kanal Fiyatı',
        configuredPrice: channelPrice,
        hasDirectOverride: true,
      };
    }

    if (branchDefaultPrice) {
      const isExact = channel === null;
      return {
        price: branchDefaultPrice.price,
        badge: 'varyant+şube' as const,
        badgeLabel: isExact ? 'Şube Özel Fiyatı' : 'Şube Varsayılanı',
        configuredPrice: isExact ? branchDefaultPrice : undefined,
        hasDirectOverride: isExact,
      };
    }

    return {
      price: selected?.price ?? 0,
      badge: 'varyant varsayılanı' as const,
      badgeLabel: 'Varyant Standart Fiyatı',
      configuredPrice: undefined,
      hasDirectOverride: false,
    };
  }, [prices, selected?.price]);

  // Branch Changes Diff
  const branchChanges = useMemo(() => ({
    opened: branchIds.filter((id) => !initialBranchIds.includes(id)).length,
    closed: initialBranchIds.filter((id) => !branchIds.includes(id)).length,
  }), [branchIds, initialBranchIds]);

  // Cost Summary & Margin
  const costSummary = useMemo(() => {
    const branchPrice = costBranchId
      ? prices.find((price) => price.organizationUnitId === costBranchId && price.salesChannel == null)
      : undefined;
    const salePrice = branchPrice?.price ?? selected?.price ?? 0;
    const latestCost = [...history].sort(
      (a, b) => new Date(b.changedAt ?? 0).getTime() - new Date(a.changedAt ?? 0).getTime()
    )[0];
    const directStockIngredient = selected?.stockMode === ProductStockMode.DirectStockLink
      ? ingredients.find((ingredient) =>
        (ingredient.ingredientDefinitionId || ingredient.id) === selected.stockIngredientDefinitionId
      )
      : undefined;
    const directStockUnitCost = directStockIngredient && selected?.stockUnitCode
      ? getRecipeUnitCost(
        directStockIngredient.unitCost,
        String(directStockIngredient.baseUnitCode),
        selected.stockUnitCode,
        directStockIngredient.unitConversions
      )
      : null;
    const directStockCost = directStockUnitCost != null && selected?.stockQuantity != null
      ? directStockUnitCost * selected.stockQuantity
      : null;
    const isDirectStockCost = selected?.stockMode === ProductStockMode.DirectStockLink;
    const isCompositeCost = selected?.stockMode === ProductStockMode.Composite;
    const hasCompleteComponentCosts = components.length > 0
      && components.every((component) => typeof component.componentCost === 'number');
    const compositeCost = hasCompleteComponentCosts
      ? components.reduce((total, component) => total + component.quantity * Number(component.componentCost), 0)
      : null;
    const cost = isDirectStockCost
      ? directStockCost
      : isCompositeCost
        ? compositeCost
        : latestCost?.cost;
    return {
      salePrice,
      cost,
      costCurrency: isDirectStockCost
        ? directStockIngredient?.currency || product?.currency || 'TRY'
        : isCompositeCost
          ? components.find((component) => component.costCurrency)?.costCurrency || product?.currency || 'TRY'
        : latestCost?.currency || product?.currency || 'TRY',
      currency: branchPrice ? selected?.currency ?? 'TRY' : selected?.currency ?? 'TRY',
      priceSource: branchPrice ? 'Varyant + şube fiyatı' : 'Varyant standart satış fiyatı',
      isDirectStockCost,
      isCompositeCost,
      costSource: isDirectStockCost
        ? directStockIngredient
          ? `Bağlı malzeme: ${directStockIngredient.name}`
          : 'Bağlı malzemenin şube maliyeti bulunamadı'
        : isCompositeCost
          ? hasCompleteComponentCosts
            ? `${components.length} bileşenin aktif şube maliyetleri toplamı`
            : 'Bileşenlerin en az birinin şube maliyeti henüz hesaplanmadı'
        : 'Reçete hesaplama çıktısı',
      margin: typeof cost === 'number' && salePrice > 0 ? ((salePrice - cost) / salePrice) * 100 : null,
    };
  }, [costBranchId, prices, selected, history, ingredients, components, product?.currency]);

  // Preview display name: single variant -> plain name, multi variant -> Product - Variant
  const currentVariantPreview = useMemo(() => {
    if (!product) return '';
    const varName = isCreatingNew ? (form.name || newVariantCode) : (selected?.name || selected?.code || '');
    if (variants.length <= 1 && !isCreatingNew) {
      return selected?.name || product.name;
    }
    return `${product.name} - ${varName || 'Yeni Varyant'}`;
  }, [product, selected, isCreatingNew, form.name, newVariantCode, variants.length]);

  if (!isOpen || !product) return null;

  // Actions
  const handleSelectVariant = (variant: ProductVariantDto) => {
    setIsCreatingNew(false);
    setSelected(variant);
  };

  const handleStartNewVariant = () => {
    setSelected(null);
    setIsCreatingNew(true);
    setNewVariantCode(`${product.code ?? 'PRD'}-${Date.now().toString().slice(-4)}`);
    setForm(emptyVariant(product));
    setActiveTab('general');
  };

  const handleSaveVariant = async () => {
    if (
      form.stockMode === ProductStockMode.DirectStockLink &&
      (!form.stockIngredientDefinitionId || !form.stockQuantity || form.stockQuantity <= 0 || !form.stockUnitCode)
    ) {
      onError('Doğrudan stok bağlantısı için malzeme, pozitif miktar ve uyumlu birim zorunludur.');
      return;
    }

    setSaving(true);
    try {
      let msg = '';
      if (selected && !isCreatingNew) {
        await productVariantService.update(selected.id, form);
        await load(selected.id, true);
        msg = `"${form.name || selected.name || selected.code}" varyantı başarıyla güncellendi.`;
      } else {
        const created = await productVariantService.create(product.id, {
          ...form,
          code: newVariantCode.trim() || `${product.code ?? 'PRD'}-${Date.now().toString().slice(-4)}`,
          currency: product.currency || 'TRY',
        });
        setIsCreatingNew(false);
        await load(created.id, true);
        msg = `"${form.name || newVariantCode}" varyantı başarıyla oluşturuldu.`;
      }
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Varyant kaydedilemedi.').message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBranch = (id: string) => {
    if (!selected) return;
    const next = branchIds.includes(id) ? branchIds.filter((x) => x !== id) : [...branchIds, id];
    setBranchIds(next);
  };

  const handleSaveBranches = async () => {
    if (!selected) return;
    try {
      await productVariantService.setOrganizationUnits(selected.id, branchIds);
      setInitialBranchIds(branchIds);
      setVariantBranchMap((current) => ({ ...current, [selected.id]: branchIds }));
      const msg = 'Şube kullanılabilirlik ayarları başarıyla kaydedildi.';
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Şube kullanılabilirliği güncellenemedi.').message);
    }
  };

  const handleDeleteVariant = async () => {
    if (!selected) return;
    if (variants.length <= 1) {
      onError('Ürünün en az bir varyantı bulunmalıdır. Son varyant silinemez.');
      return;
    }
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selected) return;
    try {
      const deletedName = selected.name || selected.code;
      await productVariantService.delete(selected.id);
      setDeleteConfirmOpen(false);
      setSelected(null);
      await load(undefined, true);
      const msg = `"${deletedName}" varyantı başarıyla silindi.`;
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Varyant silinemedi.').message);
    }
  };

  const handleToggleActive = async () => {
    if (!selected) return;
    try {
      let msg = '';
      if (selected.isActive) {
        await productVariantService.deactivate(selected.id);
        msg = `"${selected.name || selected.code}" varyantı pasif duruma alındı.`;
      } else {
        await productVariantService.activate(selected.id);
        msg = `"${selected.name || selected.code}" varyantı aktif duruma getirildi.`;
      }
      await load(selected.id, true);
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Varyant durumu güncellenemedi.').message);
    }
  };

  const handleOpenCellEditor = (branch: { id: string; displayName: string }, channel: SalesChannel | null) => {
    const resolved = resolvePrice(branch.id, channel);
    setCellEditing({
      branchId: branch.id,
      branchName: branch.displayName,
      salesChannel: channel,
      currentEffectivePrice: resolved.price,
      currentSourceBadge: resolved.badge,
      currentSourceDescription: resolved.badgeLabel,
      existingPriceId: resolved.configuredPrice?.id,
    });
    setCellPriceInput(resolved.hasDirectOverride ? resolved.price : '');
  };

  const handleSaveCellPrice = async () => {
    if (!selected || !cellEditing || cellPriceInput === '') return;
    const num = Number(cellPriceInput);
    if (num < 0) {
      onError('Fiyat negatif olamaz.');
      return;
    }
    try {
      await productVariantPriceService.set(selected.id, {
        organizationUnitId: cellEditing.branchId,
        salesChannel: cellEditing.salesChannel,
        price: num,
      });
      const updated = await productVariantPriceService.getList(selected.id).catch(() => []);
      setPrices(updated);
      setCellEditing(null);
      const msg = `${cellEditing.branchName} için fiyat başarıyla kaydedildi.`;
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Kanal fiyatı kaydedilemedi.').message);
    }
  };

  const handleDeleteCellPrice = async () => {
    if (!cellEditing?.existingPriceId || !selected) return;
    try {
      await productVariantPriceService.delete(cellEditing.existingPriceId);
      const updated = await productVariantPriceService.getList(selected.id).catch(() => []);
      setPrices(updated);
      setCellEditing(null);
      const msg = `${cellEditing.branchName} için özel fiyat kaldırıldı.`;
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Şube/kanal fiyatı silinemedi.').message);
    }
  };

  const handleSaveAllergenOverride = async () => {
    if (!selected) return;
    try {
      await productAllergenService.updateManualInfo(product.id, {
        allergenNames: manualAllergens,
        crossContaminationNote: crossContaminationNote.trim() || null,
      });
      const updated = await productAllergenService.get(product.id).catch(() => null);
      setAllergenInfo(updated);
      const msg = 'Alerjen ve besin bilgileri başarıyla güncellendi.';
      onSuccess(msg);
    } catch (error) {
      onError(parseApiError(error, 'Alerjen bilgisi güncellenemedi.').message);
    }
  };

  const handleToggleManualAllergen = (allergen: string) => {
    setManualAllergens((current) =>
      current.includes(allergen)
        ? current.filter((item) => item !== allergen)
        : [...current, allergen]
    );
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={`${product.name} · Varyant Yönetimi`}
        subtitle={l('VariantsBranchChannelPriceMatrixAndStockLinks', 'Ürün varyantları, şube/kanal fiyat matrisi ve stok bağlantıları')}
        icon={Package}
        widthClass="max-w-6xl 2xl:max-w-7xl"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-500">
            <Loader2 className="animate-spin text-emerald-600 mb-3" size={32} />
            <p className="text-sm font-medium">{l('LoadingVariants', 'Varyantlar yükleniyor...')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[310px_1fr] gap-6">
            {/* Left Sidebar: Variant Selector */}
            <aside className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Varyantlar ({variants.length})
                </span>
                {canCreateVariants && (
                  <button
                    type="button"
                    onClick={handleStartNewVariant}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${isCreatingNew
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                      }`}
                  >
                    <Plus size={15} />
                    <span>Yeni</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
                {variants.map((variant) => {
                  const isSelected = selected?.id === variant.id && !isCreatingNew;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleSelectVariant(variant)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${isSelected
                        ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-500'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {variant.name || variant.code}
                        </span>
                        {variant.isDefault && (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Varsayılan
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono">{variant.code}</span>
                        <span className="text-sm font-bold text-slate-900">
                          ₺{variant.price.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-slate-100 text-xs">
                        <StatusBadge
                          status={variant.isActive ? 'success' : 'neutral'}
                          label={variant.isActive ? 'Aktif' : 'Pasif'}
                        />
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-600 font-medium truncate">
                          {ProductStockMode[variant.stockMode] || 'Reçeteli'}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {variants.length === 0 && !isCreatingNew && (
                  <div className="p-5 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                    Kayıtlı varyant bulunamadı.
                  </div>
                )}
              </div>
            </aside>

            {/* Right Pane: Variant Editor & Sub-Panels */}
            <main className="space-y-6 min-w-0">
              {/* Product - Variant Name Preview Banner */}
              {(selected || isCreatingNew) && (
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Tag size={16} className="text-emerald-600 shrink-0" />
                    <span className="text-slate-500 font-medium text-xs shrink-0">{l('CatalogPreview', 'Katalog Önizlemesi:')}</span>
                    <strong className="text-slate-900 font-bold truncate" data-testid="variant-preview-name">
                      {currentVariantPreview}
                    </strong>
                  </div>
                  <span className="text-xs text-slate-500 shrink-0 hidden sm:inline-block">
                    {variants.length <= 1 ? 'Tek Varyant (Sade Ad)' : `${variants.length} Varyant (Ürün - Varyant)`}
                  </span>
                </div>
              )}

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${activeTab === 'general'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                  Genel Bilgiler
                </button>

                {!isCreatingNew && selected && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab('branches_pricing')}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${activeTab === 'branches_pricing'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      Şubeler ve Fiyatlar ({branchIds.length} Şube)
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('cost')}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${activeTab === 'cost'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      Maliyet & Marj
                    </button>

                    {canViewAllergens && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('allergens')}
                        className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${activeTab === 'allergens'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                          }`}
                      >
                        Alerjen & Besin
                      </button>
                    )}

                    {form.stockMode === ProductStockMode.Composite && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('components')}
                        className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === 'components'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                          }`}
                      >
                        <Layers size={15} />
                        <span>Bileşenler ({components.length})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveTab('barcodes')}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === 'barcodes'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      <Barcode size={15} />
                      <span>{l('Barcodes', 'Barkodlar')}</span>
                    </button>
                  </>
                )}
              </div>

              {/* TAB 1: General Form */}
              {activeTab === 'general' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {isCreatingNew && (
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                          Varyant Kodu *
                        </label>
                        <input
                          type="text"
                          value={newVariantCode}
                          onChange={(e) => setNewVariantCode(e.target.value.toUpperCase())}
                          placeholder={l('ExampleProductCode', 'Örn: BURGER-S')}
                          className="form-input text-sm w-full font-mono py-2.5 px-3.5 rounded-xl"
                          disabled={!canCreateVariants}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Varyant Adı
                      </label>
                      <input
                        type="text"
                        value={form.name ?? ''}
                        onChange={(e) => setForm({ ...form, name: e.target.value || null })}
                        placeholder={l('ExampleVariantSize', 'Örn: Küçük Boy / 200g')}
                        className="form-input text-sm w-full py-2.5 px-3.5 rounded-xl"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Standart Satış Fiyatı (₺) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                        className="form-input text-sm w-full font-bold text-slate-900 py-2.5 px-3.5 rounded-xl"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Birim *
                      </label>
                      <UnitSelect
                        value={form.unit}
                        onChange={(val) => setForm({ ...form, unit: val })}
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                        selectClassName="py-2.5 text-sm rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Stok Modu
                      </label>
                      <select
                        value={form.stockMode}
                        onChange={(e) => {
                          const val = Number(e.target.value) as ProductStockMode;
                          setForm((curr) => ({
                            ...curr,
                            stockMode: val,
                            stockIngredientDefinitionId: val === ProductStockMode.DirectStockLink ? curr.stockIngredientDefinitionId : null,
                            stockQuantity: val === ProductStockMode.DirectStockLink ? curr.stockQuantity : null,
                            stockUnitCode: val === ProductStockMode.DirectStockLink ? curr.stockUnitCode : null,
                          }));
                        }}
                        className="form-select text-sm w-full py-2.5 px-3.5 rounded-xl"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      >
                        <option value={ProductStockMode.Recipe}>{l('RecipeBasedProductionKitchenPrep', 'Reçeteli Üretim (Mutfak / Hazırlık)')}</option>
                        <option value={ProductStockMode.DirectStockLink}>{l('DirectStockLinkBoxBottle', 'Doğrudan Stok Bağlantısı (Kutu/Şişe vb.)')}</option>
                        <option value={ProductStockMode.None}>Stoksuz / Hizmet</option>
                        <option value={ProductStockMode.Composite}>{l('ComboBundleProduct', 'Kombo / Paket Ürün')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Gelir Merkezi
                      </label>
                      <select
                        value={form.departmentId ?? ''}
                        onChange={(e) => setForm({ ...form, departmentId: e.target.value || null })}
                        className="form-select text-sm w-full py-2.5 px-3.5 rounded-xl"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      >
                        <option value="">Atanmamış</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                        Görüntüleme Sırası
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.displayOrder}
                        onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                        className="form-input text-sm w-full py-2.5 px-3.5 rounded-xl"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>
                  </div>

                  {/* Composite Guide Card */}
                  {form.stockMode === ProductStockMode.Composite && (
                    <div className="p-4 rounded-xl border border-violet-200 bg-violet-50 text-violet-900 text-sm flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-start gap-3 min-w-0">
                        <Layers size={18} className="text-violet-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold block">{l('ComboCompositeProductMode', 'Kombo / Bileşik Ürün Modu')}</span>
                          <span className="text-xs text-violet-700 leading-relaxed">
                            Bu varyant alt ürün varyantlarından (kombo menü) oluşmaktadır. Alt bileşenleri ve miktarlarını 'Bileşenler' sekmesinden ekleyin ve yönetin.
                          </span>
                        </div>
                      </div>
                      {!isCreatingNew && selected && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('components')}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-violet-600 text-white hover:bg-violet-700 transition-colors shrink-0 shadow-xs cursor-pointer"
                        >
                          Bileşenleri Yönet ({components.length})
                        </button>
                      )}
                    </div>
                  )}

                  {/* Direct Stock Link Configuration Box */}
                  {form.stockMode === ProductStockMode.DirectStockLink && (
                    <div className="p-5 rounded-xl border border-sky-200 bg-sky-50/50 space-y-4">
                      <div className="flex items-center gap-2 text-sm font-bold text-sky-900">
                        <Scale size={18} className="text-sky-600" />
                        <span>{l('DirectStockIngredientAndConsumptionUnit', 'Doğrudan Stok Malzemesi & Tüketim Birimi')}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            Malzeme *
                          </label>
                          <select
                            value={form.stockIngredientDefinitionId ?? ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                stockIngredientDefinitionId: e.target.value || null,
                                stockUnitCode: '',
                              })
                            }
                            className="form-select text-sm w-full py-2.5 px-3.5 rounded-xl"
                          >
                            <option value="">{l('SelectMaterial', 'Malzeme seçin')}</option>
                            {ingredientDefinitions.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            Tüketim Miktarı *
                          </label>
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            value={form.stockQuantity ?? ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                stockQuantity: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            placeholder={l('ExampleTen', 'Örn: 1.0')}
                            className="form-input text-sm w-full py-2.5 px-3.5 rounded-xl"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                            Uyumlu Birim *
                          </label>
                          <select
                            value={form.stockUnitCode ?? ''}
                            onChange={(e) => setForm({ ...form, stockUnitCode: e.target.value || null })}
                            className="form-select text-sm w-full py-2.5 px-3.5 rounded-xl"
                          >
                            <option value="">{l('SelectUnit', 'Birim seçin')}</option>
                            {compatibleStockUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between pt-5 border-t border-slate-100 flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      {((selected && canUpdateVariants) || (isCreatingNew && canCreateVariants)) && (
                        <button
                          type="button"
                          onClick={handleSaveVariant}
                          disabled={saving}
                          className="btn btn-primary text-sm py-2.5 px-4 rounded-xl cursor-pointer"
                        >
                          <Save size={16} />
                          <span>{saving ? 'Kaydediliyor...' : isCreatingNew ? 'Varyant Oluştur' : 'Değişiklikleri Kaydet'}</span>
                        </button>
                      )}

                      {selected && !isCreatingNew && canUpdateVariants && (
                        <button
                          type="button"
                          onClick={handleToggleActive}
                          className="btn btn-secondary text-sm py-2.5 px-4 rounded-xl cursor-pointer"
                        >
                          {selected.isActive ? 'Pasifleştir' : 'Aktifleştir'}
                        </button>
                      )}
                    </div>

                    {selected && !isCreatingNew && canDeleteVariants && (
                      <button
                        type="button"
                        onClick={handleDeleteVariant}
                        disabled={variants.length <= 1}
                        className="btn btn-danger text-sm py-2.5 px-4 rounded-xl cursor-pointer"
                        title={variants.length <= 1 ? 'Son kalan varyant silinemez' : 'Varyantı sil'}
                      >
                        <Trash2 size={16} />
                        <span>{l('DeleteVariant', 'Varyantı Sil')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Branches & Channel Pricing Matrix */}
              {activeTab === 'branches_pricing' && selected && !isCreatingNew && (
                <div className="space-y-5">
                  {/* Top Bar: Title & Batch Actions */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{l('BranchAndSalesChannelPriceMatrix', 'Şube ve Satış Kanalı Fiyat Matrisi')}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Varyant standart satış fiyatı: <strong className="text-slate-800">₺{selected.price.toFixed(2)}</strong>. Şube bazında aç/kapa yapabilir veya kanala özel fiyat tanımlayabilirsiniz.
                      </p>
                    </div>
                    {canUpdateVariants && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBranchIds(branches.map((b) => b.id))}
                          className="btn btn-secondary text-xs py-1.5 px-3 rounded-xl cursor-pointer"
                        >
                          Tümünü Aç
                        </button>
                        <button
                          type="button"
                          onClick={() => setBranchIds([])}
                          className="btn btn-secondary text-xs py-1.5 px-3 rounded-xl cursor-pointer"
                        >
                          Tümünü Kapat
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Backend Dependency / POS Notice Banner */}
                  <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900">
                    <Info size={18} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-sm text-amber-950">{l('BackendDependencyEffectivePrice', 'Backend Bağımlılığı & Efektif Fiyat Çözümleme')}</p>
                      <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                        Satış kanalı bazlı fiyatlar (Hiyerarşi: <code>{l('BranchChannelToBranchToVariantDefault', 'şube+kanal ➔ şube/genel ➔ varyant varsayılanı')}</code>) sipariş ve ödeme aşamalarında backend tarafından doğrulanır. POS önizleme ekranı şube genel fiyatını baz alır.
                      </p>
                    </div>
                  </div>

                  {/* Save Branch Availability Changes Banner */}
                  {canUpdateVariants && (
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <span className="text-slate-700 font-semibold text-xs">
                        Şube Durum Değişikliği: Açılacak <strong className="text-emerald-700">{branchChanges.opened}</strong> · Kapanacak <strong className="text-rose-700">{branchChanges.closed}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveBranches}
                        disabled={branchChanges.opened + branchChanges.closed === 0}
                        className="btn btn-primary text-xs py-2 px-3.5 rounded-xl cursor-pointer"
                      >
                        <Save size={14} />
                        <span>{l('SaveBranchAvailability', 'Şube Kullanılabilirliğini Kaydet')}</span>
                      </button>
                    </div>
                  )}

                  {/* Matrix Table */}
                  <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                    <table className="w-full text-xs text-left border-collapse min-w-[750px]">
                      <thead>
                        <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-700 font-bold uppercase text-xs tracking-wider">
                          <th className="py-3 px-4">{l('BranchLabel', 'Şube')}</th>
                          <th className="py-3 px-3 text-center">Durum</th>
                          <th className="py-3 px-4 text-right">
                            <div>{l('DefaultBranchPrice', 'Varsayılan Şube Fiyatı')}</div>
                            <div className="text-[10px] font-normal text-slate-500 lowercase">{l('AllChannelsNull', 'Tüm kanallar (null)')}</div>
                          </th>
                          <th className="py-3 px-4 text-right">
                            <div>Restoran / Masada</div>
                            <div className="text-[10px] font-normal text-slate-500">InStore (1)</div>
                          </th>
                          <th className="py-3 px-4 text-right">
                            <div>Telefon / Gel-Al</div>
                            <div className="text-[10px] font-normal text-slate-500">Phone (2)</div>
                          </th>
                          <th className="py-3 px-4 text-right">
                            <div>Online Platform</div>
                            <div className="text-[10px] font-normal text-slate-500">OnlinePlatform (3)</div>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {branches.map((branch) => {
                          const isOpen = branchIds.includes(branch.id);
                          const defaultPriceRes = resolvePrice(branch.id, null);
                          const inStorePriceRes = resolvePrice(branch.id, SalesChannel.InStore);
                          const phonePriceRes = resolvePrice(branch.id, SalesChannel.Phone);
                          const onlinePriceRes = resolvePrice(branch.id, SalesChannel.OnlinePlatform);

                          return (
                            <tr key={branch.id} className="hover:bg-slate-50/75 transition-colors">
                              <td className="py-3.5 px-4 font-semibold text-slate-900 text-sm">
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={isOpen}
                                    onChange={() => handleToggleBranch(branch.id)}
                                    disabled={!canUpdateVariants}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                  />
                                  <span>{branch.displayName}</span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${isOpen
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                                    }`}
                                >
                                  {isOpen ? 'Satışa Açık' : 'Kapalı'}
                                </span>
                              </td>
                              {/* Cell: Null (All channels) */}
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex flex-col items-end gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900 text-sm font-mono">
                                      ₺{defaultPriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, null)}
                                        title={l('EditDefaultBranchPrice', 'Varsayılan şube fiyatını düzenle')}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                      >
                                        <SquarePen size={15} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${defaultPriceRes.badge === 'varyant+şube'
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    title={defaultPriceRes.badgeLabel}
                                  >
                                    {defaultPriceRes.badge}
                                  </span>
                                </div>
                              </td>
                              {/* Cell: InStore */}
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex flex-col items-end gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900 text-sm font-mono">
                                      ₺{inStorePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.InStore)}
                                        title={l('EditInStorePrice', 'InStore fiyatını düzenle')}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                      >
                                        <SquarePen size={15} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${inStorePriceRes.badge === 'varyant+şube+kanal'
                                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                                      : inStorePriceRes.badge === 'varyant+şube'
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                        : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    title={inStorePriceRes.badgeLabel}
                                  >
                                    {inStorePriceRes.badge}
                                  </span>
                                </div>
                              </td>
                              {/* Cell: Phone */}
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex flex-col items-end gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900 text-sm font-mono">
                                      ₺{phonePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.Phone)}
                                        title={l('EditPhonePrice', 'Phone fiyatını düzenle')}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                      >
                                        <SquarePen size={15} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${phonePriceRes.badge === 'varyant+şube+kanal'
                                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                                      : phonePriceRes.badge === 'varyant+şube'
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                        : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    title={phonePriceRes.badgeLabel}
                                  >
                                    {phonePriceRes.badge}
                                  </span>
                                </div>
                              </td>
                              {/* Cell: OnlinePlatform */}
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex flex-col items-end gap-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900 text-sm font-mono">
                                      ₺{onlinePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.OnlinePlatform)}
                                        title={l('EditOnlinePlatformPrice', 'OnlinePlatform fiyatını düzenle')}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                      >
                                        <SquarePen size={15} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${onlinePriceRes.badge === 'varyant+şube+kanal'
                                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                                      : onlinePriceRes.badge === 'varyant+şube'
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                        : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    title={onlinePriceRes.badgeLabel}
                                  >
                                    {onlinePriceRes.badge}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: Cost History & Margins */}
              {activeTab === 'cost' && selected && !isCreatingNew && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <History size={18} className="text-emerald-600" />
                        <span>{costSummary.isDirectStockCost
                          ? 'Doğrudan Stok Maliyeti & Brüt Kâr Marjı'
                          : costSummary.isCompositeCost
                            ? 'Kombo Maliyeti & Brüt Kâr Marjı'
                            : 'Ürün Maliyeti & Brüt Kâr Marjı'}</span>
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {costSummary.isDirectStockCost
                          ? 'Bağlı malzemenin mevcut şube birim maliyetiyle anlık kâr marjı'
                          : costSummary.isCompositeCost
                            ? 'Bileşenlerin seçilen şubedeki güncel maliyetleriyle hesaplanan anlık kâr marjı'
                            : 'Şube veya standart satış fiyatı bazında anlık kâr marjı ve geçmiş maliyet hareketleri'}
                      </p>
                    </div>
                    <select
                      value={costBranchId}
                      onChange={(e) => setCostBranchId(e.target.value)}
                      className="form-select text-sm py-2 px-3.5 rounded-xl"
                    >
                      <option value="">{l('ActiveBranchCostAndPrice', 'Aktif Şube Maliyeti + Standart Satış Fiyatı')}</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.displayName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{l('SalePrice', 'Satış Fiyatı')}</div>
                      <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                        ₺{costSummary.salePrice.toFixed(2)}
                      </div>
                      <div className="text-xs text-sky-700 mt-1 font-medium">{costSummary.priceSource}</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {costSummary.isDirectStockCost
                          ? 'Güncel Stok Maliyeti'
                          : costSummary.isCompositeCost
                            ? 'Güncel Kombo Maliyeti'
                            : 'Son Ürün Maliyeti'}
                      </div>
                      <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                        {costSummary.cost == null ? '—' : `₺${costSummary.cost.toFixed(2)}`}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{costSummary.costSource}</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{l('GrossMargin', 'Brüt Marj')}</div>
                      <div
                        className={`text-xl font-extrabold mt-1 font-mono ${costSummary.margin != null && costSummary.margin >= 30
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                          }`}
                      >
                        {costSummary.margin == null ? '—' : `%${costSummary.margin.toFixed(1)}`}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {costSummary.margin != null && costSummary.margin >= 30 ? 'Hedef marj aralığında' : 'Düşük marj uyarısı'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <TrendingUp size={16} className="text-emerald-600" />
                        <span>Maliyet Geçmişi Zaman Çizgisi ({history.length})</span>
                      </span>
                    </div>

                    {history.length > 0 ? (
                      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-emerald-200">
                        {history.slice(0, 10).map((item, idx) => {
                          const prevItem = history[idx + 1];
                          const diff = prevItem?.cost != null && item.cost != null ? item.cost - prevItem.cost : null;
                          return (
                            <div key={idx} className="relative group">
                              {/* Timeline dot */}
                              <div className="absolute -left-6 top-2 w-3 h-3 rounded-full bg-white border-2 border-emerald-600 group-hover:scale-125 transition-transform" />

                              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-emerald-300 transition-colors">
                                <div className="flex items-center justify-between gap-3 flex-wrap text-sm">
                                  <time dateTime={item.changedAt} className="font-bold text-slate-800">
                                    {item.changedAt ? new Date(item.changedAt).toLocaleString('tr-TR', {
                                      dateStyle: 'medium',
                                      timeStyle: 'short',
                                    }) : 'Tarih belirtilmedi'}
                                  </time>
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-base font-extrabold text-slate-900 font-mono">
                                      {item.cost == null ? '—' : `₺${item.cost.toFixed(2)}`}
                                    </span>
                                    {diff != null && diff !== 0 && (
                                      <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${diff > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                        }`}>
                                        {diff > 0 ? `+₺${diff.toFixed(2)}` : `-₺${Math.abs(diff).toFixed(2)}`}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {(item.recipeVersionName || item.sourceRecipeVersion || item.organizationUnitName) && (
                                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                                    {(item.recipeVersionName || item.sourceRecipeVersion) && (
                                      <span>Reçete: <strong>{item.recipeVersionName || item.sourceRecipeVersion}</strong></span>
                                    )}
                                    {item.organizationUnitName && (
                                      <>
                                        <span>•</span>
                                        <span>Şube: <strong>{item.organizationUnitName}</strong></span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-sm text-slate-500 p-6 rounded-2xl bg-slate-50 border border-dashed text-center flex flex-col items-center gap-2">
                        <History size={24} className="text-slate-400" />
                        <p className="font-medium">{l('NoCostHistoryForVariant', 'Bu varyanta ait geçmiş maliyet kaydı bulunmamaktadır.')}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: Allergens & Nutrition */}
              {activeTab === 'allergens' && selected && !isCreatingNew && canViewAllergens && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{l('AllergensAndNutrition', 'Alerjen ve Besin Değerleri')}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Reçete ve hammadde tanımlarından otomatik hesaplanır; manuel uyarılar bu kaynağa eklenir.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <strong className="text-slate-700 uppercase tracking-wider">Alerjenler</strong>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${allergenInfo?.isUnknown ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {allergenInfo?.isUnknown ? 'Bilinmiyor' : 'Reçeteden hesaplandı'}
                      </span>
                    </div>
                    {allergenInfo?.isUnknown ? (
                      <div role="alert" className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                        Aktif reçete bulunamadığı için alerjen ve besin bilgisi kesin değildir; boş liste “alerjen yok” anlamına gelmez.
                      </div>
                    ) : allergenInfo?.allergenNames?.length ? (
                      <div className="flex flex-wrap gap-2">
                        {allergenInfo.allergenNames.map((name) => (
                          <span key={name} className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                            {getAllergenLabel(name)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-600">{l('NoAllergenDeclarationInRecipeSources', 'Reçete kaynaklarında alerjen bildirimi bulunamadı.')}</div>
                    )}
                    <div className="text-xs text-slate-500">{l('SourceRecipeIngredientCalcPlusBranchNotes', 'Kaynak: reçete/ingredient hesabı + varsa şube manuel uyarıları.')}</div>

                    {allergenInfo?.crossContaminationNote && (
                      <div className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                        Çapraz bulaşma uyarısı: {allergenInfo.crossContaminationNote}
                      </div>
                    )}

                    {allergenInfo?.nutrition && (
                      <div className="grid grid-cols-4 gap-3 text-center text-xs pt-3 border-t border-slate-200">
                        <div className="p-3 bg-white rounded-xl border border-slate-200">
                          <div className="text-xs text-slate-500 font-medium">Kalori</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">{allergenInfo.nutrition.calories ?? '—'} kcal</div>
                        </div>
                        <div className="p-3 bg-white rounded-xl border border-slate-200">
                          <div className="text-xs text-slate-500 font-medium">Protein</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">{allergenInfo.nutrition.protein ?? '—'} g</div>
                        </div>
                        <div className="p-3 bg-white rounded-xl border border-slate-200">
                          <div className="text-xs text-slate-500 font-medium">{l('Fat', 'Yağ')}</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">{allergenInfo.nutrition.fat ?? '—'} g</div>
                        </div>
                        <div className="p-3 bg-white rounded-xl border border-slate-200">
                          <div className="text-xs text-slate-500 font-medium">Karbonhidrat</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">{allergenInfo.nutrition.carbs ?? '—'} g</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {canManageAllergenOverride && (
                    <div className="p-4 rounded-2xl border border-slate-200 space-y-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">{l('AddManualAllergenWarningNote', 'Manuel Alerjen Uyarısı / Not Ekleme')}</span>
                      <p className="text-xs text-slate-500">{l('EntryAddedAsBranchAllergenWarning', 'Girilen bilgi türetilen alerjenleri silmez; şube uyarısı olarak eklenir.')}</p>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-2">
                          Alerjenler ({manualAllergens.length} seçili)
                        </label>
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Manuel alerjenler">
                          {ALLERGEN_OPTIONS.map((allergen) => {
                            const isSelected = manualAllergens.includes(allergen.value);
                            return (
                              <button
                                key={allergen.value}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleToggleManualAllergen(allergen.value)}
                                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${isSelected
                                  ? 'bg-amber-500/15 text-amber-900 border-amber-400 font-semibold shadow-xs'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                                  }`}
                              >
                                {isSelected && <Check className="w-4 h-4 text-amber-700" />}
                                <span>{allergen.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Çapraz Bulaşma Notu
                        </label>
                        <input
                          type="text"
                          value={crossContaminationNote}
                          onChange={(e) => setCrossContaminationNote(e.target.value)}
                          placeholder={l('ExampleAllergenNote', 'Örn: Eser miktarda susam içerebilir.')}
                          className="form-input text-sm w-full py-2.5 px-3.5 rounded-xl"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveAllergenOverride}
                        className="btn btn-secondary text-xs py-2 px-4 rounded-xl cursor-pointer"
                      >
                        Alerjen Bilgisini Kaydet
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: Composite Product Components */}
              {activeTab === 'components' && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-200">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                        <Layers size={16} className="text-violet-600" />
                        <span>Bileşen Varyantları ({componentRows.length} Bileşen)</span>
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Bu kombo ürünün içeriğini oluşturan alt ürün varyantlarını ve miktarlarını belirleyin.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddComponentRow}
                      className="btn btn-primary text-xs flex items-center gap-1.5 py-2 px-3.5 bg-violet-600 hover:bg-violet-700 rounded-xl cursor-pointer"
                    >
                      <Plus size={15} />
                      <span>{l('AddNewComponent', 'Yeni Bileşen Ekle')}</span>
                    </button>
                  </div>

                  {/* Business Rules Info Banner */}
                  <div className="p-3.5 rounded-xl bg-violet-50/70 border border-violet-200 text-xs text-violet-950 flex items-start gap-3">
                    <Info size={18} className="text-violet-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-sm">{l('CompositeStockBehaviorAndRules', 'Composite Stok Davranışı ve Kurallar')}</p>
                      <p className="text-xs text-violet-800 leading-relaxed">
                        Composite ürünler <strong>{l('NotARecipe', 'Reçete değildir')}</strong>; POS siparişinde doğrudan teslim edilebilir.
                        Stok tüketimi sipariş anında backend bileşen çözümleyicisi tarafından alt bileşenlerin stok moduna göre otomatik yapılır. İstemci tarafında tahmini stok hesabı yapılmaz.
                      </p>
                      <p className="text-xs text-violet-800 leading-relaxed">
                        <strong>Full-Replace Bilgilendirmesi:</strong> Kaydettiğiniz liste, mevcut bileşen listesinin tamamının yerine geçer.
                      </p>
                    </div>
                  </div>

                  {/* Component Rows List */}
                  {componentRows.length === 0 ? (
                    <div className="p-10 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/60 space-y-3">
                      <Layers className="mx-auto text-slate-400" size={36} />
                      <p className="text-sm font-bold text-slate-700">{l('NoComponentAddedYet', 'Henüz bileşen eklenmemiş')}</p>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        Bu kombo ürün için en az bir alt ürün varyantı ekleyiniz.
                      </p>
                      <button
                        type="button"
                        onClick={handleAddComponentRow}
                        className="btn btn-secondary text-xs mt-2 py-2 px-3.5 rounded-xl cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>{l('AddFirstComponent', 'İlk Bileşeni Ekle')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                        <div className="grid grid-cols-12 gap-3 p-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase tracking-wider">
                          <span className="col-span-1 text-center">#</span>
                          <span className="col-span-6">{l('ComponentProductVariant', 'Bileşen Ürün Varyantı *')}</span>
                          <span className="col-span-2 text-center">Stok Modu</span>
                          <span className="col-span-2 text-center">Miktar *</span>
                          <span className="col-span-1 text-right pr-2">Sil</span>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {componentRows.map((row, index) => {
                            const selectedVariant = lookupVariants.find(
                              (v) => v.id === row.componentProductVariantId
                            );
                            const isSelf = row.componentProductVariantId === selected?.id;

                            return (
                              <div
                                key={index}
                                className={`grid grid-cols-12 gap-3 p-3 items-center transition-colors ${row.error || isSelf ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'
                                  }`}
                              >
                                <span className="col-span-1 text-center text-xs font-bold text-slate-400">
                                  {index + 1}
                                </span>

                                <div className="col-span-6 min-w-0">
                                  <select
                                    value={row.componentProductVariantId}
                                    onChange={(e) =>
                                      handleUpdateComponentRow(
                                        index,
                                        'componentProductVariantId',
                                        e.target.value
                                      )
                                    }
                                    className="form-select text-xs w-full font-medium py-2 px-3 rounded-xl"
                                  >
                                    <option value="" disabled>
                                      -- Ürün Varyantı Seçin --
                                    </option>
                                    {lookupVariants
                                      .filter((v) => v.id !== selected?.id)
                                      .map((v) => (
                                        <option key={v.id} value={v.id}>
                                          [{v.productName}] {v.variantName} ({v.variantCode}) - ₺
                                          {v.price.toFixed(2)}
                                        </option>
                                      ))}
                                  </select>
                                  {isSelf && (
                                    <p className="text-xs text-rose-600 mt-1 font-bold">
                                      Varyant kendisini bileşen olarak içeremez.
                                    </p>
                                  )}
                                  {selectedVariant && (
                                    <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500">
                                      <span>Birim: <strong>{selectedVariant.unit}</strong></span>
                                      <span>•</span>
                                      <span>Fiyat: <strong>₺{selectedVariant.price.toFixed(2)}</strong></span>
                                    </div>
                                  )}
                                </div>

                                <div className="col-span-2 flex justify-center">
                                  {selectedVariant ? (
                                    getStockModeBadge(selectedVariant.stockMode)
                                  ) : (
                                    <span className="text-xs text-slate-400">-</span>
                                  )}
                                </div>

                                <div className="col-span-2">
                                  <input
                                    type="number"
                                    min="0.001"
                                    step="any"
                                    value={row.quantity}
                                    onChange={(e) =>
                                      handleUpdateComponentRow(
                                        index,
                                        'quantity',
                                        e.target.value === '' ? '' : Number(e.target.value)
                                      )
                                    }
                                    className={`form-input text-xs w-full text-center font-bold py-2 rounded-xl ${row.error ? 'border-rose-400 bg-rose-50' : ''
                                      }`}
                                  />
                                  {row.error && (
                                    <span className="text-xs text-rose-600 block text-center mt-0.5 font-medium">
                                      {row.error}
                                    </span>
                                  )}
                                </div>

                                <div className="col-span-1 flex justify-end pr-2">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveComponentRow(index)}
                                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                                    title={l('DeleteLine', 'Satırı Sil')}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Pre-save Full-Replace Diff Summary */}
                  {componentDiff.hasChanges && (
                    <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-2 text-sky-900">
                      <div className="font-bold text-sm flex items-center gap-1.5">
                        <Info size={16} className="text-sky-600" />
                        <span>{l('ChangeSummaryFullReplacePreview', 'Değişiklik Özeti (Full-Replace Önizleme)')}</span>
                      </div>
                      <div className="text-xs text-sky-800 space-y-1 pl-5">
                        {componentDiff.added.map((item, i) => {
                          const v = lookupVariants.find((x) => x.id === item.variantId);
                          return (
                            <p key={i}>
                              <strong className="text-emerald-700">+ Eklenecek:</strong> {v?.productName} - {v?.variantName} ({item.quantity} adet)
                            </p>
                          );
                        })}
                        {componentDiff.removed.map((item, i) => {
                          const v = lookupVariants.find((x) => x.id === item.variantId);
                          return (
                            <p key={i}>
                              <strong className="text-rose-700">{l('ToBeRemoved', '- Çıkarılacak:')}</strong> {v?.productName || item.variantId} - {v?.variantName || ''}
                            </p>
                          );
                        })}
                        {componentDiff.changed.map((item, i) => {
                          const v = lookupVariants.find((x) => x.id === item.variantId);
                          return (
                            <p key={i}>
                              <strong className="text-indigo-700">{l('QuantityWillChange', '~ Miktar Değişecek:')}</strong> {v?.productName} - {v?.variantName} ({item.oldQty} ➔ {item.newQty})
                            </p>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleResetComponents}
                      disabled={componentsSaving}
                      className="btn btn-secondary text-xs py-2 px-4 rounded-xl cursor-pointer"
                    >
                      Değişiklikleri Sıfırla
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveComponents}
                      disabled={componentsSaving || componentRows.length === 0}
                      className="btn btn-primary text-xs flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 py-2 px-4 rounded-xl cursor-pointer"
                    >
                      <Save size={15} />
                      <span>{componentsSaving ? 'Kaydediliyor...' : 'Bileşenleri Kaydet (Full-Replace)'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 6: Barcodes */}
              {activeTab === 'barcodes' && selected && !isCreatingNew && (
                <div className="animate-in fade-in duration-150">
                  <VariantBarcodeTab
                    variantId={selected.id}
                    variantCode={selected.code}
                    canManage={canUpdateVariants}
                    onSuccess={onSuccess}
                    onError={onError}
                  />
                </div>
              )}
            </main>
          </div>
        )}
      </Drawer>

      {/* Cell Price Edit Modal & Change Summary */}
      {cellEditing && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="min-w-0">
                <h4 className="text-base font-bold text-slate-900 truncate">
                  Fiyat Düzenle: {cellEditing.branchName}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 font-normal">
                  {getChannelLabel(cellEditing.salesChannel)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCellEditing(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Kapat"
              >
                <X size={18} />
              </button>
            </div>

            {/* Current Status Overview */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-500 block text-xs">Mevcut Efektif Fiyat:</span>
                <span className="font-black text-slate-900 text-base font-mono mt-0.5 block">
                  ₺{cellEditing.currentEffectivePrice.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-xs">{l('PriceSource', 'Fiyat Kaynağı:')}</span>
                <span className="inline-block px-2 py-0.5 mt-1 rounded text-xs font-bold bg-white border border-slate-200 text-slate-700">
                  {cellEditing.currentSourceBadge}
                </span>
              </div>
            </div>

            {/* New Price Input */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Yeni Satış Fiyatı (₺ / TRY) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={cellPriceInput}
                onChange={(e) =>
                  setCellPriceInput(e.target.value === '' ? '' : Number(e.target.value))
                }
                placeholder={l('ExamplePrice250', 'Örn: 250.00')}
                className="form-input text-base w-full font-bold text-slate-900 py-2.5 px-3.5 rounded-xl font-mono"
                autoFocus
              />
              {cellPriceInput !== '' && Number(cellPriceInput) < 0 && (
                <p className="text-xs text-rose-600 mt-1 font-semibold">
                  Fiyat negatif olamaz.
                </p>
              )}
            </div>

            {/* Before-Save Change Summary */}
            {cellPriceInput !== '' && Number(cellPriceInput) >= 0 && (
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1.5 text-sky-900">
                <div className="font-bold flex items-center gap-1.5 text-xs">
                  <Info size={15} className="text-sky-600" />
                  <span>{l('ChangeSummary', 'Değişiklik Özeti')}</span>
                </div>
                <p className="text-xs text-sky-800 leading-relaxed">
                  <strong>{cellEditing.branchName}</strong> ({getChannelLabel(cellEditing.salesChannel)}):{' '}
                  <span className="line-through text-slate-500">
                    ₺{cellEditing.currentEffectivePrice.toFixed(2)} ({cellEditing.currentSourceBadge})
                  </span>{' '}
                  ➔{' '}
                  <span className="font-bold text-sky-950 font-mono">
                    ₺{Number(cellPriceInput).toFixed(2)} (
                    {cellEditing.salesChannel == null ? 'varyant+şube' : 'varyant+şube+kanal'})
                  </span>
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-3">
              <div>
                {cellEditing.existingPriceId && (
                  <button
                    type="button"
                    onClick={handleDeleteCellPrice}
                    className="btn btn-danger text-xs py-2 px-3.5 rounded-xl cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>{l('ResetToDefault', 'Varsayılana Sıfırla')}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setCellEditing(null)}
                  className="btn btn-secondary text-xs py-2 px-4 rounded-xl cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleSaveCellPrice}
                  disabled={cellPriceInput === '' || Number(cellPriceInput) < 0}
                  className="btn btn-primary text-xs py-2 px-4 rounded-xl cursor-pointer"
                >
                  <Save size={14} />
                  <span>{l('SavePrice', 'Fiyatı Kaydet')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title={l('DeleteVariant', 'Varyantı Sil')}
        message={`"${selected?.name || selected?.code}" varyantını silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
      />
    </>
  );
}
