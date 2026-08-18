import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Trash2,
  Save,
  Check,
  CheckCircle2,
  XCircle,
  AlertCircle,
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
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  ingredientService,
  organizationUnitService,
  productService,
  type IngredientDefinitionLookupDto,
  type ProductDto,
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

interface Props {
  isOpen: boolean;
  product: ProductDto | null;
  onClose: () => void;
  onSuccess: () => void;
  onError: (message: string) => void;
}

type TabType = 'general' | 'branches_pricing' | 'cost' | 'allergens' | 'components';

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
  const [componentsError, setComponentsError] = useState<string | null>(null);
  const [componentsSuccess, setComponentsSuccess] = useState<string | null>(null);

  // Form Controls
  const [costBranchId, setCostBranchId] = useState('');
  const [manualAllergens, setManualAllergens] = useState('');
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

  // Load Main Variants List & Lookups
  const load = useCallback(async (selectVariantId?: string) => {
    if (!product) return;
    setLoading(true);
    try {
      const [listRes, contextRes, ingredientsRes] = await Promise.all([
        productVariantService.getList(product.id).catch(() => []),
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
        ingredientService.getIngredientDefinitionsLookup().catch(() => []),
      ]);

      setVariants(listRes);
      setBranches((contextRes.accessibleOrganizationUnits ?? []).map((x) => ({ id: x.id, displayName: x.displayName || x.id })));
      setIngredientDefinitions(ingredientsRes);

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
    });

    try {
      const [nextPrices, nextBranches, nextHistory, nextAllergens, nextComponents] = await Promise.all([
        productVariantPriceService.getList(variant.id).catch(() => []),
        productVariantService.getOrganizationUnitIds(variant.id).catch(() => []),
        productVariantService.getCostHistory(variant.id).catch(() => []),
        canViewAllergens ? productAllergenService.get(product.id).catch(() => null) : Promise.resolve(null),
        variant.stockMode === ProductStockMode.Composite ? productVariantService.getComponents(variant.id).catch(() => []) : Promise.resolve([]),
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
      setComponentsError(null);
      setComponentsSuccess(null);
      setManualAllergens(nextAllergens?.allergenNames?.join(', ') ?? '');
      setCrossContaminationNote(nextAllergens?.crossContaminationNote ?? '');
    } catch {
      // Sub-resource failures are caught gracefully and do not block variant editing
    } finally {
      setSubResourceLoading(false);
    }
  }, [canViewAllergens, product]);

  // Load Available Product Variants for Component Selection
  const loadLookupVariants = useCallback(async () => {
    try {
      const prodRes = await productService.getList({ maxResultCount: 200, isActive: true }).catch(() => ({ items: [] }));
      const prods = prodRes?.items || [];
      const nested = await Promise.all(
        prods.map(async (p) => {
          try {
            const vars = await productVariantService.getList(p.id);
            if (vars && vars.length > 0) {
              return vars.map((v) => ({
                id: v.id,
                productId: p.id,
                productName: p.name,
                variantName: v.name || v.code,
                variantCode: v.code || '',
                price: v.price,
                unit: v.unit || '',
                stockMode: v.stockMode ?? ProductStockMode.Recipe,
              }));
            }
            return [
              {
                id: p.id,
                productId: p.id,
                productName: p.name,
                variantName: p.name,
                variantCode: p.code || '',
                price: p.price,
                unit: p.unit || '',
                stockMode: p.stockMode ?? ProductStockMode.Recipe,
              },
            ];
          } catch {
            return [
              {
                id: p.id,
                productId: p.id,
                productName: p.name,
                variantName: p.name,
                variantCode: p.code || '',
                price: p.price,
                unit: p.unit || '',
                stockMode: p.stockMode ?? ProductStockMode.Recipe,
              },
            ];
          }
        })
      );
      setLookupVariants(nested.flat());
    } catch (err) {
      console.warn('Failed to load lookup variants:', err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadLookupVariants();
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
      setComponentsError(null);
      setComponentsSuccess(null);
      setManualAllergens('');
      setCrossContaminationNote('');
    }
  }, [selected, isCreatingNew, product, loadVariantDetails]);

  // Component Row Management Handlers
  const handleAddComponentRow = () => {
    setComponentsError(null);
    setComponentsSuccess(null);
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
    setComponentsError(null);
    setComponentsSuccess(null);
    setComponentRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateComponentRow = (
    index: number,
    field: 'componentProductVariantId' | 'quantity',
    value: string | number
  ) => {
    setComponentsError(null);
    setComponentsSuccess(null);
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
    setComponentsError(null);
    setComponentsSuccess(null);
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
    setComponentsError(null);
    setComponentsSuccess(null);

    // Validation 1: All rows must have a variant selected
    const hasEmpty = componentRows.some((r) => !r.componentProductVariantId);
    if (hasEmpty) {
      setComponentsError('Tüm bileşen satırlarında bir ürün varyantı seçilmelidir.');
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
      setComponentsError('Bileşen miktarları sıfırdan büyük pozitif bir değer olmalıdır.');
      return;
    }

    // Validation 3: Duplicate variant detection
    const seen = new Set<string>();
    for (const r of updatedRows) {
      if (seen.has(r.componentProductVariantId)) {
        setComponentsError('Aynı ürün varyantı bileşen listesine birden fazla kez eklenemez.');
        return;
      }
      seen.add(r.componentProductVariantId);
    }

    // Validation 4: Self-referencing forbidden
    if (updatedRows.some((r) => r.componentProductVariantId === selected.id)) {
      setComponentsError('Bir varyant kendisini doğrudan bileşen olarak içeremez.');
      return;
    }

    setComponentsSaving(true);
    try {
      const payload: SetProductComponentDto[] = updatedRows.map((r) => ({
        componentProductVariantId: r.componentProductVariantId,
        quantity: Number(r.quantity),
      }));

      const saved = await productVariantService.setComponents(selected.id, payload);
      setComponents(saved);
      setInitialComponents(saved);
      setComponentRows(
        saved.map((c) => ({
          id: c.id,
          componentProductVariantId: c.componentProductVariantId,
          quantity: c.quantity,
        }))
      );
      setComponentsSuccess('Bileşen listesi başarıyla güncellendi (Full-Replace).');
      onSuccess();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Bileşenler kaydedilemedi.');
      setComponentsError(parsed.message);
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
      (a, b) => new Date(b.snapshotTime ?? 0).getTime() - new Date(a.snapshotTime ?? 0).getTime()
    )[0];
    const cost = latestCost?.cost;
    return {
      salePrice,
      cost,
      costCurrency: latestCost?.currency || product?.currency || 'TRY',
      currency: branchPrice ? selected?.currency ?? 'TRY' : selected?.currency ?? 'TRY',
      priceSource: branchPrice ? 'Varyant + şube fiyatı' : 'Varyant standart satış fiyatı',
      margin: typeof cost === 'number' && salePrice > 0 ? ((salePrice - cost) / salePrice) * 100 : null,
    };
  }, [costBranchId, prices, selected, history, product?.currency]);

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
      if (selected && !isCreatingNew) {
        await productVariantService.update(selected.id, form);
        await load(selected.id);
      } else {
        const created = await productVariantService.create(product.id, {
          ...form,
          code: newVariantCode.trim() || `${product.code ?? 'PRD'}-${Date.now().toString().slice(-4)}`,
          currency: product.currency || 'TRY',
        });
        setIsCreatingNew(false);
        await load(created.id);
      }
      onSuccess();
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
      onSuccess();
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
      await productVariantService.delete(selected.id);
      setDeleteConfirmOpen(false);
      setSelected(null);
      await load();
      onSuccess();
    } catch (error) {
      onError(parseApiError(error, 'Varyant silinemedi.').message);
    }
  };

  const handleToggleActive = async () => {
    if (!selected) return;
    try {
      if (selected.isActive) {
        await productVariantService.deactivate(selected.id);
      } else {
        await productVariantService.activate(selected.id);
      }
      await load(selected.id);
      onSuccess();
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
      onSuccess();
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
      onSuccess();
    } catch (error) {
      onError(parseApiError(error, 'Şube/kanal fiyatı silinemedi.').message);
    }
  };

  const handleSaveAllergenOverride = async () => {
    if (!selected) return;
    try {
      await productAllergenService.updateManualInfo(product.id, {
        allergenNames: manualAllergens.split(',').map((x) => x.trim()).filter(Boolean),
        crossContaminationNote: crossContaminationNote.trim() || null,
      });
      const updated = await productAllergenService.get(product.id).catch(() => null);
      setAllergenInfo(updated);
      onSuccess();
    } catch (error) {
      onError(parseApiError(error, 'Alerjen bilgisi güncellenemedi.').message);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={`${product.name} · Varyant Yönetimi`}
        subtitle="Ürün varyantları, şube/kanal fiyat matrisi ve stok bağlantıları"
        icon={Package}
        widthClass="max-w-4xl"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-500">
            <Loader2 className="animate-spin text-emerald-600 mb-3" size={32} />
            <p className="text-sm font-medium">Varyantlar yükleniyor...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                      isCreatingNew
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                  >
                    <Plus size={14} />
                    <span>Yeni</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
                {variants.map((variant) => {
                  const isSelected = selected?.id === variant.id && !isCreatingNew;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleSelectVariant(variant)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/70 shadow-xs ring-1 ring-emerald-500'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {variant.name || variant.code}
                        </span>
                        {variant.isDefault && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Varsayılan
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{variant.code}</span>
                        <span className="font-bold text-slate-900">
                          ₺{variant.price.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-100 text-[10px]">
                        <StatusBadge
                          status={variant.isActive ? 'success' : 'neutral'}
                          label={variant.isActive ? 'Aktif' : 'Pasif'}
                        />
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-600 font-medium truncate">
                          {ProductStockMode[variant.stockMode] || 'Reçeteli'}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {variants.length === 0 && !isCreatingNew && (
                  <div className="p-4 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                    Kayıtlı varyant bulunamadı.
                  </div>
                )}
              </div>
            </aside>

            {/* Right Pane: Variant Editor & Sub-Panels */}
            <main className="space-y-5">
              {/* Product - Variant Name Preview Banner */}
              {(selected || isCreatingNew) && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag size={15} className="text-emerald-600 shrink-0" />
                    <span className="text-slate-500 font-medium shrink-0">Katalog Önizlemesi:</span>
                    <strong className="text-slate-900 truncate" data-testid="variant-preview-name">
                      {currentVariantPreview}
                    </strong>
                  </div>
                  <span className="text-[11px] text-slate-500 shrink-0 hidden sm:inline-block">
                    {variants.length <= 1 ? 'Tek Varyant (Sade Ad)' : `${variants.length} Varyant (Ürün - Varyant)`}
                  </span>
                </div>
              )}

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('general')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    activeTab === 'general'
                      ? 'bg-slate-900 text-white'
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
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        activeTab === 'branches_pricing'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Şubeler ve Fiyatlar ({branchIds.length} Şube)
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('cost')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        activeTab === 'cost'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Maliyet & Marj
                    </button>

                    {canViewAllergens && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('allergens')}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                          activeTab === 'allergens'
                            ? 'bg-slate-900 text-white'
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
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1 ${
                          activeTab === 'components'
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Layers size={13} />
                        <span>Bileşenler ({components.length})</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* TAB 1: General Form */}
              {activeTab === 'general' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {isCreatingNew && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Varyant Kodu *
                        </label>
                        <input
                          type="text"
                          value={newVariantCode}
                          onChange={(e) => setNewVariantCode(e.target.value.toUpperCase())}
                          placeholder="Örn: BURGER-S"
                          className="form-input text-xs w-full font-mono"
                          disabled={!canCreateVariants}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Varyant Adı
                      </label>
                      <input
                        type="text"
                        value={form.name ?? ''}
                        onChange={(e) => setForm({ ...form, name: e.target.value || null })}
                        placeholder="Örn: Küçük Boy / 200g"
                        className="form-input text-xs w-full"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Standart Satış Fiyatı (₺) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                        className="form-input text-xs w-full font-bold text-slate-900"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Birim *
                      </label>
                      <input
                        type="text"
                        value={form.unit}
                        onChange={(e) => setForm({ ...form, unit: e.target.value })}
                        className="form-input text-xs w-full"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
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
                        className="form-select text-xs w-full"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      >
                        <option value={ProductStockMode.Recipe}>Reçeteli Üretim (Mutfak / Hazırlık)</option>
                        <option value={ProductStockMode.DirectStockLink}>Doğrudan Stok Bağlantısı (Kutu/Şişe vb.)</option>
                        <option value={ProductStockMode.None}>Stoksuz / Hizmet</option>
                        <option value={ProductStockMode.Composite}>Kombo / Paket Ürün</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Görüntüleme Sırası
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.displayOrder}
                        onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                        className="form-input text-xs w-full"
                        disabled={selected ? !canUpdateVariants : !canCreateVariants}
                      />
                    </div>
                  </div>

                  {/* Composite Guide Card */}
                  {form.stockMode === ProductStockMode.Composite && (
                    <div className="p-3.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-900 text-xs flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Layers size={16} className="text-violet-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold block">Kombo / Bileşik Ürün Modu</span>
                          <span className="text-[11px] text-violet-700 leading-relaxed">
                            Bu varyant alt ürün varyantlarından (kombo menü) oluşmaktadır. Alt bileşenleri ve miktarlarını 'Bileşenler' sekmesinden ekleyin ve yönetin.
                          </span>
                        </div>
                      </div>
                      {!isCreatingNew && selected && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('components')}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-violet-600 text-white hover:bg-violet-700 transition-colors shrink-0"
                        >
                          Bileşenleri Yönet ({components.length})
                        </button>
                      )}
                    </div>
                  )}

                  {/* Direct Stock Link Configuration Box */}
                  {form.stockMode === ProductStockMode.DirectStockLink && (
                    <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/50 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                        <Scale size={16} className="text-sky-600" />
                        <span>Doğrudan Stok Malzemesi & Tüketim Birimi</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                            className="form-select text-xs w-full"
                          >
                            <option value="">Malzeme seçin</option>
                            {ingredientDefinitions.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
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
                            placeholder="Örn: 1.0"
                            className="form-input text-xs w-full"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Uyumlu Birim *
                          </label>
                          <select
                            value={form.stockUnitCode ?? ''}
                            onChange={(e) => setForm({ ...form, stockUnitCode: e.target.value || null })}
                            className="form-select text-xs w-full"
                          >
                            <option value="">Birim seçin</option>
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
                  <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      {((selected && canUpdateVariants) || (isCreatingNew && canCreateVariants)) && (
                        <button
                          type="button"
                          onClick={handleSaveVariant}
                          disabled={saving}
                          className="btn btn-primary text-xs"
                        >
                          <Save size={14} />
                          <span>{saving ? 'Kaydediliyor...' : isCreatingNew ? 'Varyant Oluştur' : 'Değişiklikleri Kaydet'}</span>
                        </button>
                      )}

                      {selected && !isCreatingNew && canUpdateVariants && (
                        <button
                          type="button"
                          onClick={handleToggleActive}
                          className="btn btn-secondary text-xs"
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
                        className="btn btn-danger text-xs"
                        title={variants.length <= 1 ? 'Son kalan varyant silinemez' : 'Varyantı sil'}
                      >
                        <Trash2 size={14} />
                        <span>Varyantı Sil</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Branches & Channel Pricing Matrix */}
              {activeTab === 'branches_pricing' && selected && !isCreatingNew && (
                <div className="space-y-4">
                  {/* Top Bar: Title & Batch Actions */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Şube ve Satış Kanalı Fiyat Matrisi</h4>
                      <p className="text-[11px] text-slate-500">
                        Varyant standart satış fiyatı: <strong>₺{selected.price.toFixed(2)}</strong>. Şube bazında aç/kapa yapabilir veya kanala özel fiyat tanımlayabilirsiniz.
                      </p>
                    </div>
                    {canUpdateVariants && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBranchIds(branches.map((b) => b.id))}
                          className="btn btn-secondary text-xs py-1 px-2.5"
                        >
                          Tümünü Aç
                        </button>
                        <button
                          type="button"
                          onClick={() => setBranchIds([])}
                          className="btn btn-secondary text-xs py-1 px-2.5"
                        >
                          Tümünü Kapat
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Backend Dependency / POS Notice Banner */}
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900">
                    <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Backend Bağımlılığı & Efektif Fiyat Çözümleme</p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        Satış kanalı bazlı fiyatlar (Hiyerarşi: <code>şube+kanal ➔ şube/genel ➔ varyant varsayılanı</code>) sipariş ve ödeme aşamalarında backend tarafından doğrulanır. POS önizleme ekranı şube genel fiyatını baz alır.
                      </p>
                    </div>
                  </div>

                  {/* Save Branch Availability Changes Banner */}
                  {canUpdateVariants && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <span className="text-slate-600 font-medium">
                        Şube Durum Değişikliği: Açılacak {branchChanges.opened} · Kapanacak {branchChanges.closed}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveBranches}
                        disabled={branchChanges.opened + branchChanges.closed === 0}
                        className="btn btn-primary text-xs"
                      >
                        <Save size={13} />
                        <span>Şube Kullanılabilirliğini Kaydet</span>
                      </button>
                    </div>
                  )}

                  {/* Matrix Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-xs text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3">Şube</th>
                          <th className="py-2.5 px-2 text-center">Durum</th>
                          <th className="py-2.5 px-3 text-right">
                            <div>Varsayılan Şube Fiyatı</div>
                            <div className="text-[9px] font-normal text-slate-500 lowercase">Tüm kanallar (null)</div>
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            <div>Restoran / Masada</div>
                            <div className="text-[9px] font-normal text-slate-500">InStore (1)</div>
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            <div>Telefon / Gel-Al</div>
                            <div className="text-[9px] font-normal text-slate-500">Phone (2)</div>
                          </th>
                          <th className="py-2.5 px-3 text-right">
                            <div>Online Platform</div>
                            <div className="text-[9px] font-normal text-slate-500">OnlinePlatform (3)</div>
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
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={isOpen}
                                    onChange={() => handleToggleBranch(branch.id)}
                                    disabled={!canUpdateVariants}
                                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                  />
                                  <span>{branch.displayName}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${
                                    isOpen
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : 'bg-slate-100 text-slate-500 border-slate-200'
                                  }`}
                                >
                                  {isOpen ? 'Satışa Açık' : 'Kapalı'}
                                </span>
                              </td>
                              {/* Cell: Null (All channels) */}
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex flex-col items-end gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-900">
                                      ₺{defaultPriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, null)}
                                        title="Varsayılan şube fiyatını düzenle"
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                      >
                                        <SquarePen size={13} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${
                                      defaultPriceRes.badge === 'varyant+şube'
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
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex flex-col items-end gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-900">
                                      ₺{inStorePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.InStore)}
                                        title="InStore fiyatını düzenle"
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                      >
                                        <SquarePen size={13} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${
                                      inStorePriceRes.badge === 'varyant+şube+kanal'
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
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex flex-col items-end gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-900">
                                      ₺{phonePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.Phone)}
                                        title="Phone fiyatını düzenle"
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                      >
                                        <SquarePen size={13} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${
                                      phonePriceRes.badge === 'varyant+şube+kanal'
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
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex flex-col items-end gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-900">
                                      ₺{onlinePriceRes.price.toFixed(2)}
                                    </span>
                                    {canUpdateVariants && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenCellEditor(branch, SalesChannel.OnlinePlatform)}
                                        title="OnlinePlatform fiyatını düzenle"
                                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                      >
                                        <SquarePen size={13} />
                                      </button>
                                    )}
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${
                                      onlinePriceRes.badge === 'varyant+şube+kanal'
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

              {/* TAB 4: Cost History & Margins */}
              {activeTab === 'cost' && selected && !isCreatingNew && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <History size={16} className="text-emerald-600" />
                      <span>Reçete Maliyeti & Brüt Kâr Marjı</span>
                    </h4>
                    <select
                      value={costBranchId}
                      onChange={(e) => setCostBranchId(e.target.value)}
                      className="form-select text-xs"
                    >
                      <option value="">Standart Satış Fiyatı</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.displayName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-semibold text-slate-500">Satış Fiyatı</div>
                      <div className="text-lg font-black text-slate-900">
                        ₺{costSummary.salePrice.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-sky-700 mt-0.5">{costSummary.priceSource}</div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-semibold text-slate-500">Son Reçete Maliyeti</div>
                      <div className="text-lg font-black text-slate-900">
                        {costSummary.cost == null ? '—' : `₺${costSummary.cost.toFixed(2)}`}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-semibold text-slate-500">Brüt Marj</div>
                      <div
                        className={`text-lg font-black ${
                          costSummary.margin != null && costSummary.margin >= 30
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {costSummary.margin == null ? '—' : `%${costSummary.margin.toFixed(1)}`}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <TrendingUp size={14} className="text-emerald-600" />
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
                              <div className="absolute -left-6 top-1.5 w-3 h-3 rounded-full bg-white border-2 border-emerald-600 group-hover:scale-125 transition-transform" />

                              <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-emerald-300 transition-colors">
                                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                                  <span className="font-bold text-slate-800">
                                    {item.snapshotTime ? new Date(item.snapshotTime).toLocaleString('tr-TR', {
                                      dateStyle: 'medium',
                                      timeStyle: 'short',
                                    }) : 'Tarih belirtilmedi'}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-black text-slate-900">
                                      {item.cost == null ? '—' : `₺${item.cost.toFixed(2)}`}
                                    </span>
                                    {diff != null && diff !== 0 && (
                                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                        diff > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                      }`}>
                                        {diff > 0 ? `+₺${diff.toFixed(2)}` : `-₺${Math.abs(diff).toFixed(2)}`}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {(item.recipeVersionName || item.sourceRecipeVersion || item.organizationUnitName) && (
                                  <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
                                    {(item.recipeVersionName || item.sourceRecipeVersion) && (
                                      <span>Reçete: {item.recipeVersionName || item.sourceRecipeVersion}</span>
                                    )}
                                    {item.organizationUnitName && (
                                      <>
                                        <span>•</span>
                                        <span>Şube: {item.organizationUnitName}</span>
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
                      <div className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-dashed text-center flex flex-col items-center gap-1.5">
                        <History size={20} className="text-slate-400" />
                        <p>Bu varyanta ait geçmiş maliyet kaydı bulunmamaktadır.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: Allergens & Nutrition */}
              {activeTab === 'allergens' && selected && !isCreatingNew && canViewAllergens && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Alerjen ve Besin Değerleri</h4>
                    <p className="text-[11px] text-slate-500">
                      Reçete/ingredient bilgisinden hesaplanır; manuel uyarılar bu kaynağa eklenir, onu gizlemez.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <strong className="text-slate-700">Alerjenler</strong>
                      <span className={`px-2 py-0.5 rounded-full font-bold ${allergenInfo?.isUnknown ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {allergenInfo?.isUnknown ? 'Bilinmiyor' : 'Reçeteden hesaplandı'}
                      </span>
                    </div>
                    {allergenInfo?.isUnknown ? (
                      <div role="alert" className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                        Aktif reçete bulunamadığı için alerjen ve besin bilgisi kesin değildir; boş liste “alerjen yok” anlamına gelmez.
                      </div>
                    ) : allergenInfo?.allergenNames?.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {allergenInfo.allergenNames.map((name) => <span key={name} className="px-2 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">{name}</span>)}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-600">Reçete kaynaklarında alerjen bildirimi bulunamadı.</div>
                    )}
                    <div className="text-[11px] text-slate-500">Kaynak: reçete/ingredient hesabı + varsa şube manuel uyarıları.</div>

                    {allergenInfo?.crossContaminationNote && (
                      <div className="text-xs text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                        Çapraz bulaşma uyarısı: {allergenInfo.crossContaminationNote}
                      </div>
                    )}

                    {allergenInfo?.nutrition && (
                      <div className="grid grid-cols-4 gap-2 text-center text-xs pt-2 border-t border-slate-200">
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <div className="text-[10px] text-slate-500">Kalori</div>
                          <div className="font-bold">{allergenInfo.nutrition.calories ?? '—'} kcal</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <div className="text-[10px] text-slate-500">Protein</div>
                          <div className="font-bold">{allergenInfo.nutrition.protein ?? '—'} g</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <div className="text-[10px] text-slate-500">Yağ</div>
                          <div className="font-bold">{allergenInfo.nutrition.fat ?? '—'} g</div>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <div className="text-[10px] text-slate-500">Karbonhidrat</div>
                          <div className="font-bold">{allergenInfo.nutrition.carbs ?? '—'} g</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {canManageAllergenOverride && (
                    <div className="p-3.5 rounded-xl border border-slate-200 space-y-3">
                      <span className="text-xs font-bold text-slate-800">Manuel Alerjen Uyarısı / Not Ekleme</span>
                      <p className="text-[11px] text-slate-500">Girilen bilgi türetilen alerjenleri silmez; şube uyarısı olarak eklenir.</p>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Alerjenler (virgülle ayırın)
                        </label>
                        <input
                          type="text"
                          value={manualAllergens}
                          onChange={(e) => setManualAllergens(e.target.value)}
                          placeholder="Örn: Gluten, Süt, Fıstık"
                          className="form-input text-xs w-full"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Çapraz Bulaşma Notu
                        </label>
                        <input
                          type="text"
                          value={crossContaminationNote}
                          onChange={(e) => setCrossContaminationNote(e.target.value)}
                          placeholder="Örn: Eser miktarda susam içerebilir."
                          className="form-input text-xs w-full"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveAllergenOverride}
                        className="btn btn-secondary text-xs"
                      >
                        Alerjen Bilgisini Kaydet
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: Composite Product Components */}
              {activeTab === 'components' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-200">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <Layers size={14} className="text-violet-600" />
                        <span>Bileşen Varyantları ({componentRows.length} Bileşen)</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Bu kombo ürünün içeriğini oluşturan alt ürün varyantlarını ve miktarlarını belirleyin.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddComponentRow}
                      className="btn btn-primary text-xs flex items-center gap-1.5 py-1.5 px-3 bg-violet-600 hover:bg-violet-700"
                    >
                      <Plus size={14} />
                      <span>Yeni Bileşen Ekle</span>
                    </button>
                  </div>

                  {/* Business Rules Info Banner */}
                  <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200 text-xs text-violet-950 flex items-start gap-2.5">
                    <Info size={16} className="text-violet-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold">Composite Stok Davranışı ve Kurallar</p>
                      <p className="text-[11px] text-violet-800 leading-relaxed">
                        Composite ürünler <strong>Reçete değildir</strong>; POS siparişinde doğrudan teslim edilebilir.
                        Stok tüketimi sipariş anında backend bileşen çözümleyicisi tarafından alt bileşenlerin stok moduna göre otomatik yapılır. İstemci tarafında tahmini stok hesabı yapılmaz.
                      </p>
                    </div>
                  </div>

                  {/* Full-Replace Warning Banner */}
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
                    <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Full-Replace Bilgilendirmesi</p>
                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                        Kaydetme işlemi sunucudaki mevcut bileşen listesini burada tanımladığınız tam liste ile tamamen değiştirecektir.
                      </p>
                    </div>
                  </div>

                  {/* Error & Success Feedback Alerts */}
                  {componentsError && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
                      <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold">Bileşen Kayıt Hatası</p>
                        <p className="text-[11px] text-rose-700 mt-0.5">{componentsError}</p>
                      </div>
                    </div>
                  )}

                  {componentsSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold">Başarılı</p>
                        <p className="text-[11px] text-emerald-700 mt-0.5">{componentsSuccess}</p>
                      </div>
                    </div>
                  )}

                  {/* Component Rows List */}
                  {componentRows.length === 0 ? (
                    <div className="p-8 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/60 space-y-2">
                      <Layers className="mx-auto text-slate-400" size={32} />
                      <p className="text-xs font-bold text-slate-700">Henüz bileşen eklenmemiş</p>
                      <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                        Bu kombo ürün için en az bir alt ürün varyantı ekleyiniz.
                      </p>
                      <button
                        type="button"
                        onClick={handleAddComponentRow}
                        className="btn btn-secondary text-xs mt-2"
                      >
                        <Plus size={13} />
                        <span>İlk Bileşeni Ekle</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                        <div className="grid grid-cols-12 gap-2 p-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                          <span className="col-span-1 text-center">#</span>
                          <span className="col-span-6">Bileşen Ürün Varyantı *</span>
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
                                className={`grid grid-cols-12 gap-2 p-2.5 items-center transition-colors ${
                                  row.error || isSelf ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'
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
                                    className="form-select text-xs w-full font-medium"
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
                                    <p className="text-[10px] text-rose-600 mt-0.5 font-bold">
                                      Varyant kendisini bileşen olarak içeremez.
                                    </p>
                                  )}
                                  {selectedVariant && (
                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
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
                                    <span className="text-[10px] text-slate-400">-</span>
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
                                    className={`form-input text-xs w-full text-center font-bold ${
                                      row.error ? 'border-rose-400 bg-rose-50' : ''
                                    }`}
                                  />
                                  {row.error && (
                                    <span className="text-[9px] text-rose-600 block text-center mt-0.5">
                                      {row.error}
                                    </span>
                                  )}
                                </div>

                                <div className="col-span-1 flex justify-end pr-2">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveComponentRow(index)}
                                    className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                    title="Satırı Sil"
                                  >
                                    <Trash2 size={13} />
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
                    <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1.5 text-sky-900">
                      <div className="font-bold flex items-center gap-1.5">
                        <Info size={14} className="text-sky-600" />
                        <span>Değişiklik Özeti (Full-Replace Önizleme)</span>
                      </div>
                      <div className="text-[11px] text-sky-800 space-y-1 pl-5">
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
                              <strong className="text-rose-700">- Çıkarılacak:</strong> {v?.productName || item.variantId} - {v?.variantName || ''}
                            </p>
                          );
                        })}
                        {componentDiff.changed.map((item, i) => {
                          const v = lookupVariants.find((x) => x.id === item.variantId);
                          return (
                            <p key={i}>
                              <strong className="text-indigo-700">~ Miktar Değişecek:</strong> {v?.productName} - {v?.variantName} ({item.oldQty} ➔ {item.newQty})
                            </p>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleResetComponents}
                      disabled={componentsSaving}
                      className="btn btn-secondary text-xs"
                    >
                      Değişiklikleri Sıfırla
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveComponents}
                      disabled={componentsSaving || componentRows.length === 0}
                      className="btn btn-primary text-xs flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700"
                    >
                      <Save size={14} />
                      <span>{componentsSaving ? 'Kaydediliyor...' : 'Bileşenleri Kaydet (Full-Replace)'}</span>
                    </button>
                  </div>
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
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">
                  Fiyat Düzenle: {cellEditing.branchName}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 font-normal">
                  {getChannelLabel(cellEditing.salesChannel)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCellEditing(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                title="Kapat"
              >
                <X size={16} />
              </button>
            </div>

            {/* Current Status Overview */}
            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-500 block text-[11px]">Mevcut Efektif Fiyat:</span>
                <span className="font-black text-slate-900 text-sm">
                  ₺{cellEditing.currentEffectivePrice.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Fiyat Kaynağı:</span>
                <span className="inline-block px-1.5 py-0.5 mt-0.5 rounded text-[10px] font-bold bg-white border border-slate-200 text-slate-700">
                  {cellEditing.currentSourceBadge}
                </span>
              </div>
            </div>

            {/* New Price Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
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
                placeholder="Örn: 250.00"
                className="form-input text-xs w-full font-bold text-slate-900"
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
              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1 text-sky-900">
                <div className="font-bold flex items-center gap-1.5">
                  <Info size={14} className="text-sky-600" />
                  <span>Değişiklik Özeti</span>
                </div>
                <p className="text-[11px] text-sky-800 leading-relaxed">
                  <strong>{cellEditing.branchName}</strong> ({getChannelLabel(cellEditing.salesChannel)}):{' '}
                  <span className="line-through text-slate-500">
                    ₺{cellEditing.currentEffectivePrice.toFixed(2)} ({cellEditing.currentSourceBadge})
                  </span>{' '}
                  ➔{' '}
                  <span className="font-bold text-sky-950">
                    ₺{Number(cellPriceInput).toFixed(2)} (
                    {cellEditing.salesChannel == null ? 'varyant+şube' : 'varyant+şube+kanal'})
                  </span>
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 flex-wrap gap-2">
              <div>
                {cellEditing.existingPriceId && (
                  <button
                    type="button"
                    onClick={handleDeleteCellPrice}
                    className="btn btn-danger text-xs py-1.5 px-2.5"
                  >
                    <Trash2 size={13} />
                    <span>Varsayılana Sıfırla</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setCellEditing(null)}
                  className="btn btn-secondary text-xs"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleSaveCellPrice}
                  disabled={cellPriceInput === '' || Number(cellPriceInput) < 0}
                  className="btn btn-primary text-xs"
                >
                  <Save size={13} />
                  <span>Fiyatı Kaydet</span>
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
        title="Varyantı Sil"
        message={`"${selected?.name || selected?.code}" varyantını silmek istediğinize emin misiniz?`}
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
      />
    </>
  );
}
