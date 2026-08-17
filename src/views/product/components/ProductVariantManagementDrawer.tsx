import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, History, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { organizationUnitService, type ProductDto } from '../../../api/services';
import {
  productVariantService,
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
  const [variants, setVariants] = useState<ProductVariantDto[]>([]);
  const [selected, setSelected] = useState<ProductVariantDto | null>(null);
  const [form, setForm] = useState<UpdateProductVariantDto>(emptyVariant(product));
  const [prices, setPrices] = useState<ProductVariantPriceDto[]>([]);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [branches, setBranches] = useState<Array<{ id: string; displayName: string }>>([]);
  const [history, setHistory] = useState<Array<{ snapshotTime?: string; cost?: number; currency?: string }>>([]);
  const [priceBranchId, setPriceBranchId] = useState('');
  const [priceChannel, setPriceChannel] = useState<SalesChannel | ''>('');
  const [overridePrice, setOverridePrice] = useState<number | ''>('');
  const [allergenInfo, setAllergenInfo] = useState<ProductAllergenInfoDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!product) return;
    setLoading(true);
    try {
      const [list, context] = await Promise.all([
        productVariantService.getList(product.id),
        organizationUnitService.getContext(true),
      ]);
      setVariants(list);
      setBranches((context.accessibleOrganizationUnits ?? []).map((x) => ({ id: x.id, displayName: x.displayName })));
      const first = list.find((x) => x.isDefault) ?? list[0] ?? null;
      setSelected(first);
    } catch (error) {
      onError(parseApiError(error, 'Varyantlar yüklenemedi.').message);
    } finally { setLoading(false); }
  }, [product, onError]);

  useEffect(() => { if (isOpen) void load(); }, [isOpen, load]);
  useEffect(() => {
    if (!selected) { setForm(emptyVariant(product)); setPrices([]); setBranchIds([]); setHistory([]); setAllergenInfo(null); return; }
    setForm({ name: selected.name ?? '', price: selected.price, unit: selected.unit, displayOrder: selected.displayOrder, stockMode: selected.stockMode,
      stockIngredientDefinitionId: selected.stockIngredientDefinitionId ?? null, stockQuantity: selected.stockQuantity ?? null, stockUnitCode: selected.stockUnitCode ?? null });
    void Promise.all([
      productVariantPriceService.getList(selected.id), productVariantService.getOrganizationUnitIds(selected.id), productVariantService.getCostHistory(selected.id),
      productAllergenService.get(selected.id),
    ]).then(([nextPrices, nextBranches, nextHistory, nextAllergens]) => { setPrices(nextPrices); setBranchIds(nextBranches); setHistory(nextHistory); setAllergenInfo(nextAllergens); })
      .catch((error) => onError(parseApiError(error, 'Varyant detayları yüklenemedi.').message));
  }, [selected, product, onError]);

  const priceRows = useMemo(() => prices.map((x) => ({ ...x, channel: x.salesChannel == null ? 'Tüm kanallar' : SalesChannel[x.salesChannel] })), [prices]);
  if (!isOpen || !product) return null;

  const selectVariant = (variant: ProductVariantDto) => setSelected(variant);
  const newVariant = () => { setSelected(null); setForm(emptyVariant(product)); };
  const save = async () => {
    setSaving(true);
    try {
      if (selected) await productVariantService.update(selected.id, form);
      else await productVariantService.create(product.id, { ...form, code: `${product.code ?? 'PRD'}-${Date.now().toString().slice(-5)}`, currency: product.currency });
      await load(); onSuccess();
    } catch (error) { onError(parseApiError(error, 'Varyant kaydedilemedi.').message); }
    finally { setSaving(false); }
  };
  const toggleBranch = async (id: string) => {
    if (!selected) return;
    const next = branchIds.includes(id) ? branchIds.filter((x) => x !== id) : [...branchIds, id];
    setBranchIds(next);
    try { await productVariantService.setOrganizationUnits(selected.id, next); onSuccess(); }
    catch (error) { setBranchIds(branchIds); onError(parseApiError(error, 'Şube kullanılabilirliği güncellenemedi.').message); }
  };
  const remove = async () => {
    if (!selected || !window.confirm(`"${selected.name || selected.code}" varyantı silinsin mi?`)) return;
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
    try {
      await productVariantPriceService.set(selected.id, { organizationUnitId: priceBranchId, salesChannel: priceChannel === '' ? null : priceChannel, price: Number(overridePrice) });
      setPrices(await productVariantPriceService.getList(selected.id));
      setOverridePrice(''); setPriceChannel(''); onSuccess();
    } catch (error) { onError(parseApiError(error, 'Kanal fiyatı kaydedilemedi.').message); }
  };

  return <Drawer isOpen onClose={onClose} title={`${product.name} · Varyantlar`} subtitle="Varyant, şube ve kanal fiyatlarını yönetin">
    {loading ? <div className="p-8 text-center text-slate-500"><Loader2 className="animate-spin mx-auto mb-2" />Yükleniyor…</div> :
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-5">
        <aside className="border border-slate-200 rounded-xl p-2 h-fit">
          <button type="button" onClick={newVariant} className="w-full mb-2 inline-flex justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"><Plus size={15} />Yeni varyant</button>
          {variants.map((variant) => <button type="button" key={variant.id} onClick={() => selectVariant(variant)} className={`w-full text-left p-2.5 rounded-lg mb-1 text-xs ${selected?.id === variant.id ? 'bg-emerald-50 text-emerald-800' : 'hover:bg-slate-50 text-slate-700'}`}>
            <strong className="block">{variant.name || product.name}</strong><span>{variant.code} · {variant.isActive ? 'Aktif' : 'Pasif'}</span>
          </button>)}
        </aside>
        <section className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-semibold text-slate-700">Varyant adı<input className="mt-1 w-full form-input" value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value || null })} /></label>
            <label className="text-xs font-semibold text-slate-700">Satış fiyatı<input type="number" min="0" className="mt-1 w-full form-input" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></label>
            <label className="text-xs font-semibold text-slate-700">Birim<input className="mt-1 w-full form-input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-700">Stok modu<select className="mt-1 w-full form-select" value={form.stockMode} onChange={(e) => setForm({ ...form, stockMode: Number(e.target.value) as ProductStockMode })}>{Object.entries(ProductStockMode).filter(([, v]) => typeof v === 'number').map(([k, v]) => <option key={k} value={v}>{k}</option>)}</select></label>
          </div>
          <div className="flex gap-2"><button type="button" onClick={save} disabled={saving} className="btn btn-primary"><Save size={15} />Kaydet</button>{selected && <button type="button" onClick={toggleActive} className="btn btn-secondary">{selected.isActive ? 'Pasifleştir' : 'Aktifleştir'}</button>}{selected && !selected.isDefault && <button type="button" onClick={remove} className="btn btn-danger"><Trash2 size={15} />Sil</button>}</div>
          {selected && <>
            <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2">Satışa açık şubeler</h4><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{branches.map((branch) => <button type="button" key={branch.id} onClick={() => toggleBranch(branch.id)} className={`text-left flex items-center gap-2 p-2 rounded-lg border text-xs ${branchIds.includes(branch.id) ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200'}`}><span className={`w-4 h-4 rounded border flex items-center justify-center ${branchIds.includes(branch.id) ? 'bg-emerald-600 text-white' : ''}`}>{branchIds.includes(branch.id) && <Check size={12} />}</span>{branch.displayName}</button>)}</div></div>
            <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2">Şube / kanal fiyatları</h4><div className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-3"><select aria-label="Fiyat şubesi" className="form-select text-xs" value={priceBranchId} onChange={(e) => setPriceBranchId(e.target.value)}><option value="">Şube seçin</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.displayName}</option>)}</select><select aria-label="Satış kanalı" className="form-select text-xs" value={priceChannel} onChange={(e) => setPriceChannel(e.target.value === '' ? '' : Number(e.target.value) as SalesChannel)}><option value="">Tüm kanallar</option><option value={SalesChannel.InStore}>Mağaza</option><option value={SalesChannel.Phone}>Telefon</option><option value={SalesChannel.OnlinePlatform}>Online</option></select><input aria-label="Kanal fiyatı" type="number" min="0" className="form-input text-xs" placeholder="Fiyat" value={overridePrice} onChange={(e) => setOverridePrice(e.target.value === '' ? '' : Number(e.target.value))} /><button type="button" onClick={savePrice} className="btn btn-secondary text-xs">Fiyatı kaydet</button></div>{priceRows.length ? <div className="space-y-1">{priceRows.map((row) => <div key={row.id} className="flex justify-between text-xs p-2 rounded bg-slate-50"><span>{row.organizationUnitName} · {row.channel}</span><strong>{row.price.toFixed(2)}</strong></div>)}</div> : <p className="text-xs text-slate-500">Bu varyant için özel fiyat yok; varsayılan varyant fiyatı kullanılır.</p>}</div>
            <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2 flex gap-2"><History size={16} />Maliyet geçmişi</h4>{history.length ? history.slice(0, 8).map((item, index) => <div key={index} className="text-xs flex justify-between py-1"><span>{item.snapshotTime ? new Date(item.snapshotTime).toLocaleString('tr-TR') : 'Tarih yok'}</span><span>{item.cost == null ? '—' : `${item.cost} ${item.currency ?? ''}`}</span></div>) : <p className="text-xs text-slate-500">Maliyet geçmişi bulunmuyor.</p>}</div>
            <div className="border-t pt-4"><h4 className="text-sm font-bold text-slate-900 mb-2">Alerjen ve besin bilgisi</h4>{allergenInfo?.isUnknown ? <p className="text-xs text-amber-700">Alerjen bilgisi henüz hesaplanamadı.</p> : <><p className="text-xs text-slate-600">{allergenInfo?.allergenNames.length ? allergenInfo.allergenNames.join(', ') : 'Bildirilen alerjen yok.'}</p>{allergenInfo?.crossContaminationNote && <p className="text-xs text-amber-700 mt-1">Çapraz bulaşma: {allergenInfo.crossContaminationNote}</p>}{allergenInfo?.nutrition && <p className="text-xs text-slate-500 mt-1">Kalori: {allergenInfo.nutrition.calories ?? '—'} · Protein: {allergenInfo.nutrition.protein ?? '—'} · Yağ: {allergenInfo.nutrition.fat ?? '—'} · Karbonhidrat: {allergenInfo.nutrition.carbs ?? '—'}</p>}</>}</div>
          </>}
        </section>
      </div>}
  </Drawer>;
}
