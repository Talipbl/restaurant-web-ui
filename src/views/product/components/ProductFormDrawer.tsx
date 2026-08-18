import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Package,
  Layers,
  Building2,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  FolderTree,
  DollarSign,
  Loader2,
  Info,
  Check,
  Plus,
  Edit,
  Utensils,
  Sparkles,
  ShoppingBag,
  Trash2,
  Power,
  Tag,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Link2,
} from 'lucide-react';
import {
  productService,
  categoryService,
  ingredientService,
  organizationUnitService,
  productAvailabilityService,
  extractOrganizationUnitIds,
  type CategoryDto,
  type IngredientDefinitionLookupDto,
  type OrganizationUnitLookupDto,
  type ProductDto,
  type ProductOrganizationUnitDto,
  type CreateProductDto,
  type UpdateProductDto,
} from '../../../api/services';
import { ProductStockMode } from '../../../api/services/product/productService';
import { productVariantService, type ProductVariantDto } from '../../../api/services/product/productVariantService';
import {
  modifierGroupService,
  type ModifierGroupDto,
  type ProductModifierGroupDto,
} from '../../../api/services/product/modifierGroupService';
import ProductVariantManagementDrawer from './ProductVariantManagementDrawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { buildHierarchicalCategoryOptions, type HierarchicalCategoryOption } from './CategoryFormDrawer';
import { productSchema } from '../../../schemas/product';
import Drawer from '../../../components/common/Drawer';
import { useUnsavedChangesWarning } from '../../../hooks/useUnsavedChangesWarning';

export interface ProductFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  product?: ProductDto | null;
  productId?: string | null;
  onSuccess: (product: ProductDto, branchCount: number, mode: 'create' | 'edit', stockMode?: ProductStockMode) => void;
  onErrorToast?: (message: string) => void;
}

type TabType = 'basic' | 'pricing' | 'stock' | 'branches' | 'variants' | 'modifiers';

interface FormState {
  name: string;
  code: string;
  categoryId: string;
  price: number | '';
  currency: string;
  unit: string;
  displayOrder: number;
  description: string;
  isAvailableInMenu: boolean;
  imageUrl: string;
  stockMode: number;
  stockIngredientDefinitionId: string;
  stockQuantity: number | '';
  stockUnitCode: string;
  selectedOuIds: string[];
  taxRate: number | '';
}

const DEFAULT_FORM_STATE: FormState = {
  name: '',
  code: '',
  categoryId: '',
  price: '',
  currency: 'TRY',
  unit: 'adet',
  displayOrder: 0,
  description: '',
  isAvailableInMenu: true,
  imageUrl: '',
  stockMode: ProductStockMode.Recipe,
  stockIngredientDefinitionId: '',
  stockQuantity: 1,
  stockUnitCode: '',
  selectedOuIds: [],
  taxRate: '',
};

const COMMON_UNITS = ['adet', 'porsiyon', 'kg', 'g', 'lt', 'ml', 'kutu', 'şişe', 'paket'];

export const ProductFormDrawer: React.FC<ProductFormDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  product,
  productId,
  onSuccess,
  onErrorToast,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [activeTab, setActiveTab] = useState<TabType>('basic');

  // Loading states
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Form State
  const [form, setForm] = useState<FormState>(DEFAULT_FORM_STATE);
  const [initialForm, setInitialForm] = useState<FormState>(DEFAULT_FORM_STATE);

  // Reference Datasets
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [hierarchicalCategories, setHierarchicalCategories] = useState<HierarchicalCategoryOption[]>([]);
  const [ingredientDefinitions, setIngredientDefinitions] = useState<IngredientDefinitionLookupDto[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);
  const [currentOuId, setCurrentOuId] = useState<string | null>(null);

  // Variant States for Product Detail / Edit Mode
  const [variants, setVariants] = useState<ProductVariantDto[]>([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [isVariantDrawerOpen, setIsVariantDrawerOpen] = useState(false);
  const [deleteVariantTarget, setDeleteVariantTarget] = useState<ProductVariantDto | null>(null);
  const [variantActionError, setVariantActionError] = useState<string | null>(null);

  // Initial branch availability map for Edit mode
  const [, setInitialAvailabilityMap] = useState<Record<string, boolean>>({});

  // Field Errors
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Modifier Group States for Product Detail / Edit Mode
  const [allModifierGroups, setAllModifierGroups] = useState<ModifierGroupDto[]>([]);
  const [assignedModifierGroups, setAssignedModifierGroups] = useState<ProductModifierGroupDto[]>([]);
  const [initialAssignedModifierGroups, setInitialAssignedModifierGroups] = useState<ProductModifierGroupDto[]>([]);
  const [modifiersLoading, setModifiersLoading] = useState(false);
  const [savingModifiers, setSavingModifiers] = useState(false);
  const [selectedUnassignedGroupId, setSelectedUnassignedGroupId] = useState('');
  const [modifierFeedback, setModifierFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Branch preview for effective modifiers in selected branch
  const [previewBranchOuId, setPreviewBranchOuId] = useState('');
  const [branchPreviewGroups, setBranchPreviewGroups] = useState<ModifierGroupDto[]>([]);
  const [loadingBranchPreview, setLoadingBranchPreview] = useState(false);

  const activeProductId = productId || product?.id || null;

  const loadVariants = useCallback(async () => {
    if (!activeProductId) return;
    setVariantsLoading(true);
    setVariantActionError(null);
    try {
      const list = await productVariantService.getList(activeProductId);
      setVariants(list || []);
    } catch (e) {
      console.warn('Could not load product variants:', e);
    } finally {
      setVariantsLoading(false);
    }
  }, [activeProductId]);

  const loadModifierAssignments = useCallback(async () => {
    if (!activeProductId) return;
    setModifiersLoading(true);
    setModifierFeedback(null);
    try {
      const [allGroups, assigned] = await Promise.all([
        modifierGroupService.getList().catch(() => []),
        modifierGroupService.getProductAssignments(activeProductId).catch(() => []),
      ]);
      setAllModifierGroups(allGroups || []);
      const sortedAssigned = (assigned || []).sort((a, b) => a.displayOrder - b.displayOrder);
      setAssignedModifierGroups(sortedAssigned);
      setInitialAssignedModifierGroups(sortedAssigned);
    } catch (e) {
      console.warn('Could not load modifier assignments:', e);
    } finally {
      setModifiersLoading(false);
    }
  }, [activeProductId]);

  const loadBranchPreview = useCallback(async (ouId: string) => {
    setPreviewBranchOuId(ouId);
    if (!activeProductId || !ouId) {
      setBranchPreviewGroups([]);
      return;
    }
    setLoadingBranchPreview(true);
    try {
      const groups = await modifierGroupService.getProductGroupsForBranch(activeProductId, ouId);
      setBranchPreviewGroups(groups || []);
    } catch (e) {
      console.warn('Could not load branch preview groups:', e);
      setBranchPreviewGroups([]);
    } finally {
      setLoadingBranchPreview(false);
    }
  }, [activeProductId]);

  const handleAddModifierGroup = (groupId: string) => {
    if (!groupId) return;
    const exists = assignedModifierGroups.some((g) => g.modifierGroupId === groupId);
    if (exists) return;

    const nextOrder =
      assignedModifierGroups.length > 0
        ? Math.max(...assignedModifierGroups.map((g) => g.displayOrder)) + 1
        : 1;

    const updated = [...assignedModifierGroups, { modifierGroupId: groupId, displayOrder: nextOrder }];
    setAssignedModifierGroups(updated);
    setSelectedUnassignedGroupId('');
  };

  const handleRemoveModifierGroup = (groupId: string) => {
    const updated = assignedModifierGroups
      .filter((g) => g.modifierGroupId !== groupId)
      .map((g, idx) => ({ ...g, displayOrder: idx + 1 }));
    setAssignedModifierGroups(updated);
  };

  const handleMoveModifierGroup = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === assignedModifierGroups.length - 1)) {
      return;
    }
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const next = [...assignedModifierGroups];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;

    const reordered = next.map((item, idx) => ({
      ...item,
      displayOrder: idx + 1,
    }));
    setAssignedModifierGroups(reordered);
  };

  const handleSaveModifierAssignments = async () => {
    if (!activeProductId) return;
    setSavingModifiers(true);
    setModifierFeedback(null);
    try {
      await modifierGroupService.setProductAssignments(activeProductId, assignedModifierGroups);
      setInitialAssignedModifierGroups(assignedModifierGroups);
      setModifierFeedback({
        message: 'Modifier grubu atamaları başarıyla kaydedildi.',
        type: 'success',
      });
      if (previewBranchOuId) {
        await loadBranchPreview(previewBranchOuId);
      }
    } catch (err: any) {
      const parsed = parseApiError(err, 'Modifier grubu atamaları kaydedilemedi.');
      setModifierFeedback({
        message: parsed.message,
        type: 'error',
      });
    } finally {
      setSavingModifiers(false);
    }
  };

  // Pre-save Full Replace Diff calculation
  const modifierAssignmentDiff = useMemo(() => {
    const initialIds = initialAssignedModifierGroups.map((g) => g.modifierGroupId);
    const currentIds = assignedModifierGroups.map((g) => g.modifierGroupId);

    const added = assignedModifierGroups
      .filter((g) => !initialIds.includes(g.modifierGroupId))
      .map((g) => allModifierGroups.find((mg) => mg.id === g.modifierGroupId)?.name || g.modifierGroupId);

    const removed = initialAssignedModifierGroups
      .filter((g) => !currentIds.includes(g.modifierGroupId))
      .map((g) => allModifierGroups.find((mg) => mg.id === g.modifierGroupId)?.name || g.modifierGroupId);

    const reordered = assignedModifierGroups
      .filter((g) => {
        const initial = initialAssignedModifierGroups.find((ig) => ig.modifierGroupId === g.modifierGroupId);
        return initial && initial.displayOrder !== g.displayOrder;
      })
      .map((g) => {
        const initial = initialAssignedModifierGroups.find((ig) => ig.modifierGroupId === g.modifierGroupId);
        const groupName = allModifierGroups.find((mg) => mg.id === g.modifierGroupId)?.name || g.modifierGroupId;
        return `${groupName} (${initial?.displayOrder} ➔ ${g.displayOrder})`;
      });

    const hasChanges = added.length > 0 || removed.length > 0 || reordered.length > 0;
    return { added, removed, reordered, hasChanges };
  }, [assignedModifierGroups, initialAssignedModifierGroups, allModifierGroups]);

  // Check if form has unsaved changes
  const isDirty = useCallback((): boolean => {
    return (
      form.name !== initialForm.name ||
      form.code !== initialForm.code ||
      form.categoryId !== initialForm.categoryId ||
      form.price !== initialForm.price ||
      form.currency !== initialForm.currency ||
      form.unit !== initialForm.unit ||
      form.displayOrder !== initialForm.displayOrder ||
      form.description !== initialForm.description ||
      form.isAvailableInMenu !== initialForm.isAvailableInMenu ||
      form.imageUrl !== initialForm.imageUrl ||
      form.stockMode !== initialForm.stockMode ||
      form.stockIngredientDefinitionId !== initialForm.stockIngredientDefinitionId ||
      form.stockQuantity !== initialForm.stockQuantity ||
      form.stockUnitCode !== initialForm.stockUnitCode ||
      form.taxRate !== initialForm.taxRate ||
      JSON.stringify(form.selectedOuIds) !== JSON.stringify(initialForm.selectedOuIds)
    );
  }, [form, initialForm]);

  useUnsavedChangesWarning(isOpen && isDirty());

  // Safe close with dirty confirmation
  const handleRequestClose = useCallback(() => {
    if (submitting) return;

    if (isDirty()) {
      const confirmed = window.confirm(
        'Kaydedilmemiş değişiklikleriniz var. Formu kapatmak istediğinize emin misiniz?'
      );
      if (!confirmed) return;
    }
    onClose();
  }, [isDirty, submitting, onClose]);

  // Fetch initial datasets
  const loadInitialData = useCallback(async () => {
    setLoadingInitial(true);
    setFieldErrors({});
    setGeneralError(null);
    setActiveTab('basic');
    setImageError(false);

    try {
      const [catList, ingDefList, ouCtx] = await Promise.all([
        categoryService.getList().catch(() => []),
        ingredientService.getIngredientDefinitionsLookup().catch(async () => {
          // Fallback to ingredientService.getList if definition lookup is not available
          const rawIngs = await ingredientService.getList({ maxResultCount: 300, isActive: true }).catch(() => ({ items: [] }));
          return (rawIngs.items || []).map((i) => ({
            id: i.ingredientDefinitionId || i.id,
            name: i.name,
            code: i.code || 'ING',
            baseUnitCode: i.baseUnitCode,
            recipeUnitCodes: [i.baseUnitCode],
          }));
        }),
        organizationUnitService.getContext(true).catch(() => ({
          accessibleOrganizationUnits: [],
          currentOrganizationUnitId: null,
        })),
      ]);

      const activeCats = (catList || []).filter((c) => c.isActive !== false);
      setCategories(activeCats);
      setHierarchicalCategories(buildHierarchicalCategoryOptions(activeCats));
      setIngredientDefinitions(ingDefList || []);

      const ous = ouCtx.accessibleOrganizationUnits || [];
      setOrgUnits(ous);
      setCurrentOuId(ouCtx.currentOrganizationUnitId || null);

      if (mode === 'edit' && activeProductId) {
        // Fetch fresh product details, branch availabilities and variants in parallel
        let freshProduct = product;
        let assignedOuIds: string[] = [];

        try {
          const [pRes, availList, varList] = await Promise.all([
            productService.get(activeProductId).catch(() => null),
            productAvailabilityService.getByProduct(activeProductId).catch(() => null),
            productVariantService.getList(activeProductId).catch(() => []),
          ]);
          if (pRes) freshProduct = pRes;
          if (Array.isArray(varList)) setVariants(varList);

          assignedOuIds = extractOrganizationUnitIds(availList);
          if (assignedOuIds.length === 0) {
            if (Array.isArray(freshProduct?.organizationUnitIds)) {
              assignedOuIds = freshProduct.organizationUnitIds;
            } else if (Array.isArray(product?.organizationUnitIds)) {
              assignedOuIds = product.organizationUnitIds;
            }
          }
          // Filter to accessible OUs
          assignedOuIds = assignedOuIds.filter((id) => ous.some((ou) => ou.id === id));
        } catch (err) {
          console.warn('Could not load fresh product or branch availabilities:', err);
          if (Array.isArray(freshProduct?.organizationUnitIds)) {
            assignedOuIds = freshProduct.organizationUnitIds;
          }
        }

        if (freshProduct) {
          const editState: FormState = {
            name: freshProduct.name || '',
            code: freshProduct.code || '',
            categoryId: freshProduct.categoryId || (activeCats[0]?.id || ''),
            price: freshProduct.price ?? '',
            currency: freshProduct.currency || 'TRY',
            unit: freshProduct.unit || 'adet',
            displayOrder: freshProduct.displayOrder ?? 0,
            description: freshProduct.description || '',
            isAvailableInMenu: freshProduct.isAvailableInMenu ?? true,
            imageUrl: freshProduct.imageUrl || '',
            stockMode: freshProduct.stockMode ?? ProductStockMode.Recipe,
            stockIngredientDefinitionId: freshProduct.stockIngredientDefinitionId || '',
            stockQuantity: freshProduct.stockQuantity ?? 1,
            stockUnitCode: freshProduct.stockUnitCode || '',
            selectedOuIds: assignedOuIds,
            taxRate: freshProduct.taxRate ?? '',
          };

          setForm(editState);
          setInitialForm(editState);
          void loadModifierAssignments();
        }
      } else {
        // Create Mode Initialization
        const defaultOuIds = ouCtx.currentOrganizationUnitId
          ? [ouCtx.currentOrganizationUnitId]
          : ous.map((o) => o.id);

        const freshState: FormState = {
          ...DEFAULT_FORM_STATE,
          code: `PRD-${Math.floor(10000 + Math.random() * 90000)}`,
          categoryId: activeCats[0]?.id || '',
          selectedOuIds: defaultOuIds,
        };

        setForm(freshState);
        setInitialForm(freshState);
      }
    } catch (err) {
      console.error('Failed to load product form metadata:', err);
    } finally {
      setLoadingInitial(false);
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 100);
    }
  }, [mode, activeProductId, product]);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, loadInitialData]);

  const handleFieldChange = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => {
      const updated = { ...prev, [field]: value };
      // When stockMode changes away from DirectStockLink, clear stock connection fields
      if (field === 'stockMode' && value !== ProductStockMode.DirectStockLink) {
        updated.stockIngredientDefinitionId = '';
        updated.stockQuantity = 1;
        updated.stockUnitCode = '';
      }
      return updated;
    });

    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (generalError) {
      setGeneralError(null);
    }
  };

  // Find selected ingredient definition for DirectStockLink unit narrowing
  const selectedIngredientDef = useMemo(() => {
    if (form.stockMode !== ProductStockMode.DirectStockLink || !form.stockIngredientDefinitionId) {
      return null;
    }
    return ingredientDefinitions.find((i) => i.id === form.stockIngredientDefinitionId) || null;
  }, [form.stockMode, form.stockIngredientDefinitionId, ingredientDefinitions]);

  // Derive strictly compatible units for chosen ingredient definition
  const compatibleStockUnits = useMemo(() => {
    if (!selectedIngredientDef) return [];
    const unitsSet = new Set<string>();
    if (selectedIngredientDef.baseUnitCode) {
      unitsSet.add(selectedIngredientDef.baseUnitCode);
    }
    if (Array.isArray(selectedIngredientDef.recipeUnitCodes)) {
      selectedIngredientDef.recipeUnitCodes.forEach((u) => u && unitsSet.add(u));
    } else if (Array.isArray(selectedIngredientDef.purchaseUnitCodes)) {
      selectedIngredientDef.purchaseUnitCodes.forEach((u) => u && unitsSet.add(u));
    }
    return Array.from(unitsSet);
  }, [selectedIngredientDef]);

  // Automatically update stockUnitCode when compatible units change
  useEffect(() => {
    if (form.stockMode === ProductStockMode.DirectStockLink && selectedIngredientDef) {
      if (compatibleStockUnits.length > 0) {
        if (!form.stockUnitCode || !compatibleStockUnits.includes(form.stockUnitCode)) {
          setForm((prev) => ({ ...prev, stockUnitCode: compatibleStockUnits[0] }));
        }
      }
    }
  }, [form.stockMode, selectedIngredientDef, compatibleStockUnits, form.stockUnitCode]);

  // Code format validation check
  const isCodeFormatValid = useMemo(() => {
    if (!form.code) return false;
    return /^[A-Z0-9_-]+$/.test(form.code);
  }, [form.code]);

  // Branch Selection Helpers
  const handleSelectAllBranches = () => {
    setForm((prev) => ({ ...prev, selectedOuIds: orgUnits.map((o) => o.id) }));
  };

  const handleClearAllBranches = () => {
    setForm((prev) => ({ ...prev, selectedOuIds: [] }));
  };

  const handleToggleBranch = (ouId: string) => {
    setForm((prev) => {
      const current = prev.selectedOuIds;
      const next = current.includes(ouId)
        ? current.filter((id) => id !== ouId)
        : [...current, ouId];
      return { ...prev, selectedOuIds: next };
    });
  };

  // Variant Action Handlers
  const handleToggleVariantActive = async (variant: ProductVariantDto) => {
    setVariantActionError(null);
    try {
      if (variant.isActive) {
        await productVariantService.deactivate(variant.id);
      } else {
        await productVariantService.activate(variant.id);
      }
      await loadVariants();
    } catch (err: any) {
      setVariantActionError(parseApiError(err, 'Varyant durumu güncellenemedi.').message);
    }
  };

  const handleDeleteVariantClick = (variant: ProductVariantDto) => {
    setVariantActionError(null);
    if (variants.length <= 1) {
      setVariantActionError('Ürünün en az bir varyantı bulunmalıdır. Son varyant silinemez.');
      return;
    }
    setDeleteVariantTarget(variant);
  };

  const handleConfirmDeleteVariant = async () => {
    if (!deleteVariantTarget) return;
    try {
      await productVariantService.delete(deleteVariantTarget.id);
      setDeleteVariantTarget(null);
      await loadVariants();
    } catch (err: any) {
      setVariantActionError(parseApiError(err, 'Varyant silinemedi.').message);
    }
  };

  // Client-side Validation
  const validateForm = (): boolean => {
    if (form.taxRate !== '' && (form.taxRate < 0 || form.taxRate > 100)) {
      setFieldErrors({ taxRate: 'KDV oranı 0 ile 100 arasında olmalıdır.' });
      setActiveTab('pricing');
      return false;
    }
    const rawPrice = typeof form.price === 'number' ? form.price : parseFloat(form.price as string) || 0;
    const rawQuantity =
      form.stockMode === ProductStockMode.DirectStockLink
        ? typeof form.stockQuantity === 'number'
          ? form.stockQuantity
          : parseFloat(form.stockQuantity as string) || 0
        : null;

    let finalOuIds = [...form.selectedOuIds];
    if (mode === 'create' && finalOuIds.length === 0 && currentOuId) {
      finalOuIds = [currentOuId];
    }

    const payloadToValidate = {
      name: form.name.trim(),
      code: form.code.trim(),
      categoryId: form.categoryId,
      price: rawPrice,
      currency: form.currency.trim() || 'TRY',
      unit: form.unit.trim() || 'adet',
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      isAvailableInMenu: form.isAvailableInMenu,
      displayOrder: form.displayOrder || 0,
      stockMode: form.stockMode,
      stockIngredientDefinitionId:
        form.stockMode === ProductStockMode.DirectStockLink ? form.stockIngredientDefinitionId || null : null,
      stockQuantity: rawQuantity,
      stockUnitCode:
        form.stockMode === ProductStockMode.DirectStockLink ? form.stockUnitCode || null : null,
      organizationUnitIds: finalOuIds,
      taxRate: form.taxRate === '' ? null : Number(form.taxRate),
    };

    const parsed = productSchema.safeParse(payloadToValidate);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0] as string;
        if (path && !errs[path]) {
          errs[path] = issue.message;
        }
      });
      setFieldErrors(errs);

      // Auto-switch to tab containing first error
      if (errs.name || errs.code || errs.categoryId) {
        setActiveTab('basic');
      } else if (errs.price || errs.unit || errs.description) {
        setActiveTab('pricing');
      } else if (errs.stockIngredientDefinitionId || errs.stockQuantity || errs.stockUnitCode) {
        setActiveTab('stock');
      }
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;

    setGeneralError(null);

    if (!validateForm()) return;

    setSubmitting(true);

    const rawPrice = typeof form.price === 'number' ? form.price : parseFloat(form.price as string) || 0;
    const rawQuantity =
      form.stockMode === ProductStockMode.DirectStockLink
        ? typeof form.stockQuantity === 'number'
          ? form.stockQuantity
          : parseFloat(form.stockQuantity as string) || 0
        : null;

    let finalOuIds = [...form.selectedOuIds];
    if (mode === 'create' && finalOuIds.length === 0 && currentOuId) {
      finalOuIds = [currentOuId];
    }

    try {
      let resultProduct: ProductDto;

      if (mode === 'edit' && activeProductId) {
        const updatePayload: UpdateProductDto = {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          price: rawPrice,
          currency: form.currency.trim() || 'TRY',
          unit: form.unit.trim() || 'adet',
          categoryId: form.categoryId,
          isActive: form.isAvailableInMenu,
          imageUrl: form.imageUrl.trim() || null,
          isAvailableInMenu: form.isAvailableInMenu,
          displayOrder: form.displayOrder || 0,
          stockMode: form.stockMode,
          stockIngredientDefinitionId:
            form.stockMode === ProductStockMode.DirectStockLink ? form.stockIngredientDefinitionId || null : null,
          stockQuantity: rawQuantity,
          stockUnitCode:
            form.stockMode === ProductStockMode.DirectStockLink ? form.stockUnitCode || null : null,
          taxRate: form.taxRate === '' ? null : Number(form.taxRate),
        };

        resultProduct = await productService.updateProduct(activeProductId, updatePayload);

        // Update branch assignment via PUT /api/products/{productId}/organization-units
        try {
          await productAvailabilityService.updateOrganizationUnits(activeProductId, form.selectedOuIds);
        } catch (ouErr) {
          console.warn('Failed to update product organization units:', ouErr);
        }
      } else {
        const createPayload: CreateProductDto = {
          name: form.name.trim(),
          code: form.code.trim(),
          description: form.description.trim() || undefined,
          price: rawPrice,
          currency: form.currency.trim() || 'TRY',
          unit: form.unit.trim() || 'adet',
          categoryId: form.categoryId,
          isActive: true,
          imageUrl: form.imageUrl.trim() || null,
          isAvailableInMenu: form.isAvailableInMenu,
          displayOrder: form.displayOrder || 0,
          stockMode: form.stockMode,
          stockIngredientDefinitionId:
            form.stockMode === ProductStockMode.DirectStockLink ? form.stockIngredientDefinitionId || null : null,
          stockQuantity: rawQuantity,
          stockUnitCode:
            form.stockMode === ProductStockMode.DirectStockLink ? form.stockUnitCode || null : null,
          organizationUnitIds: finalOuIds,
          taxRate: form.taxRate === '' ? null : Number(form.taxRate),
        };

        resultProduct = await productService.createProduct(createPayload);

        // Set branch assignment via PUT /api/products/{productId}/organization-units after create
        if (resultProduct?.id) {
          try {
            await productAvailabilityService.updateOrganizationUnits(resultProduct.id, form.selectedOuIds);
          } catch (ouErr) {
            console.warn('Failed to set product organization units:', ouErr);
          }
        }
      }

      onSuccess(resultProduct, form.selectedOuIds.length, mode, form.stockMode as ProductStockMode);
      onClose();
    } catch (err: any) {
      const errCode = err?.code || err?.response?.data?.error?.code;
      const status = err?.status || err?.response?.status;
      const valErrors = err?.validationErrors || err?.response?.data?.error?.validationErrors;
      const message = err?.message || 'Ürün kaydedilemedi. Lütfen tekrar deneyin.';

      if (
        errCode === 'Product:DuplicateProductCode' ||
        errCode === 'DuplicateProductCode' ||
        errCode === 'Product:DuplicateCode' ||
        errCode === 'DuplicateCode' ||
        (typeof errCode === 'string' && (errCode.includes('DuplicateProductCode') || errCode.includes('DuplicateCode')))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          code: 'Bu ürün kodu zaten kullanılıyor. Lütfen benzersiz bir kod giriniz.',
        }));
        setActiveTab('basic');
      } else if (
        errCode === 'Product:CategoryNotFound' ||
        errCode === 'CategoryNotFound' ||
        (typeof errCode === 'string' && errCode.includes('CategoryNotFound'))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          categoryId: 'Seçilen kategori mevcut değil. Listeyi yenileyip tekrar seçin.',
        }));
        setActiveTab('basic');
      } else if (
        errCode === 'Product:StockUnitIncompatible' ||
        errCode === 'StockUnitIncompatible' ||
        errCode === 'Product:InvalidStockUnit' ||
        errCode === 'InvalidStockUnit' ||
        (typeof errCode === 'string' && (errCode.includes('InvalidStockUnit') || errCode.includes('StockUnitIncompatible')))
      ) {
        setFieldErrors((prev) => ({
          ...prev,
          stockUnitCode: 'Seçilen birim malzeme ile uyumlu değil.',
        }));
        setActiveTab('stock');
      } else if (
        typeof errCode === 'string' && (
          errCode.includes('DirectStockLinkRequiresIngredientDefinition') ||
          errCode.includes('StockIngredientDefinitionNotFound')
        )
      ) {
        setFieldErrors((prev) => ({ ...prev, stockIngredientDefinitionId: 'Doğrudan stok bağlantısı için geçerli bir malzeme seçin.' }));
        setActiveTab('stock');
      } else if (typeof errCode === 'string' && errCode.includes('DirectStockLinkRequiresQuantity')) {
        setFieldErrors((prev) => ({ ...prev, stockQuantity: 'Doğrudan stok bağlantısı için pozitif miktar girin.' }));
        setActiveTab('stock');
      } else if (typeof errCode === 'string' && errCode.includes('DirectStockLinkRequiresUnitCode')) {
        setFieldErrors((prev) => ({ ...prev, stockUnitCode: 'Doğrudan stok bağlantısı için uyumlu bir birim seçin.' }));
        setActiveTab('stock');
      } else if (typeof errCode === 'string' && errCode.includes('NonDirectStockLinkCannotHaveStockFields')) {
        setGeneralError('Bu stok modunda doğrudan stok bağlantısı alanları kullanılamaz.');
        setActiveTab('stock');
      } else if (typeof errCode === 'string' && errCode.includes('InsufficientProfitMargin')) {
        setFieldErrors((prev) => ({ ...prev, price: 'Satış fiyatı tanımlı minimum kâr marjını karşılamıyor.' }));
        setActiveTab('pricing');
      } else if (status === 403) {
        const authMsg =
          mode === 'edit' ? 'Ürün güncelleme yetkiniz yok.' : 'Ürün oluşturma yetkiniz yok.';
        setGeneralError(authMsg);
        if (onErrorToast) onErrorToast(authMsg);
      } else if (Array.isArray(valErrors) && valErrors.length > 0) {
        const newFieldErrors: Record<string, string> = {};
        valErrors.forEach((ve: any) => {
          if (ve.members && ve.members.length > 0) {
            const fieldName = ve.members[0].toLowerCase();
            newFieldErrors[fieldName] = ve.message;
          }
        });
        setFieldErrors((prev) => ({ ...prev, ...newFieldErrors }));
      } else if (status === 400) {
        setGeneralError(message || 'Girdiğiniz bilgileri kontrol ediniz.');
      } else {
        const netMsg = 'Ürün kaydedilemedi. Lütfen tekrar deneyin.';
        setGeneralError(netMsg);
        if (onErrorToast) onErrorToast(netMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isCreate = mode === 'create';

  // Find category name for summary
  const selectedCat = categories.find((c) => c.id === form.categoryId);

  // Tab navigation items
  const tabs = [
    {
      id: 'basic' as TabType,
      label: 'Temel Bilgiler',
      icon: Package,
      hasError: !!(fieldErrors.name || fieldErrors.code || fieldErrors.categoryId),
    },
    {
      id: 'pricing' as TabType,
      label: 'Satış & Menü',
      icon: DollarSign,
      hasError: !!(fieldErrors.price || fieldErrors.unit || fieldErrors.description),
    },
    {
      id: 'stock' as TabType,
      label: 'Stok Davranışı',
      icon: Layers,
      hasError: !!(
        fieldErrors.stockIngredientDefinitionId ||
        fieldErrors.stockQuantity ||
        fieldErrors.stockUnitCode
      ),
    },
    {
      id: 'branches' as TabType,
      label: 'Şubeler',
      icon: Building2,
      badge: form.selectedOuIds.length,
    },
    ...(mode === 'edit'
      ? [
          {
            id: 'variants' as TabType,
            label: 'Varyantlar',
            icon: Layers,
            badge: variants.length,
          },
          {
            id: 'modifiers' as TabType,
            label: 'Modifier Grupları',
            icon: Sparkles,
            badge: assignedModifierGroups.length,
          },
        ]
      : []),
  ];

  const drawerFooter = (
    <div className="space-y-3">
      {/* Real-time Pre-save Summary Card */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/90 shadow-xs flex items-center justify-between gap-4 flex-wrap text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
            <ShoppingBag className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 truncate">
                {form.name || 'İsimsiz Ürün'}
              </span>
              {form.code && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-semibold">
                  {form.code}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500 truncate block mt-0.5">
              {selectedCat?.name || 'Kategori Seçilmedi'} •{' '}
              {form.price !== '' ? `₺${Number(form.price).toFixed(2)}` : 'Fiyat Girilmedi'} /{' '}
              {form.unit || 'adet'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {form.stockMode === ProductStockMode.DirectStockLink ? (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
              Doğrudan Stok:{' '}
              {selectedIngredientDef
                ? `${form.stockQuantity || 1} ${form.stockUnitCode} ${selectedIngredientDef.name}`
                : 'Malzeme Seç'}
            </span>
          ) : form.stockMode === ProductStockMode.Recipe ? (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Reçeteden Tüketim
            </span>
          ) : form.stockMode === ProductStockMode.Composite ? (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
              Bileşik Ürün
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              Stok Hareketi Yok
            </span>
          )}

          <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {form.selectedOuIds.length} Şube Açık
          </span>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={handleRequestClose}
          disabled={submitting}
          className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          Vazgeç
        </button>
        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={submitting || loadingInitial}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Kaydediliyor...</span>
            </>
          ) : (
            <span>{isCreate ? 'Ürünü Kaydet' : 'Değişiklikleri Kaydet'}</span>
          )}
        </button>
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <>
      <Drawer
      isOpen={isOpen}
      onClose={handleRequestClose}
      title={isCreate ? 'Yeni Ürün Ekle' : 'Ürünü Düzenle'}
      subtitle={
        isCreate
          ? 'Menünüz için yeni bir ürün tanımlayın ve stok/şube bağlantılarını kurun.'
          : 'Ürün detaylarını, fiyatını ve stok davranışını güncelleyin.'
      }
      icon={isCreate ? Plus : Edit}
      placement="right"
      widthClass="max-w-2xl"
      footer={drawerFooter}
    >
      {loadingInitial ? (
        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-9 h-9 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Ürün verileri yükleniyor...</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* General Error Banner */}
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{generalError}</span>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'border-emerald-600 text-emerald-600 bg-emerald-50/50 rounded-t-lg'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-lg'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.hasError && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  )}
                  {tab.badge !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold ${
                        tab.badge > 0
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Temel Bilgiler */}
          {activeTab === 'basic' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Ürün Adı */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="product-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Ürün Adı <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.name.length > 200 ? 'text-rose-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {form.name.length} / 200
                  </span>
                </div>
                <input
                  id="product-name"
                  ref={nameInputRef}
                  type="text"
                  maxLength={200}
                  value={form.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  disabled={submitting}
                  placeholder="Örn: Double Cheeseburger"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                    fieldErrors.name
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{fieldErrors.name}</span>
                  </p>
                )}
              </div>

              {/* Ürün Kodu */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="product-code"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Ürün Kodu <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {form.code.length} / 50
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="product-code"
                    type="text"
                    maxLength={50}
                    value={form.code}
                    onChange={(e) =>
                      handleFieldChange('code', e.target.value.toUpperCase().replace(/\s+/g, '_'))
                    }
                    disabled={submitting || !isCreate}
                    placeholder="Örn: PRD_BURGER-01"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                      fieldErrors.code
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  />
                  {form.code && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      {isCodeFormatValid ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                      )}
                    </div>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    Format: Yalnızca BÜYÜK HARF, rakam, alt çizgi (_) ve tire (-) kullanınız.
                  </span>
                </p>
                {fieldErrors.code && (
                  <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{fieldErrors.code}</span>
                  </p>
                )}
              </div>

              {/* Kategori Seçimi */}
              <div>
                <label
                  htmlFor="product-category"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Kategori <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    id="product-category"
                    value={form.categoryId}
                    onChange={(e) => handleFieldChange('categoryId', e.target.value)}
                    disabled={submitting}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm font-medium focus:outline-none transition-all appearance-none cursor-pointer disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed bg-white ${
                      fieldErrors.categoryId
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                    }`}
                  >
                    <option value="" disabled>
                      -- Kategori Seçiniz --
                    </option>
                    {hierarchicalCategories.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.displayName}
                      </option>
                    ))}
                  </select>
                  <FolderTree className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {fieldErrors.categoryId && (
                  <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{fieldErrors.categoryId}</span>
                  </p>
                )}
              </div>

              {/* Görsel URL & Canlı Önizleme */}
              <div>
                <label
                  htmlFor="product-image-url"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Görsel URL
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                    {form.imageUrl && !imageError ? (
                      <img
                        src={form.imageUrl}
                        alt="Product"
                        className="w-full h-full object-cover"
                        onError={() => setImageError(true)}
                      />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <input
                    id="product-image-url"
                    type="text"
                    maxLength={500}
                    value={form.imageUrl}
                    onChange={(e) => {
                      setImageError(false);
                      handleFieldChange('imageUrl', e.target.value);
                    }}
                    disabled={submitting}
                    placeholder="https://example.com/images/burger.jpg"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

              </div>

              {/* Sıralama Önceliği */}
              <div>
                <label
                  htmlFor="product-display-order"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Menü Sıralama Önceliği
                </label>
                <input
                  id="product-display-order"
                  type="number"
                  min={0}
                  max={9999}
                  value={form.displayOrder}
                  onChange={(e) => handleFieldChange('displayOrder', Number(e.target.value))}
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
            </div>
          )}

          {/* Tab 2: Satış ve Menü Bilgileri */}
          {activeTab === 'pricing' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Satış Fiyatı */}
                <div>
                  <label
                    htmlFor="product-price"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Satış Fiyatı <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="product-price"
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.price}
                      onChange={(e) =>
                        handleFieldChange(
                          'price',
                          e.target.value === '' ? '' : parseFloat(e.target.value)
                        )
                      }
                      disabled={submitting}
                      placeholder="0.00"
                      className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl border text-sm font-semibold bg-white text-slate-900 transition-all focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
                        fieldErrors.price
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                      }`}
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-slate-400 text-sm">
                      ₺
                    </span>
                  </div>
                  {fieldErrors.price && (
                    <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.price}</span>
                    </p>
                  )}
                </div>

                {/* Satış Birimi */}
                <div>
                  <label
                    htmlFor="product-unit"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Satış Birimi <span className="text-rose-500">*</span>
                  </label>
                  <div className="space-y-2">
                    <input
                      id="product-unit"
                      type="text"
                      maxLength={20}
                      value={form.unit}
                      onChange={(e) => handleFieldChange('unit', e.target.value)}
                      disabled={submitting}
                      placeholder="Örn: adet, porsiyon"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {COMMON_UNITS.slice(0, 6).map((u) => (
                        <button
                          key={u}
                          type="button"
                          disabled={submitting}
                          onClick={() => handleFieldChange('unit', u)}
                          className={`text-[11px] px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                            form.unit === u
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  {fieldErrors.unit && (
                    <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{fieldErrors.unit}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label htmlFor="product-tax-rate" className="block text-xs font-semibold text-slate-700 mb-1">Ürün KDV Override (%)</label>
                    <input id="product-tax-rate" type="number" min={0} max={100} step="any" value={form.taxRate}
                      onChange={(e) => handleFieldChange('taxRate', e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Kategori / varsayılan" disabled={submitting}
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-slate-900 text-sm focus:outline-none ${fieldErrors.taxRate ? 'border-rose-400' : 'border-slate-300 focus:border-sky-500'}`} />
                    {fieldErrors.taxRate && <p className="mt-1 text-xs text-rose-500 font-medium">{fieldErrors.taxRate}</p>}
                  </div>
                  <p className="text-xs text-slate-600">Efektif KDV: <strong>%{product?.effectiveTaxRate ?? (form.taxRate === '' ? 'kategori/varsayılan' : form.taxRate)}</strong><br />Öncelik: ürün override → kategori → ürün ayarı.</p>
                </div>
              </div>

              {/* Menüde Görünsün mü Toggle */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">Menüde Göster</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Bu ürün POS terminalinde ve müşteri dijital menüsünde satışa açık olsun.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAvailableInMenu}
                    onChange={(e) => handleFieldChange('isAvailableInMenu', e.target.checked)}
                    disabled={submitting}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Açıklama */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="product-description"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Açıklama / Menü Detayı
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.description.length > 2000 ? 'text-rose-500 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {form.description.length} / 2000
                  </span>
                </div>
                <textarea
                  id="product-description"
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => handleFieldChange('description', e.target.value)}
                  disabled={submitting}
                  placeholder="Ürün içeriği, alerjen bilgisi veya sunum detayları..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all resize-none disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
            </div>
          )}

          {/* Tab 3: Stok Davranışı */}
          {activeTab === 'stock' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Stok Tüketim Modu Seçiniz
              </label>

              {/* Stock Mode Options Cards */}
              <div className="grid grid-cols-1 gap-3">
                {/* 0: Reçeteden Tüketim */}
                <div
                  onClick={() => handleFieldChange('stockMode', ProductStockMode.Recipe)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    form.stockMode === ProductStockMode.Recipe
                      ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      form.stockMode === ProductStockMode.Recipe
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {form.stockMode === ProductStockMode.Recipe && <Check className="w-3 h-3" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-emerald-600" />
                      <h4 className="text-xs font-bold text-slate-900">
                        Reçeteden Tüket (Recipe)
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Ürün satıldığında, Reçeteler menüsünde bu ürüne tanımlanmış reçetedeki tüm
                      hammaddeler otomatik stoktan düşer.
                    </p>
                  </div>
                </div>

                {/* 1: Doğrudan Stoktan Tüket */}
                <div
                  onClick={() => handleFieldChange('stockMode', ProductStockMode.DirectStockLink)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    form.stockMode === ProductStockMode.DirectStockLink
                      ? 'border-sky-500 bg-sky-50/40 ring-2 ring-sky-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      form.stockMode === ProductStockMode.DirectStockLink
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {form.stockMode === ProductStockMode.DirectStockLink && (
                      <Check className="w-3 h-3" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-sky-600" />
                      <h4 className="text-xs font-bold text-slate-900">
                        Doğrudan Stoktan Tüket (DirectStockLink)
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Reçete gerektirmeyen tekil stoklu ürünler içindir (örn. kutu kola, şişe su,
                      hazır tatlı). Seçilen hammadde kartından doğrudan düşüm yapılır.
                    </p>
                  </div>
                </div>

                {/* 2: Stok Hareketi Yok */}
                <div
                  onClick={() => handleFieldChange('stockMode', ProductStockMode.None)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    form.stockMode === ProductStockMode.None
                      ? 'border-slate-500 bg-slate-100 ring-2 ring-slate-400/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      form.stockMode === ProductStockMode.None
                        ? 'border-slate-700 bg-slate-700 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {form.stockMode === ProductStockMode.None && <Check className="w-3 h-3" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-slate-600" />
                      <h4 className="text-xs font-bold text-slate-900">Stok Hareketi Yok (None)</h4>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Hizmet, kuver, servis ücreti veya stok takibi gerektirmeyen ürünler içindir.
                    </p>
                  </div>
                </div>

                {/* 3: Bileşik Ürün */}
                <div
                  onClick={() => handleFieldChange('stockMode', ProductStockMode.Composite)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3.5 ${
                    form.stockMode === ProductStockMode.Composite
                      ? 'border-violet-500 bg-violet-50/40 ring-2 ring-violet-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${form.stockMode === ProductStockMode.Composite ? 'border-violet-600 bg-violet-600 text-white' : 'border-slate-300 bg-white'}`}>
                    {form.stockMode === ProductStockMode.Composite && <Check className="w-3 h-3" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2"><Layers className="w-4 h-4 text-violet-600" /><h4 className="text-xs font-bold text-slate-900">Bileşik Ürün (Composite)</h4></div>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">Kombo ve paket ürünler içindir. Kaydettikten sonra bileşen varyantları yönetim adımından tanımlanır.</p>
                  </div>
                </div>
              </div>

              {form.stockMode === ProductStockMode.Composite && <div className="p-3.5 rounded-xl border border-violet-200 bg-violet-50 text-violet-900 text-xs leading-relaxed">Bileşik ürün kaydedildiğinde oluşturulan varsayılan varyantın bileşenleri ürün varyant yönetiminden tamamlanır.</div>}

              {/* DirectStockLink Detail Fields */}
              {form.stockMode === ProductStockMode.DirectStockLink && (
                <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-200 space-y-4 animate-in fade-in duration-150">
                  <h4 className="text-xs font-bold text-sky-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-600" />
                    <span>Doğrudan Stok Bağlantısı Parametreleri</span>
                  </h4>

                  {/* Malzeme Seçimi */}
                  <div>
                    <label
                      htmlFor="stock-ingredient"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Düşülecek Stok Kartı / Malzeme <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id="stock-ingredient"
                      value={form.stockIngredientDefinitionId}
                      onChange={(e) =>
                        handleFieldChange('stockIngredientDefinitionId', e.target.value)
                      }
                      disabled={submitting}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm bg-white focus:outline-none transition-all ${
                        fieldErrors.stockIngredientDefinitionId
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-300 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20'
                      }`}
                    >
                      <option value="">-- Stok Kartı / Malzeme Seçiniz --</option>
                      {ingredientDefinitions.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} ({ing.code || 'MALZEME'}) — Baz Birim: {ing.baseUnitCode}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.stockIngredientDefinitionId && (
                      <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{fieldErrors.stockIngredientDefinitionId}</span>
                      </p>
                    )}
                  </div>

                  {/* Miktar & Daraltılmış Birim */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Tüketim Miktarı */}
                    <div>
                      <label
                        htmlFor="stock-quantity"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Tüketim Miktarı <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="stock-quantity"
                        type="number"
                        min={0.0001}
                        step="any"
                        value={form.stockQuantity}
                        onChange={(e) =>
                          handleFieldChange(
                            'stockQuantity',
                            e.target.value === '' ? '' : parseFloat(e.target.value)
                          )
                        }
                        disabled={submitting}
                        placeholder="Örn: 1"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold bg-white text-slate-900 transition-all focus:outline-none ${
                          fieldErrors.stockQuantity
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                            : 'border-slate-300 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20'
                        }`}
                      />
                      {fieldErrors.stockQuantity && (
                        <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.stockQuantity}</span>
                        </p>
                      )}
                    </div>

                    {/* Tüketim Birimi - Strictly narrowed to compatible units */}
                    <div>
                      <label
                        htmlFor="stock-unit-code"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Tüketim Birimi <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="stock-unit-code"
                        value={form.stockUnitCode}
                        onChange={(e) => handleFieldChange('stockUnitCode', e.target.value)}
                        disabled={submitting || !form.stockIngredientDefinitionId}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-slate-900 text-sm font-semibold bg-white focus:outline-none transition-all disabled:bg-slate-100 disabled:cursor-not-allowed ${
                          fieldErrors.stockUnitCode
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                            : 'border-slate-300 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20'
                        }`}
                      >
                        {compatibleStockUnits.length === 0 ? (
                          <option value="">Önce Malzeme Seçiniz</option>
                        ) : (
                          compatibleStockUnits.map((u) => (
                            <option key={u} value={u}>
                              {u} (Uyumlu Reçete Birimi)
                            </option>
                          ))
                        )}
                      </select>
                      {fieldErrors.stockUnitCode && (
                        <p className="mt-1 text-xs text-rose-500 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.stockUnitCode}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Satışa Açık Şubeler */}
          {activeTab === 'branches' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Erişilebilir Şubeler</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Bu ürünün menüde ve satışta aktif olacağı şubeleri işaretleyiniz.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllBranches}
                    disabled={submitting}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 transition-colors cursor-pointer"
                  >
                    Tümünü Seç
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllBranches}
                    disabled={submitting}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-700 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                  >
                    Temizle
                  </button>
                </div>
              </div>

              {/* Organization Units Checkbox Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {orgUnits.map((ou) => {
                  const isChecked = form.selectedOuIds.includes(ou.id);
                  return (
                    <div
                      key={ou.id}
                      onClick={() => handleToggleBranch(ou.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50/50 shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Building2
                          className={`w-4.5 h-4.5 shrink-0 ${
                            isChecked ? 'text-emerald-600' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-900 truncate block">
                            {ou.displayName}
                          </span>
                          {ou.code && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {ou.code}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {orgUnits.length === 0 && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs text-center">
                  Tanımlı veya erişilebilir şube bulunamadı.
                </div>
              )}
            </div>
          )}

          {/* Tab 5: Ürün Varyantları */}
          {activeTab === 'variants' && mode === 'edit' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Satışa Konu Varyantlar</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Bu ürünün satış kanallarında ve menüde kullanılan tüm varyantları.
                  </p>
                </div>

                {isGranted('Product.Products.Create') && (
                  <button
                    type="button"
                    onClick={() => setIsVariantDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition-colors shadow-xs cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Yeni Varyant Ekle</span>
                  </button>
                )}
              </div>

              {/* Variant Name Preview Info Banner */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <Tag size={15} className="text-emerald-600 shrink-0" />
                  <span className="text-slate-500 font-medium shrink-0">Katalog İsim Formatı:</span>
                  <span className="text-slate-900 font-bold truncate">
                    {variants.length <= 1
                      ? `${form.name || 'Ürün Adı'} (Tek Varyant · Sade İsim)`
                      : `${form.name || 'Ürün Adı'} - [Varyant Adı] (${variants.length} Varyant · Ürün - Varyant Önizlemesi)`}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 font-medium shrink-0">
                  Toplam {variants.length} varyant
                </span>
              </div>

              {variantActionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{variantActionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVariantActionError(null)}
                    className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    Kapat
                  </button>
                </div>
              )}

              {/* Variants Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 px-3.5">Ad</th>
                        <th className="py-3 px-3">Kod</th>
                        <th className="py-3 px-3 text-center">Varsayılan</th>
                        <th className="py-3 px-3">Birim</th>
                        <th className="py-3 px-3">Stok Modu</th>
                        <th className="py-3 px-3 text-right">Varsayılan Fiyat</th>
                        <th className="py-3 px-3 text-center">Durum</th>
                        <th className="py-3 px-3 text-right">Aksiyonlar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {variants.map((v) => {
                        const previewName =
                          variants.length <= 1
                            ? (v.name || form.name || 'Varsayılan')
                            : `${form.name || 'Ürün'} - ${v.name || v.code}`;

                        const stockModeLabel =
                          v.stockMode === ProductStockMode.DirectStockLink
                            ? 'Doğrudan Stok'
                            : v.stockMode === ProductStockMode.None
                              ? 'Stoksuz / Hizmet'
                              : v.stockMode === ProductStockMode.Composite
                                ? 'Kombo / Paket'
                                : 'Reçeteli';

                        return (
                          <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-slate-900">{v.name || v.code}</div>
                              <div className="text-[10px] text-slate-500 mt-0.5">{previewName}</div>
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-600 font-semibold">
                              {v.code}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {v.isDefault ? (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  Varsayılan
                                </span>
                              ) : (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3">{v.unit || form.unit || 'adet'}</td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                {stockModeLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-slate-900">
                              ₺{v.price.toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <StatusBadge
                                status={v.isActive ? 'active' : 'passive'}
                                label={v.isActive ? 'Aktif' : 'Pasif'}
                              />
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {isGranted('Product.Products.Update') && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleVariantActive(v)}
                                    title={v.isActive ? 'Pasife Al' : 'Aktifleştir'}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                  >
                                    <Power size={14} className={v.isActive ? 'text-amber-600' : 'text-emerald-600'} />
                                  </button>
                                )}
                                {isGranted('Product.Products.Update') && (
                                  <button
                                    type="button"
                                    onClick={() => setIsVariantDrawerOpen(true)}
                                    title="Düzenle"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                  >
                                    <Edit size={14} />
                                  </button>
                                )}
                                {isGranted('Product.Products.Delete') && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVariantClick(v)}
                                    disabled={variants.length <= 1}
                                    title={variants.length <= 1 ? 'Son kalan varyant silinemez' : 'Sil'}
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                      variants.length <= 1
                                        ? 'text-slate-300 cursor-not-allowed'
                                        : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50'
                                    }`}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {variantsLoading && (
                  <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin text-emerald-600" />
                    <span>Varyantlar yükleniyor...</span>
                  </div>
                )}

                {!variantsLoading && variants.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-500">
                    <Layers size={24} className="mx-auto text-slate-400 mb-2" />
                    <p className="font-semibold text-slate-700">Kayıtlı varyant bulunamadı.</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Ürün oluşturulduğunda varsayılan varyant otomatik tanımlanır.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: Modifiers (Product Modifier Group Assignments) */}
          {activeTab === 'modifiers' && mode === 'edit' && (
            <div className="space-y-5">
              {/* Header Bar */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={14} className="text-emerald-600" />
                    <span>Ürüne Bağlı Modifier Grupları</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    POS sipariş ekranında bu ürün sepete eklenirken müşteriye sorulacak özelleştirme grupları ve öncelik sırası.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href="/modifier-groups"
                    className="btn btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1 text-slate-600 hover:text-slate-900"
                    title="Modifier grupları tanımlama sayfasına git"
                  >
                    <ExternalLink size={13} />
                    <span>Modifier Yönetimi</span>
                  </a>
                  {isGranted('Product.Products.Update') && (
                    <button
                      type="button"
                      onClick={handleSaveModifierAssignments}
                      disabled={savingModifiers}
                      className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Check size={13} />
                      <span>{savingModifiers ? 'Kaydediliyor...' : 'Atamaları Kaydet'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Feedback Alert */}
              {modifierFeedback && (
                <div
                  className={`flex items-start gap-2 p-3 rounded-xl border text-xs ${
                    modifierFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {modifierFeedback.type === 'success' ? (
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <p className="font-medium">{modifierFeedback.message}</p>
                </div>
              )}

              {/* Pre-save Full Replace Diff Summary Box */}
              {modifierAssignmentDiff.hasChanges ? (
                <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1.5 text-sky-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <Info size={14} className="text-sky-600" />
                    <span>Kaydetme Öncesi Değişiklik Özeti (Full-Replace)</span>
                  </div>
                  <div className="text-[11px] text-sky-800 space-y-1 pl-5 list-disc">
                    {modifierAssignmentDiff.added.length > 0 && (
                      <p>
                        <strong className="text-emerald-700">+ Eklenecek Gruplar:</strong>{' '}
                        {modifierAssignmentDiff.added.join(', ')}
                      </p>
                    )}
                    {modifierAssignmentDiff.removed.length > 0 && (
                      <p>
                        <strong className="text-rose-700">- Kaldırılacak Gruplar:</strong>{' '}
                        {modifierAssignmentDiff.removed.join(', ')}
                      </p>
                    )}
                    {modifierAssignmentDiff.reordered.length > 0 && (
                      <p>
                        <strong className="text-indigo-700">⇅ Sırası Değişen Gruplar:</strong>{' '}
                        {modifierAssignmentDiff.reordered.join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                  <Check size={14} className="text-emerald-600" />
                  <span>Kayıtlı atamalar günceldir (Bekleyen değişiklik bulunmuyor).</span>
                </div>
              )}

              {/* Add Unassigned Group Selector */}
              {isGranted('Product.Products.Update') && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                    Yeni Modifier Grubu Ata
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedUnassignedGroupId}
                      onChange={(e) => setSelectedUnassignedGroupId(e.target.value)}
                      className="form-select text-xs flex-1"
                    >
                      <option value="">Modifier grubu seçin...</option>
                      {allModifierGroups
                        .filter(
                          (g) => !assignedModifierGroups.some((ag) => ag.modifierGroupId === g.id)
                        )
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name} ({g.code}) — {g.selectionType === 1 ? 'Tekli' : 'Çoklu'} /{' '}
                            {g.isRequired ? 'Zorunlu' : 'İsteğe Bağlı'} ({g.options?.length || 0} Seçenek)
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAddModifierGroup(selectedUnassignedGroupId)}
                      disabled={!selectedUnassignedGroupId}
                      className="btn btn-secondary text-xs shrink-0 py-2 px-3 flex items-center gap-1"
                    >
                      <Plus size={13} />
                      <span>Grubu Ekle</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Assigned Groups List Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Atanmış Gruplar ({assignedModifierGroups.length})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Grupları yukarı/aşağı butonları ile POS sorgu sırasına göre dizin.
                  </span>
                </div>

                {assignedModifierGroups.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 border border-dashed rounded-xl bg-slate-50/50 flex flex-col items-center gap-2">
                    <Layers size={22} className="text-slate-400" />
                    <p className="font-semibold text-slate-700">Bu ürüne atanmış modifier grubu bulunmuyor.</p>
                    <p className="text-[11px] text-slate-400">
                      Yukarıdaki seçiciden modifier grubu ekleyerek ürünü özelleştirilebilir yapabilirsiniz.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3 text-center w-12">Sıra</th>
                          <th className="py-2.5 px-3">Grup Adı & Kodu</th>
                          <th className="py-2.5 px-3 text-center">Seçim Tipi</th>
                          <th className="py-2.5 px-3 text-center">Zorunluluk</th>
                          <th className="py-2.5 px-3">Seçenekler</th>
                          <th className="py-2.5 px-3 text-right">İşlem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {assignedModifierGroups.map((assigned, idx) => {
                          const group = allModifierGroups.find((g) => g.id === assigned.modifierGroupId);
                          const isFirst = idx === 0;
                          const isLast = idx === assignedModifierGroups.length - 1;

                          return (
                            <tr key={assigned.modifierGroupId} className="hover:bg-slate-50/75 transition-colors">
                              <td className="py-2.5 px-3 text-center">
                                <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] inline-flex items-center justify-center">
                                  {assigned.displayOrder}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{group?.name || 'Yükleniyor...'}</div>
                                <div className="text-[10px] font-mono text-slate-500 font-semibold">{group?.code}</div>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${
                                    group?.selectionType === 1
                                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                                      : 'bg-purple-50 text-purple-700 border-purple-200'
                                  }`}
                                >
                                  {group?.selectionType === 1 ? 'Tekli' : 'Çoklu'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${
                                    group?.isRequired
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {group?.isRequired ? 'Zorunlu' : 'İsteğe Bağlı'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="text-[11px] text-slate-600 max-w-xs truncate" title={(group?.options || []).map((o) => o.name).join(', ')}>
                                  {(group?.options || []).length} Seçenek:{' '}
                                  {(group?.options || []).map((o) => o.name).join(', ') || '—'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  {isGranted('Product.Products.Update') && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveModifierGroup(idx, 'up')}
                                        disabled={isFirst}
                                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded hover:bg-slate-100 cursor-pointer"
                                        title="Yukarı Taşı"
                                      >
                                        <ArrowUp size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveModifierGroup(idx, 'down')}
                                        disabled={isLast}
                                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded hover:bg-slate-100 cursor-pointer"
                                        title="Aşağı Taşı"
                                      >
                                        <ArrowDown size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveModifierGroup(assigned.modifierGroupId)}
                                        className="p-1 text-rose-500 hover:text-rose-700 rounded hover:bg-rose-50 cursor-pointer ml-1"
                                        title="Atamayı Kaldır"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Branch Context Preview Section (FED-71 & FED-11) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Building2 size={14} className="text-indigo-600" />
                      <span>Şube Bazlı POS Efektif Önizleme</span>
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Seçilen şubede geçerli olan (şubeye açık ve atanmış) modifier gruplarını test edin.
                    </p>
                  </div>

                  <div className="w-64">
                    <select
                      value={previewBranchOuId}
                      onChange={(e) => loadBranchPreview(e.target.value)}
                      className="form-select text-xs w-full font-medium"
                    >
                      <option value="">Önizleme için şube seçin...</option>
                      {orgUnits.map((ou) => (
                        <option key={ou.id} value={ou.id}>
                          {ou.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {loadingBranchPreview && (
                  <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 size={14} className="animate-spin text-indigo-600" />
                    <span>Şube modifier grupları yükleniyor...</span>
                  </div>
                )}

                {previewBranchOuId && !loadingBranchPreview && (
                  <div className="space-y-2 pt-2 border-t border-slate-200/80">
                    {branchPreviewGroups.length === 0 ? (
                      <p className="text-xs text-slate-500 italic p-2">
                        Seçili şubede bu ürün için aktif modifier grubu bulunmuyor.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {branchPreviewGroups.map((bg) => (
                          <div
                            key={bg.id}
                            className="p-3 bg-white rounded-lg border border-slate-200 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">{bg.name}</span>
                              <span className="text-[10px] font-mono px-1 rounded bg-slate-100 text-slate-600">
                                {bg.code}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                              <span>{bg.selectionType === 1 ? 'Tekli Seçim' : 'Çoklu Seçim'}</span>
                              <span>•</span>
                              <span>{bg.isRequired ? 'Zorunlu' : 'İsteğe Bağlı'}</span>
                            </div>
                            <div className="pt-1 border-t border-slate-100 flex flex-wrap gap-1">
                              {(bg.options || []).map((bo) => (
                                <span
                                  key={bo.id}
                                  className="px-1.5 py-0.5 rounded text-[10px] bg-slate-50 border border-slate-200 text-slate-700"
                                >
                                  {bo.name} {bo.extraCharge > 0 ? `(+₺${bo.extraCharge.toFixed(2)})` : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>

    {/* Product Variant Management Sub-Drawer */}
    {mode === 'edit' && (
      <ProductVariantManagementDrawer
        isOpen={isVariantDrawerOpen}
        product={
          product || (activeProductId ? ({ ...form, id: activeProductId, isActive: true } as any) : null)
        }
        onClose={() => setIsVariantDrawerOpen(false)}
        onSuccess={() => {
          void loadVariants();
        }}
        onError={(msg) => setVariantActionError(msg)}
      />
    )}

    {/* Delete Confirmation Dialog */}
    <ConfirmDialog
      isOpen={Boolean(deleteVariantTarget)}
      onClose={() => setDeleteVariantTarget(null)}
      onConfirm={handleConfirmDeleteVariant}
      title="Varyantı Sil"
      message={`"${deleteVariantTarget?.name || deleteVariantTarget?.code}" varyantını silmek istediğinize emin misiniz?`}
      confirmText="Evet, Sil"
      cancelText="Vazgeç"
      variant="danger"
    />
  </>
  );
};

export default ProductFormDrawer;
