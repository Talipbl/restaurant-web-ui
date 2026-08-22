import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Package, Save, Settings, Utensils } from 'lucide-react';
import { settingsService, type InventorySettingsDto, type ProductSettingsDto } from '../../api/services';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Toast from '../../components/common/Toast';
import { usePermission , useLocalization} from '../../context/AbpContext';
import ForbiddenView from '../common/ForbiddenView';

type Section = 'product' | 'inventory';
type ToastState = { message: string; type: 'success' | 'error' } | null;

const defaultProductSettings: ProductSettingsDto = { defaultCurrency: 'TRY', minimumProfitMarginPercentage: 20, defaultTaxRatePercentage: 10 };
const defaultInventorySettings: InventorySettingsDto = {
  allowNegativeStock: false, defaultWasteRate: 0, rejectSaleWithoutRecipe: false,
  priceDeviationWarningThreshold: 10, consumptionLookbackDays: 30, safetyStockDays: 3,
  defaultLeadTimeDays: 7, expirationWarningDays: 7,
};

const SectionButton: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void }> = ({ active, icon, label, onClick }) => (
  <button type="button" className={`btn ${active ? 'btn-primary' : 'btn-secondary'} inline-flex items-center gap-2`} onClick={onClick}>{icon}{label}</button>
);

const SwitchField: React.FC<{ id: string; label: string; description: string; checked: boolean; onChange: (checked: boolean) => void }> = ({ id, label, description, checked, onChange }) => (
  <div className="form-group mb-5">
    <div className="flex items-start justify-between gap-4">
      <div><label htmlFor={id} className="form-label mb-1">{label}</label><p className="text-xs text-slate-500">{description}</p></div>
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} aria-label={label} className="w-5 h-5 mt-0.5 accent-emerald-600 cursor-pointer" />
    </div>
  </div>
);

const NumberField: React.FC<{ id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }> = ({ id, label, value, min, max, step = 1, onChange }) => (
  <div className="form-group mb-5"><label htmlFor={id} className="form-label">{label}</label><input id={id} type="number" min={min} max={max} step={step} className="form-input" value={value} onChange={(event) => onChange(Number(event.target.value))} /></div>
);

const SaveButton: React.FC<{ saving: boolean }> = ({ saving }) => (
  <div className="flex justify-end pt-4 mt-6 border-t border-slate-200"><button type="submit" className="btn btn-primary min-w-[140px]" disabled={saving}>{saving ? <><Loader2 size={16} className="animate-spin" /> Kaydediliyor...</> : <><Save size={16} /> Kaydet</>}</button></div>
);

export const SettingsView: React.FC = () => {
  const { l } = useLocalization();
  const { can } = usePermission();
  const canManageProduct = can('Product.Settings.Manage');
  const canManageInventory = can('Inventory.Settings.Manage');
  const availableSections = ([canManageProduct ? 'product' : null, canManageInventory ? 'inventory' : null].filter(Boolean) as Section[]);
  const [activeSection, setActiveSection] = useState<Section>(availableSections[0] ?? 'product');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingSave, setPendingSave] = useState<Section | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [productSettings, setProductSettings] = useState<ProductSettingsDto>(defaultProductSettings);
  const [inventorySettings, setInventorySettings] = useState<InventorySettingsDto>(defaultInventorySettings);
  const initialProductSettings = useRef<ProductSettingsDto>(defaultProductSettings);
  const initialInventorySettings = useRef<InventorySettingsDto>(defaultInventorySettings);

  useEffect(() => {
    if (activeSection === 'product' && !canManageProduct && canManageInventory) setActiveSection('inventory');
    if (activeSection === 'inventory' && !canManageInventory && canManageProduct) setActiveSection('product');
  }, [activeSection, canManageInventory, canManageProduct]);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      const [productResult, inventoryResult] = await Promise.all([
        canManageProduct ? settingsService.getProductSettings().then((data) => ({ data })).catch(() => ({ error: true })) : Promise.resolve(null),
        canManageInventory ? settingsService.getInventorySettings().then((data) => ({ data })).catch(() => ({ error: true })) : Promise.resolve(null),
      ]);
      if (!active) return;
      const failures: string[] = [];
      if (productResult && 'data' in productResult) { setProductSettings(productResult.data); initialProductSettings.current = productResult.data; } else if (productResult) failures.push('Ürün');
      if (inventoryResult && 'data' in inventoryResult) { setInventorySettings(inventoryResult.data); initialInventorySettings.current = inventoryResult.data; } else if (inventoryResult) failures.push('Envanter');
      if (failures.length) setToast({ message: `${failures.join(' ve ')} ayarları yüklenemedi.`, type: 'error' });
      setLoading(false);
    };
    if (canManageProduct || canManageInventory) void loadSettings(); else setLoading(false);
    return () => { active = false; };
  }, [canManageInventory, canManageProduct]);

  const productChanges = useMemo(() => [
    ['Para birimi', initialProductSettings.current.defaultCurrency, productSettings.defaultCurrency],
    ['Asgari kâr marjı', `%${initialProductSettings.current.minimumProfitMarginPercentage}`, `%${productSettings.minimumProfitMarginPercentage}`],
    ['Varsayılan KDV', `%${initialProductSettings.current.defaultTaxRatePercentage}`, `%${productSettings.defaultTaxRatePercentage}`],
  ].filter(([, before, after]) => before !== after), [productSettings]);
  const inventoryChanges = useMemo(() => [
    ['Negatif stoğa izin', initialInventorySettings.current.allowNegativeStock ? 'Açık' : 'Kapalı', inventorySettings.allowNegativeStock ? 'Açık' : 'Kapalı'],
    ['Varsayılan fire', `%${initialInventorySettings.current.defaultWasteRate}`, `%${inventorySettings.defaultWasteRate}`],
    ['Reçetesiz satışı reddet', initialInventorySettings.current.rejectSaleWithoutRecipe ? 'Açık' : 'Kapalı', inventorySettings.rejectSaleWithoutRecipe ? 'Açık' : 'Kapalı'],
    ['Fiyat sapma eşiği', `%${initialInventorySettings.current.priceDeviationWarningThreshold}`, `%${inventorySettings.priceDeviationWarningThreshold}`],
    ['Tüketim hesap penceresi', `${initialInventorySettings.current.consumptionLookbackDays} gün`, `${inventorySettings.consumptionLookbackDays} gün`],
    ['Emniyet stoğu', `${initialInventorySettings.current.safetyStockDays} gün`, `${inventorySettings.safetyStockDays} gün`],
    ['Varsayılan tedarik süresi', `${initialInventorySettings.current.defaultLeadTimeDays} gün`, `${inventorySettings.defaultLeadTimeDays} gün`],
    ['SKT uyarı eşiği', `${initialInventorySettings.current.expirationWarningDays} gün`, `${inventorySettings.expirationWarningDays} gün`],
  ].filter(([, before, after]) => before !== after), [inventorySettings]);

  const validate = (section: Section): string | null => {
    if (section === 'product') {
      if (!/^[A-Z]{3}$/.test(productSettings.defaultCurrency)) return 'Para birimi üç harfli ISO kodu olmalıdır.';
      if (!Number.isFinite(productSettings.minimumProfitMarginPercentage) || productSettings.minimumProfitMarginPercentage < 0 || productSettings.minimumProfitMarginPercentage > 1000) return 'Asgari kâr marjı %0 ile %1000 arasında olmalıdır.';
      if (!Number.isFinite(productSettings.defaultTaxRatePercentage) || productSettings.defaultTaxRatePercentage < 0 || productSettings.defaultTaxRatePercentage > 100) return 'Varsayılan KDV oranı %0 ile %100 arasında olmalıdır.';
      return null;
    }
    const ranges: Array<[number, number, number, string]> = [
      [inventorySettings.defaultWasteRate, 0, 100, 'Varsayılan fire oranı %0 ile %100 arasında olmalıdır.'], [inventorySettings.priceDeviationWarningThreshold, 0, 1000, 'Fiyat sapma uyarı eşiği %0 ile %1000 arasında olmalıdır.'], [inventorySettings.consumptionLookbackDays, 1, 365, 'Tüketim hesap penceresi 1 ile 365 gün arasında olmalıdır.'], [inventorySettings.safetyStockDays, 0, 90, 'Emniyet stoğu 0 ile 90 gün arasında olmalıdır.'], [inventorySettings.defaultLeadTimeDays, 0, 365, 'Varsayılan tedarik süresi 0 ile 365 gün arasında olmalıdır.'], [inventorySettings.expirationWarningDays, 0, 365, 'SKT uyarı eşiği 0 ile 365 gün arasında olmalıdır.'],
    ];
    return ranges.find(([value, min, max]) => !Number.isFinite(value) || value < min || value > max)?.[3] ?? null;
  };

  const requestSave = (section: Section) => { const message = validate(section); if (message) { setToast({ message, type: 'error' }); return; } setPendingSave(section); };
  const savePendingSection = async () => {
    if (!pendingSave) return;
    setSaving(true);
    try {
      if (pendingSave === 'product') { await settingsService.updateProductSettings(productSettings); const next = await settingsService.getProductSettings(); setProductSettings(next); initialProductSettings.current = next; }
      else { await settingsService.updateInventorySettings(inventorySettings); const next = await settingsService.getInventorySettings(); setInventorySettings(next); initialInventorySettings.current = next; }
      setPendingSave(null); setToast({ message: 'Ayarlar başarıyla güncellendi.', type: 'success' });
    } catch (error: any) { setToast({ message: error?.message || 'Ayarlar kaydedilemedi.', type: 'error' }); }
    finally { setSaving(false); }
  };

  if (!availableSections.length) return <ForbiddenView requiredPermission="Product.Settings.Manage veya Inventory.Settings.Manage" />;
  if (loading) return <div className="text-center p-16 text-slate-500"><Loader2 size={36} className="animate-spin mx-auto mb-4" /><div>{l('LoadingSystemSettings', 'Sistem ayarları yükleniyor...')}</div></div>;
  const activeChanges = pendingSave === 'inventory' ? inventoryChanges : productChanges;
  const pendingTitle = pendingSave === 'inventory' ? 'Envanter ayarlarını kaydet' : 'Ürün ayarlarını kaydet';

  return <div>
    <div className="page-header"><div><h1 className="page-title flex items-center gap-3"><Settings className="text-emerald-500" size={28} /><span>{l('SystemSettings', 'Sistem Ayarları')}</span></h1><p className="page-description">{l('ManageBusinessDefaultsSafely', 'İşletme varsayımlarını, ürün fiyatlandırmasını ve stok kurallarını güvenli biçimde yönetin.')}</p></div></div>
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-2">{canManageProduct && <SectionButton active={activeSection === 'product'} icon={<Utensils size={18} />} label={l('ProductSettings', 'Ürün Ayarları')} onClick={() => setActiveSection('product')} />}{canManageInventory && <SectionButton active={activeSection === 'inventory'} icon={<Package size={18} />} label={l('InventorySettings', 'Envanter Ayarları')} onClick={() => setActiveSection('inventory')} />}</div>
    <div className="card max-w-[760px]">
      {activeSection === 'product' && canManageProduct && <form onSubmit={(event) => { event.preventDefault(); requestSave('product'); }}><h2 className="text-[1.1rem] font-semibold mb-1.5 text-slate-900">{l('ProductAndSalesConfiguration', 'Ürün ve satış yapılandırması')}</h2><p className="text-sm text-slate-500 mb-5">{l('SettingsApplyTenantWide', 'Bu ayarlar tenant genelinde geçerlidir; ürün ve kategori override’ları varsa onlar önceliklidir.')}</p><div className="form-group mb-5"><label htmlFor="default-currency" className="form-label">{l('DefaultCurrency', 'Varsayılan para birimi')}</label><select id="default-currency" className="form-select w-full" value={productSettings.defaultCurrency} onChange={(event) => setProductSettings({ ...productSettings, defaultCurrency: event.target.value })}><option value="TRY">{l('TurkishLiraTry', 'Türk Lirası (₺ - TRY)')}</option><option value="USD">{l('UsDollar', 'Amerikan Doları ($ - USD)')}</option><option value="EUR">Euro (€ - EUR)</option></select></div><NumberField id="minimum-profit-margin" label={l('MinProfitMargin', 'Asgari kâr marjı (%)')} value={productSettings.minimumProfitMarginPercentage} min={0} max={1000} step={0.01} onChange={(minimumProfitMarginPercentage) => setProductSettings({ ...productSettings, minimumProfitMarginPercentage })} /><NumberField id="default-tax-rate" label={l('DefaultVatRate', 'Varsayılan KDV oranı (%)')} value={productSettings.defaultTaxRatePercentage} min={0} max={100} step={0.01} onChange={(defaultTaxRatePercentage) => setProductSettings({ ...productSettings, defaultTaxRatePercentage })} /><p className="text-xs text-slate-500 -mt-3 mb-5">{l('EffectiveVatOrderExplanation', 'Efektif KDV sırası: ürün override → kategori → bu varsayılan. Geçmiş siparişlerin donmuş vergi tutarları değişmez.')}</p><SaveButton saving={saving} /></form>}
      {activeSection === 'inventory' && canManageInventory && <form onSubmit={(event) => { event.preventDefault(); requestSave('inventory'); }}><h2 className="text-[1.1rem] font-semibold mb-1.5 text-slate-900">{l('InventoryAndStockRules', 'Envanter ve stok kuralları')}</h2><p className="text-sm text-slate-500 mb-5">{l('BuAyarlarTenantGenelinde2', 'Bu ayarlar tenant genelinde geçerlidir ve yeni işlemlerde uygulanır.')}</p><h3 className="text-[0.95rem] font-medium mb-3.5 text-slate-700">{l('StockAndSales', 'Stok ve satış')}</h3><SwitchField id="allow-negative-stock" label={l('AllowNegativeStock', 'Negatif stoğa izin ver')} description={l('StockDeductionCanGoBelowAvailable', 'Stok düşümü mevcut miktarın altına inebilir.')} checked={inventorySettings.allowNegativeStock} onChange={(allowNegativeStock) => setInventorySettings({ ...inventorySettings, allowNegativeStock })} /><SwitchField id="reject-sale-without-recipe" label={l('RejectSaleOfProductWithoutRecipe', 'Reçetesiz ürünün satışını reddet')} description={l('NoActiveRecipeCloseWarning', 'Aktif reçete yoksa sipariş kapatma işlemi geri alınır.')} checked={inventorySettings.rejectSaleWithoutRecipe} onChange={(rejectSaleWithoutRecipe) => setInventorySettings({ ...inventorySettings, rejectSaleWithoutRecipe })} /><h3 className="text-[0.95rem] font-medium mt-6 mb-3.5 text-slate-700">{l('PurchasingAndPlanning', 'Satın alma ve planlama')}</h3><NumberField id="default-waste-rate" label={l('DefaultWasteRate', 'Varsayılan fire oranı (%)')} value={inventorySettings.defaultWasteRate} min={0} max={100} step={0.01} onChange={(defaultWasteRate) => setInventorySettings({ ...inventorySettings, defaultWasteRate })} /><NumberField id="price-deviation-warning-threshold" label={l('PriceDeviationWarningThreshold', 'Fiyat sapma uyarı eşiği (%)')} value={inventorySettings.priceDeviationWarningThreshold} min={0} max={1000} step={0.01} onChange={(priceDeviationWarningThreshold) => setInventorySettings({ ...inventorySettings, priceDeviationWarningThreshold })} /><NumberField id="consumption-lookback-days" label={l('ConsumptionRateWindowDays', 'Tüketim hızı hesap penceresi (gün)')} value={inventorySettings.consumptionLookbackDays} min={1} max={365} onChange={(consumptionLookbackDays) => setInventorySettings({ ...inventorySettings, consumptionLookbackDays })} /><NumberField id="safety-stock-days" label={l('SafetyStockDays', 'Emniyet stoğu (gün)')} value={inventorySettings.safetyStockDays} min={0} max={90} onChange={(safetyStockDays) => setInventorySettings({ ...inventorySettings, safetyStockDays })} /><NumberField id="default-lead-time-days" label={l('DefaultLeadTimeDays', 'Varsayılan tedarik süresi (gün)')} value={inventorySettings.defaultLeadTimeDays} min={0} max={365} onChange={(defaultLeadTimeDays) => setInventorySettings({ ...inventorySettings, defaultLeadTimeDays })} /><h3 className="text-[0.95rem] font-medium mt-6 mb-3.5 text-slate-700">Son kullanma</h3><NumberField id="expiration-warning-days" label={l('ExpiryWarningThresholdDays', 'SKT uyarı eşiği (gün)')} value={inventorySettings.expirationWarningDays} min={0} max={365} onChange={(expirationWarningDays) => setInventorySettings({ ...inventorySettings, expirationWarningDays })} /><SaveButton saving={saving} /></form>}
    </div>
    <ConfirmDialog isOpen={pendingSave !== null} onClose={() => setPendingSave(null)} onConfirm={savePendingSection} loading={saving} variant={pendingSave === 'inventory' && inventorySettings.rejectSaleWithoutRecipe ? 'warning' : 'info'} title={pendingTitle} confirmText="Kaydet" message={<div className="space-y-3 text-sm text-slate-600"><p>{pendingSave === 'inventory' ? 'Değişiklikler yeni stok, satın alma ve satış işlemlerinde uygulanır.' : 'Değişiklikler ürün veya kategori override’ı olmayan kayıtlarda kullanılır.'}</p><div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">{activeChanges.length ? activeChanges.map(([label, before, after]) => <p key={label}><strong>{label}:</strong> {before} → {after}</p>) : <p>{l('NoChangeInValues', 'Değerlerde değişiklik yok.')}</p>}</div></div>} />
  </div>;
};

export default SettingsView;
