import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, History, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { ingredientService, organizationUnitService, type IngredientDefinitionLookupDto, type ProductDto } from '../../../api/services';
import {
  productVariantService,
  type ProductCostSnapshotDto,
  type ProductVariantDto,
  type UpdateProductVariantDto,
} from '../../../api/services/product/productVariantService';
import {
  productVariantPriceService,
  type ProductVariantPriceDto,
} from '../../../api/services/product/productVariantPriceService';
import { ProductStockMode, SalesChannel } from '../../../api/models/commerce';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { productAllergenService, type ProductAllergenInfoDto } from '../../../api/services/inventory/productAllergenService';
import { usePermission } from '../../../context/AbpContext';

interface Props {
  isOpen: boolean;
  product: ProductDto | null;
  onClose: () => void;
  onSuccess: () => void;
  onError: (message: string) => void;
}

const emptyVariant = (product?: ProductDto | null): UpdateProductVariantDto => ({
  name: '', price: product?.price ?? 0, unit: product?.unit ?? 'adet', displayOrder: 0,
  stockMode: product?.stockMode ?? ProductStockMode.Recipe,
});

export default function ProductVariantManagementDrawer({ isOpen, product, onClose, onSuccess, onError }: Props) {
  const { isGranted } = usePermission();
  const canCreateVariants = isGranted('Product.Products.Create');
  const canUpdateVariants = isGranted('Product.Products.Update');
  const canDeleteVariants = isGranted('Product.Products.Delete');
  const canViewAllergens = isGranted('Inventory.Allergens.View');
  const canManageAllergenOverride = isGranted('Inventory.Allergens.ManageManualOverride');
  const [variants, setVariants] = useState<ProductVariantDto[]>([]);
  const [selected, setSelected] = useState<ProductVariantDto | null>(null);
  const [form, setForm] = useState<UpdateProductVariantDto>(emptyVariant(product));
  const [prices, setPrices] = useState<ProductVariantPriceDto[]>([]);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [initialBranchIds, setInitialBranchIds] = useState<string[]>([]);
  const [variantBranchMap, setVariantBranchMap] = useState<Record<string, string[]>>({});
  const [branches, setBranches] = useState<Array<{ id: string; displayName: string }>>([]);
  const [ingredientDefinitions, setIngredientDefinitions] = useState<IngredientDefinitionLookupDto[]>([]);
  const [newVariantCode, setNewVariantCode] = useState('');
  const [history, setHistory] = useState<ProductCostSnapshotDto[]>([]);
  const [priceBranchId, setPriceBranchId] = useState('');
  const [costBranchId, setCostBranchId] = useState('');
  const [priceChannel, setPriceChannel] = useState<SalesChannel | ''>('');
  const [overridePrice, setOverridePrice] = useState<number | ''>('');
  const [allergenInfo, setAllergenInfo] = useState<ProductAllergenInfoDto | null>(null);
  const [manualAllergens, setManualAllergens] = useState('');
  const [crossContaminationNote, setCrossContaminationNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!product) return;
    setLoading(true);
    try {
      const [list, context, ingredients] = await Promise.all([
        productVariantService.getList(product.id),
        organizationUnitService.getContext(true),
        ingredientService.getIngredientDefinitionsLookup().catch(() => []),
      ]);
      setVariants(list);
      setBranches((context.accessibleOrganizationUnits ?? []).map((x) => ({ id: x.id, displayName: x.displayName })));
      setIngredientDefinitions(ingredients);
      const branchEntries = await Promise.all(list.map(async (variant) => [variant.id, await productVariantService.getOrganizationUnitIds(variant.id).catch(() => [])] as const));
      setVariantBranchMap(Object.fromEntries(branchEntries));
      const first = list.find((x) => x.isDefault) ?? list[0] ?? null;
      setSelected(first);
    } catch (error) {
      onError(parseApiError(error, 'Varyantlar yüklenemedi.').message);
    } finally { setLoading(false); }
  }, [product, onError]);

  useEffect(() => { if (isOpen) void load(); }, [isOpen, load]);
  useEffect(() => {
    if (!selected) { setForm(emptyVariant(product)); setPrices([]); setBranchIds([]); setInitialBranchIds([]); setHistory([]); setAllergenInfo(null); return; }
    setForm({ name: selected.name ?? '', price: selected.price, unit: selected.unit, displayOrder: selected.displayOrder, stockMode: selected.stockMode,
      stockIngredientDefinitionId: selected.stockIngredientDefinitionId ?? null, stockQuantity: selected.stockQuantity ?? null, stockUnitCode: selected.stockUnitCode ?? null });
    void Promise.all([
      productVariantPriceService.getList(selected.id), productVariantService.getOrganizationUnitIds(selected.id), productVariantService.getCostHistory(selected.id),
      canViewAllergens ? productAllergenService.get(selected.id) : Promise.resolve(null),
    ]).then(([nextPrices, nextBranches, nextHistory, nextAllergens]) => {
      setPrices(nextPrices); setBranchIds(nextBranches); setInitialBranchIds(nextBranches); setHistory(nextHistory); setAllergenInfo(nextAllergens);
      setManualAllergens(nextAllergens?.allergenNames.join(', ') ?? '');
      setCrossContaminationNote(nextAllergens?.crossContaminationNote ?? '');
    })
      .catch((error) => onError(parseApiError(error, 'Varyant detayları yüklenemedi.').message));
  }, [selected, product, onError, canViewAllergens]);

  const priceRows = useMemo(() => prices.map((x) => ({ ...x, channel: x.salesChannel == null ? 'Tüm kanallar' : SalesChannel[x.salesChannel] })), [prices]);
  const priceMatrix = useMemo(() => branches.flatMap((branch) => [null, SalesChannel.InStore, SalesChannel.Phone, SalesChannel.OnlinePlatform].map((channel) => {
    const channelPrice = prices.find((price) => price.organizationUnitId === branch.id && price.salesChannel === channel);
    const branchDefaultPrice = prices.find((price) => price.organizationUnitId === branch.id && price.salesChannel == null);
    const source = channelPrice ? (channel == null ? 'Varyant + şube' : 'Varyant + şube + kanal') : branchDefaultPrice ? 'Varyant + şube' : 'Varyant varsayılanı';
    return { branch, channel, configuredPrice: channelPrice, displayedPrice: channelPrice?.price ?? branchDefaultPrice?.price ?? selected?.price ?? 0, source };
  })), [branches, prices, selected?.price]);
  const branchChanges = useMemo(() => ({
    opened: branchIds.filter((id) => !initialBranchIds.includes(id)).length,
    closed: initialBranchIds.filter((id) => !branchIds.includes(id)).length,
  }), [branchIds, initialBranchIds]);
  const costSummary = useMemo(() => {
    const branchPrice = costBranchId ? prices.find((price) => price.organizationUnitId === costBranchId && price.salesChannel == null) : undefined;
    const salePrice = branchPrice?.price ?? selected?.price ?? 0;
    const latestCost = [...history].sort((a, b) => new Date(b.snapshotTime ?? 0).getTime() - new Date(a.snapshotTime ?? 0).getTime())[0];
    const cost = latestCost?.cost;
    return {
      salePrice,
      cost,
      costCurrency: latestCost?.currency,
      currency: branchPrice ? selected?.currency ?? '' : selected?.currency ?? '',
      priceSource: branchPrice ? 'Varyant + şube fiyatı' : 'Varyant varsayılan fiyatı',
      margin: typeof cost === 'number' && salePrice > 0 ? ((salePrice - cost) / salePrice) * 100 : null,
    };
  }, [costBranchId, prices, selected, history]);
  if (!isOpen || !product) return null;

  const selectVariant = (variant: ProductVariantDto) => setSelected(variant);
  const newVariant = () => { setSelected(null); setNewVariantCode(`${product.code ?? 'PRD'}-${Date.now().toString().slice(-5)}`); setForm(emptyVariant(product)); };
  const compatibleStockUnits = useMemo(() => {
    const ingredient = ingredientDefinitions.find((item) => item.id === form.stockIngredientDefinitionId);
    if (!ingredient) return [];
    return Array.from(new Set([ingredient.baseUnitCode, ...(ingredient.recipeUnitCodes ?? [])].filter(Boolean)));
  }, [ingredientDefinitions, form.stockIngredientDefinitionId]);
  const save = async () => {
    if (form.stockMode === ProductStockMode.DirectStockLink && (!form.stockIngredientDefinitionId || !form.stockQuantity || form.stockQuantity <= 0 || !form.stockUnitCode)) {
      onError('Doğrudan stok bağlantısı için malzeme, pozitif miktar ve uyumlu birim zorunludur.');
      return;
    }
    setSaving(true);
    try {
      if (selected) await productVariantService.update(selected.id, form);
      else await productVariantService.create(product.id, { ...form, code: newVariantCode.trim() || `${product.code ?? 'PRD'}-${Date.now().toString().slice(-5)}`, currency: product.currency });
      await load(); onSuccess();
    } catch (error) { onError(parseApiError(error, 'Varyant kaydedilemedi.').message); }
    finally { setSaving(false); }
  };
  const toggleBranch = (id: string) => {
    if (!selected) return;
    const next = branchIds.includes(id) ? branchIds.filter((x) => x !== id) : [...branchIds, id];
    setBranchIds(next);
  };
  const saveBranches = async () => {
    if (!selected) return;
    try { await productVariantService.setOrganizationUnits(selected.id, branchIds); setInitialBranchIds(branchIds); setVariantBranchMap((current) => ({ ...current, [selected.id]: branchIds })); onSuccess(); }
    catch (error) { onError(parseApiError(error, 'Şube kullanılabilirliği güncellenemedi.').message); }
  };
  const remove = async () => {
    if (!selected || variants.length <= 1) { onError('Ürünün son varyantı silinemez.'); return; }
    if (!window.confirm(`"${selected.name || selected.code}" varyantı silinsin mi?`)) return;
    try { await productVariantService.delete(selected.id); setSelected(null); await load(); onSuccess(); }
    catch (error) { onError(parseApiError(error, 'Varyant silinemedi.').message); }
  };
  const toggleActive = async () => {
    if (!selected) return;
    try {
      if (selected.isActive) await productVariantService.deactivate(selected.id);
      else await productVariantService.activate(selected.id);
      await load(); onSuccess();
    } catch (error) { onError(parseApiError(error, 'Varyant durumu güncellenemedi.').message); }
  };
  const savePrice = async () => {
    if (!selected || !priceBranchId || overridePrice === '') return;
    if (Number(overridePrice) < 0) { onError('Fiyat negatif olamaz.'); return; }
    try {
      await productVariantPriceService.set(selected.id, { organizationUnitId: priceBranchId, salesChannel: priceChannel === '' ? null : priceChannel, price: Number(overridePrice) });
      setPrices(await productVariantPriceService.getList(selected.id));
      setOverridePrice(''); setPriceChannel(''); onSuccess();
    } catch (error) { onError(parseApiError(error, 'Kanal fiyatı kaydedilemedi.').message); }
  };
  const removePrice = async (priceId: string) => {
    if (!window.confirm('Bu şube/kanal fiyatı silinsin mi?')) return;
    try { await productVariantPriceService.delete(priceId); setPrices(await productVariantPriceService.getList(selected!.id)); onSuccess(); }
    catch (error) { onError(parseApiError(error, 'Şube/kanal fiyatı silinemedi.').message); }
  };
  const saveAllergenOverride = async () => {
    if (!selected) return;
    try {
      await productAllergenService.updateManualInfo(selected.id, {
        allergenNames: manualAllergens.split(',').map((x) => x.trim()).filter(Boolean),
        crossContaminationNote: crossContaminationNote.trim() || null,
      });
      setAllergenInfo(await productAllergenService.get(selected.id));
      onSuccess();
    } catch (error) { onError(parseApiError(error, 'Alerjen bilgisi güncellenemedi.').message); }
  };

  return <Drawer isOpen onClose={onClose} title={`${product.name} · Varyantlar`} subtitle="Varyant, şube ve kanal fiyatlarını yönetin">
    {loading ? <div className="p-8 text-center text-slate-500"><Loader2 className="animate-spin mx-auto mb-2" />Yükleniyor…</div> :
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5">
        <aside className="border border-slate-200 rounded-xl p-2 h-fit">
          {canCreateVariants && <button type="button" onClick={newVariant} className="w-full mb-2 inline-flex justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"><Plus size={15} />Yeni varyant</button>}
          {variants.map((variant) => <button type="button" key={variant.id} onClick={() => selectVariant(variant)} className={`w-full text-left p-2.5 rounded-lg mb-1 text-xs ${selected?.id === variant.id ? 'bg-emerald-50 text-emerald-800' : 'hover:bg-slate-50 text-slate-700'}`}>
            <span className="flex items-center justify-between gap-2"><strong className="block truncate">{variants.length === 1 ? (variant.name || product.name) : `${product.name} - ${variant.name || variant.code}`}</strong>{variant.isDefault && <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">Varsayılan</span>}</span><span className="block mt-1 text-slate-500">{variant.code} · {variant.unit} · {ProductStockMode[variant.stockMode]} · {variant.price.toFixed(2)} {variant.currency}</span><span>{variant.isActive ? 'Aktif' : 'Pasif'}</span>
          </button>)}
        </aside>
        <section className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!selected && <label className="text-xs font-semibold text-slate-700">Varyant kodu<input className="mt-1 w-full form-input" value={newVariantCode} onChange={(e) => setNewVariantCode(e.target.value.toUpperCase())} disabled={!canCreateVariants} /></label>}
            <label className="text-xs font-semibold text-slate-700">Varyant adı<input className="mt-1 w-full form-input" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value || null })} disabled={selected ? !canUpdateVariants : !canCreateVariants} /></label>
            <label className="text-xs font-semibold text-slate-700">Satış fiyatı<input type="number" min="0" className="mt-1 w-full form-input" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} disabled={selected ? !canUpdateVariants : !canCreateVariants} /></label>
            <label className="text-xs font-semibold text-slate-700">Birim<input className="mt-1 w-full form-input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} disabled={selected ? !canUpdateVariants : !canCreateVariants} /></label>
            <label className="text-xs font-semibold text-slate-700">Stok modu<select className="mt-1 w-full form-select" value={form.stockMode} onChange={(e) => setForm((current) => ({ ...current, stockMode: Number(e.target.value) as ProductStockMode, stockIngredientDefinitionId: Number(e.target.value) === ProductStockMode.DirectStockLink ? current.stockIngredientDefinitionId : null, stockQuantity: Number(e.target.value) === ProductStockMode.DirectStockLink ? current.stockQuantity : null, stockUnitCode: Number(e.target.value) === ProductStockMode.DirectStockLink ? current.stockUnitCode : null }))} disabled={selected ? !canUpdateVariants : !canCreateVariants}>{Object.entries(ProductStockMode).filter(([, v]) => typeof v === 'number').map(([k, v]) => <option key={k} value={v}>{k}</option>)}</select></label>
          </div>
          {form.stockMode === ProductStockMode.DirectStockLink && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3"><label className="text-xs font-semibold text-slate-700">Malzeme<select className="mt-1 w-full form-select" value={form.stockIngredientDefinitionId ?? ''} onChange={(e) => setForm({ ...form, stockIngredientDefinitionId: e.target.value || null, stockUnitCode: '' })} disabled={selected ? !canUpdateVariants : !canCreateVariants}><option value="">Seçin</option>{ingredientDefinitions.map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>)}</select></label><label className="text-xs font-semibold text-slate-700">Tüketim miktarı<input type="number" min="0.0001" step="any" className="mt-1 w-full form-input" value={form.stockQuantity ?? ''} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value === '' ? null : Number(e.target.value) })} disabled={selected ? !canUpdateVariants : !canCreateVariants} /></label><label className="text-xs font-semibold text-slate-700">Uyumlu birim<select className="mt-1 w-full form-select" value={form.stockUnitCode ?? ''} onChange={(e) => setForm({ ...form, stockUnitCode: e.target.value || null })} disabled={selected ? !canUpdateVariants : !canCreateVariants}><option value="">Seçin</option>{compatibleStockUnits.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select></label></div>}
          <div className="flex gap-2">{((selected && canUpdateVariants) || (!selected && canCreateVariants)) && <button type="button" onClick={save} disabled={saving} className="btn btn-primary"><Save size={15} />Kaydet</button>}{selected && canUpdateVariants && <button type="button" onClick={toggleActive} className="btn btn-secondary">{selected.isActive ? 'Pasifleştir' : 'Aktifleştir'}</button>}{selected && canDeleteVariants && <button type="button" onClick={remove} className="btn btn-danger" disabled={variants.length <= 1} title={variants.length <= 1 ? 'Son varyant silinemez' : undefined}><Trash2 size={15} />Sil</button>}</div>
          {selected && <>
            <div className="border-t pt-4 space-y-3"><div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-bold text-slate-900">Satışa açık şubeler</h4><p className="text-xs text-slate-500 mt-1">Bu seçim yalnızca seçili varyant için replace-all olarak kaydedilir.</p></div>{canUpdateVariants && <button type="button" className="btn btn-secondary text-xs" onClick={() => setBranchIds(branches.map((branch) => branch.id))}>Tüm erişilebilir şubeleri seç</button>}</div><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{branches.map((branch) => <button type="button" key={branch.id} onClick={() => toggleBranch(branch.id)} disabled={!canUpdateVariants} className={`text-left flex items-center gap-2 p-2 rounded-lg border text-xs disabled:cursor-not-allowed disabled:opacity-60 ${branchIds.includes(branch.id) ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200'}`}><span className={`w-4 h-4 rounded border flex items-center justify-center ${branchIds.includes(branch.id) ? 'bg-emerald-600 text-white' : ''}`}>{branchIds.includes(branch.id) && <Check size={12} />}</span>{branch.displayName}</button>)}</div>{canUpdateVariants && <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs"><span>Değişiklik özeti: Açılacak {branchChanges.opened} · Kapanacak {branchChanges.closed}</span><button type="button" className="btn btn-secondary text-xs" disabled={branchChanges.opened + branchChanges.closed === 0} onClick={saveBranches}>Şube değişikliklerini kaydet</button></div>}</div>
            {variants.length > 1 && <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2">Varyant – şube matrisi</h4><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th className="pb-2 pr-3">Varyant</th>{branches.map((branch) => <th key={branch.id} className="pb-2 px-2 whitespace-nowrap">{branch.displayName}</th>)}</tr></thead><tbody>{variants.map((variant) => <tr key={variant.id} className={selected?.id === variant.id ? 'bg-emerald-50' : 'border-t border-slate-100'}><td className="py-2 pr-3 font-medium"><button type="button" onClick={() => selectVariant(variant)} className="hover:text-emerald-700">{variant.name || variant.code}</button></td>{branches.map((branch) => <td key={branch.id} className="px-2 text-center">{(variantBranchMap[variant.id] ?? []).includes(branch.id) ? <Check className="inline text-emerald-600" size={15} aria-label="Satışa açık" /> : <span className="text-slate-300" aria-label="Satışa kapalı">—</span>}</td>)}</tr>)}</tbody></table></div></div>}
            <div className="border-t pt-4 space-y-3"><div><h4 className="text-sm font-bold text-slate-900">Şube / kanal fiyatları</h4><p className="text-xs text-slate-500 mt-1">Fiyat kaynağı sırası: şube + kanal → şube / tüm kanallar → varyant varsayılanı. POS efektif fiyatı bu ekranda tahmin edilmez.</p></div>{canUpdateVariants && <div className="grid grid-cols-1 sm:grid-cols-4 gap-2"><select aria-label="Fiyat şubesi" className="form-select text-xs" value={priceBranchId} onChange={(e) => setPriceBranchId(e.target.value)}><option value="">Şube seçin</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}</select><select aria-label="Satış kanalı" className="form-select text-xs" value={priceChannel} onChange={(e) => setPriceChannel(e.target.value === '' ? '' : Number(e.target.value) as SalesChannel)}><option value="">Tüm kanallar</option><option value={SalesChannel.InStore}>Mağaza</option><option value={SalesChannel.Phone}>Telefon</option><option value={SalesChannel.OnlinePlatform}>Online</option></select><input aria-label="Kanal fiyatı" type="number" min="0" className="form-input text-xs" placeholder={`Fiyat (${selected.currency})`} value={overridePrice} onChange={(e) => setOverridePrice(e.target.value === '' ? '' : Number(e.target.value))} /><button type="button" onClick={savePrice} className="btn btn-secondary text-xs">Fiyatı kaydet</button></div>}<div className="grid grid-cols-1 lg:grid-cols-2 gap-2">{priceMatrix.map((row) => <div key={`${row.branch.id}-${row.channel ?? 'all'}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs"><div><strong>{row.branch.displayName} · {row.channel == null ? 'Tüm kanallar' : SalesChannel[row.channel]}</strong><span className="block mt-1 text-slate-500">{row.source}</span></div><div className="flex items-center gap-2"><strong>{row.displayedPrice.toFixed(2)} {selected.currency}</strong>{row.configuredPrice && canUpdateVariants && <button type="button" className="text-rose-600 hover:text-rose-700" aria-label={`${row.branch.displayName} fiyatını sil`} onClick={() => removePrice(row.configuredPrice!.id)}><Trash2 size={14} /></button>}</div></div>)}</div>{priceRows.length === 0 && <p className="text-xs text-slate-500">Bu varyant için özel fiyat yok; varyant varsayılan fiyatı kullanılır.</p>}</div>
            <div className="border-t pt-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-bold text-slate-900 flex gap-2"><History size={16} />Varyant maliyet görünümü</h4><select aria-label="Maliyet şubesi" className="form-select text-xs" value={costBranchId} onChange={(event) => setCostBranchId(event.target.value)}><option value="">Varsayılan varyant fiyatı</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}</select></div><div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"><div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><span className="block text-slate-500">Satış fiyatı</span><strong>{costSummary.salePrice.toFixed(2)} {costSummary.currency}</strong><span className="block mt-1 text-[10px] text-sky-700">{costSummary.priceSource}</span></div><div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><span className="block text-slate-500">Son reçete maliyeti</span><strong>{costSummary.cost == null ? '—' : `${costSummary.cost.toFixed(2)} ${costSummary.costCurrency ?? costSummary.currency}`}</strong></div><div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><span className="block text-slate-500">Brüt marj</span><strong className={costSummary.margin != null && costSummary.margin < 30 ? 'text-amber-700' : 'text-emerald-700'}>{costSummary.margin == null ? '—' : `%${costSummary.margin.toFixed(1)}`}</strong></div></div><p className="text-[11px] text-amber-700">Kanal bazlı efektif fiyat okuma API’si olmadığından kanal marjı tahmin edilmez.</p>{history.length ? <div className="space-y-1">{[...history].sort((a, b) => new Date(b.snapshotTime ?? 0).getTime() - new Date(a.snapshotTime ?? 0).getTime()).slice(0, 8).map((item, index) => <div key={index} className="text-xs flex justify-between py-1"><span>{item.snapshotTime ? new Date(item.snapshotTime).toLocaleString('tr-TR') : 'Tarih yok'}</span><span>{item.cost == null ? '—' : `${item.cost} ${item.currency ?? ''}`}</span></div>)}</div> : <p className="text-xs text-slate-500">Bu varyant için maliyet geçmişi bulunmuyor.</p>}</div>
            {canViewAllergens && <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2">Alerjen ve besin bilgisi</h4>{allergenInfo?.isUnknown ? <p className="text-xs text-amber-700">Alerjen bilgisi henüz hesaplanamadı.</p> : <><p className="text-xs text-slate-600">{allergenInfo?.allergenNames.length ? allergenInfo.allergenNames.join(', ') : 'Bildirilen alerjen yok.'}</p>{allergenInfo?.crossContaminationNote && <p className="text-xs text-amber-700 mt-1">Çapraz bulaşma: {allergenInfo.crossContaminationNote}</p>}{allergenInfo?.nutrition && <p className="text-xs text-slate-500 mt-1">Kalori: {allergenInfo.nutrition.calories ?? '—'} · Protein: {allergenInfo.nutrition.protein ?? '—'} · Yağ: {allergenInfo.nutrition.fat ?? '—'} · Karbonhidrat: {allergenInfo.nutrition.carbs ?? '—'}</p>}</>}{canManageAllergenOverride && <div className="mt-3 grid gap-2"><input aria-label="Manuel alerjenler" className="form-input text-xs" value={manualAllergens} onChange={(e) => setManualAllergens(e.target.value)} placeholder="Alerjenleri virgülle ayırın" /><input aria-label="Çapraz bulaşma notu" className="form-input text-xs" value={crossContaminationNote} onChange={(e) => setCrossContaminationNote(e.target.value)} placeholder="Çapraz bulaşma notu" /><button type="button" className="btn btn-secondary text-xs w-fit" onClick={saveAllergenOverride}>Manuel bilgiyi kaydet</button></div>}</div>}
          </>}
        </section>
      </div>}
  </Drawer>;
}
