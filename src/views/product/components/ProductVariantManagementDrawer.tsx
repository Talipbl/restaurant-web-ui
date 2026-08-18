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
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  ingredientService,
  organizationUnitService,
  type IngredientDefinitionLookupDto,
  type ProductDto,
} from '../../../api/services';
import {
  productVariantService,
  type ProductCostSnapshotDto,
  type ProductVariantDto,
  type UpdateProductVariantDto,
  type ProductComponentDto,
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

type TabType = 'general' | 'branches' | 'pricing' | 'cost' | 'allergens' | 'components';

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

  // Form Controls
  const [priceBranchId, setPriceBranchId] = useState('');
  const [costBranchId, setCostBranchId] = useState('');
  const [priceChannel, setPriceChannel] = useState<SalesChannel | ''>('');
  const [overridePrice, setOverridePrice] = useState<number | ''>('');
  const [manualAllergens, setManualAllergens] = useState('');
  const [crossContaminationNote, setCrossContaminationNote] = useState('');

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
        canViewAllergens ? productAllergenService.get(variant.id).catch(() => null) : Promise.resolve(null),
        variant.stockMode === ProductStockMode.Composite ? productVariantService.getComponents(variant.id).catch(() => []) : Promise.resolve([]),
      ]);

      setPrices(nextPrices);
      setBranchIds(nextBranches);
      setInitialBranchIds(nextBranches);
      setHistory(nextHistory);
      setAllergenInfo(nextAllergens);
      setComponents(nextComponents);
      setManualAllergens(nextAllergens?.allergenNames?.join(', ') ?? '');
      setCrossContaminationNote(nextAllergens?.crossContaminationNote ?? '');
    } catch {
      // Sub-resource failures are caught gracefully and do not block variant editing
    } finally {
      setSubResourceLoading(false);
    }
  }, [canViewAllergens]);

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
      setManualAllergens('');
      setCrossContaminationNote('');
    }
  }, [selected, isCreatingNew, product, loadVariantDetails]);

  // Computed Price Matrix
  const priceMatrix = useMemo(() => {
    return branches.flatMap((branch) =>
      [null, SalesChannel.InStore, SalesChannel.Phone, SalesChannel.OnlinePlatform].map((channel) => {
        const channelPrice = prices.find(
          (price) => price.organizationUnitId === branch.id && price.salesChannel === channel
        );
        const branchDefaultPrice = prices.find(
          (price) => price.organizationUnitId === branch.id && price.salesChannel == null
        );
        const source = channelPrice
          ? channel == null
            ? 'Şube Özel Fiyatı'
            : 'Şube + Kanal Özel Fiyatı'
          : branchDefaultPrice
            ? 'Şube Varsayılanı'
            : 'Varyant Standart Fiyatı';

        return {
          branch,
          channel,
          configuredPrice: channelPrice,
          displayedPrice: channelPrice?.price ?? branchDefaultPrice?.price ?? selected?.price ?? 0,
          source,
        };
      })
    );
  }, [branches, prices, selected?.price]);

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

  const handleSavePrice = async () => {
    if (!selected || !priceBranchId || overridePrice === '') return;
    if (Number(overridePrice) < 0) {
      onError('Fiyat negatif olamaz.');
      return;
    }
    try {
      await productVariantPriceService.set(selected.id, {
        organizationUnitId: priceBranchId,
        salesChannel: priceChannel === '' ? null : priceChannel,
        price: Number(overridePrice),
      });
      const updated = await productVariantPriceService.getList(selected.id).catch(() => []);
      setPrices(updated);
      setOverridePrice('');
      setPriceChannel('');
      onSuccess();
    } catch (error) {
      onError(parseApiError(error, 'Kanal fiyatı kaydedilemedi.').message);
    }
  };

  const handleRemovePrice = async (priceId: string) => {
    try {
      await productVariantPriceService.delete(priceId);
      if (selected) {
        const updated = await productVariantPriceService.getList(selected.id).catch(() => []);
        setPrices(updated);
      }
      onSuccess();
    } catch (error) {
      onError(parseApiError(error, 'Şube/kanal fiyatı silinemedi.').message);
    }
  };

  const handleSaveAllergenOverride = async () => {
    if (!selected) return;
    try {
      await productAllergenService.updateManualInfo(selected.id, {
        allergenNames: manualAllergens.split(',').map((x) => x.trim()).filter(Boolean),
        crossContaminationNote: crossContaminationNote.trim() || null,
      });
      const updated = await productAllergenService.get(selected.id).catch(() => null);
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
                      onClick={() => setActiveTab('branches')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        activeTab === 'branches'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Satış Şubeleri ({branchIds.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('pricing')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        activeTab === 'pricing'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Kanal Fiyatları ({prices.length})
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

              {/* TAB 2: Branch Availability */}
              {activeTab === 'branches' && selected && !isCreatingNew && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Satışa Açık Şubeler</h4>
                      <p className="text-[11px] text-slate-500">
                        Bu varyantın hangi şubelerin aktif menüsünde görüneceğini belirleyin.
                      </p>
                    </div>
                    {canUpdateVariants && (
                      <button
                        type="button"
                        onClick={() => setBranchIds(branches.map((b) => b.id))}
                        className="btn btn-secondary text-xs"
                      >
                        Tümünü Seç
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {branches.map((branch) => {
                      const isChecked = branchIds.includes(branch.id);
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => handleToggleBranch(branch.id)}
                          disabled={!canUpdateVariants}
                          className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-medium text-left transition-all cursor-pointer ${
                            isChecked
                              ? 'border-emerald-400 bg-emerald-50 text-emerald-900 shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${
                              isChecked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check size={12} strokeWidth={3} />}
                          </div>
                          <span className="truncate">{branch.displayName}</span>
                        </button>
                      );
                    })}
                  </div>

                  {canUpdateVariants && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <span className="text-slate-600">
                        Değişiklik: Açılacak {branchChanges.opened} · Kapanacak {branchChanges.closed}
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveBranches}
                        disabled={branchChanges.opened + branchChanges.closed === 0}
                        className="btn btn-primary text-xs"
                      >
                        Şube Ayarlarını Kaydet
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Channel Pricing */}
              {activeTab === 'pricing' && selected && !isCreatingNew && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Şube / Satış Kanalı Fiyat Matrisi</h4>
                    <p className="text-[11px] text-slate-500">
                      Varyant standart fiyatı: <strong>₺{selected.price.toFixed(2)}</strong>. Şube veya kanal bazında özel fiyat tanımlayabilirsiniz.
                    </p>
                  </div>

                  {canUpdateVariants && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Özel Fiyat Ekle / Güncelle
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <select
                          value={priceBranchId}
                          onChange={(e) => setPriceBranchId(e.target.value)}
                          className="form-select text-xs w-full"
                        >
                          <option value="">Şube seçin</option>
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.displayName}
                            </option>
                          ))}
                        </select>

                        <select
                          value={priceChannel}
                          onChange={(e) =>
                            setPriceChannel(e.target.value === '' ? '' : (Number(e.target.value) as SalesChannel))
                          }
                          className="form-select text-xs w-full"
                        >
                          <option value="">Tüm Kanallar</option>
                          <option value={SalesChannel.InStore}>Mağaza / Masada</option>
                          <option value={SalesChannel.Phone}>Telefon / Gel-Al</option>
                          <option value={SalesChannel.OnlinePlatform}>Online Platform</option>
                        </select>

                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Fiyat (₺)"
                          value={overridePrice}
                          onChange={(e) => setOverridePrice(e.target.value === '' ? '' : Number(e.target.value))}
                          className="form-input text-xs w-full"
                        />

                        <button
                          type="button"
                          onClick={handleSavePrice}
                          disabled={!priceBranchId || overridePrice === ''}
                          className="btn btn-primary text-xs w-full"
                        >
                          Fiyatı Kaydet
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {priceMatrix.map((row) => (
                      <div
                        key={`${row.branch.id}-${row.channel ?? 'all'}`}
                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            {row.branch.displayName} · {row.channel == null ? 'Tüm Kanallar' : SalesChannel[row.channel]}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{row.source}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-slate-900">
                            ₺{row.displayedPrice.toFixed(2)}
                          </span>
                          {row.configuredPrice && canUpdateVariants && (
                            <button
                              type="button"
                              onClick={() => handleRemovePrice(row.configuredPrice!.id)}
                              className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50 cursor-pointer"
                              title="Özel fiyatı kaldır"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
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

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-700">Tarihsel Maliyet Snapshot Kayıtları</span>
                    {history.length > 0 ? (
                      <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto">
                        {history.slice(0, 10).map((item, idx) => (
                          <div key={idx} className="p-2.5 flex items-center justify-between text-xs">
                            <span className="text-slate-600">
                              {item.snapshotTime ? new Date(item.snapshotTime).toLocaleString('tr-TR') : 'Tarih yok'}
                            </span>
                            <span className="font-bold text-slate-900">
                              {item.cost == null ? '—' : `₺${item.cost.toFixed(2)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 p-3 rounded-xl bg-slate-50 border border-dashed text-center">
                        Bu varyanta ait geçmiş maliyet kaydı bulunmamaktadır.
                      </p>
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
                      Reçete malzemelerinden otomatik hesaplanan ve manuel ezilebilen bilgiler.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs text-slate-700">
                      <strong>Tespit Edilen Alerjenler:</strong>{' '}
                      {allergenInfo?.allergenNames && allergenInfo.allergenNames.length > 0
                        ? allergenInfo.allergenNames.join(', ')
                        : 'Bildirilen alerjen bulunamadı.'}
                    </div>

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
                      <span className="text-xs font-bold text-slate-800">Manuel Alerjen Ezme / Not Ekleme</span>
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
            </main>
          </div>
        )}
      </Drawer>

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
