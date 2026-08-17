import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Settings, Save, Loader2, Package, Utensils, CheckCircle2 } from 'lucide-react';
import { settingsService, type ProductSettingsDto, type InventorySettingsDto } from '../../api/services';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'product' | 'inventory'>('product');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProductSaveConfirmationOpen, setIsProductSaveConfirmationOpen] = useState(false);

  const [productSettings, setProductSettings] = useState<ProductSettingsDto>({
    defaultCurrency: 'TRY',
    minimumMarginPercentage: 30,
    defaultTaxRatePercentage: 10,
  });

  const [inventorySettings, setInventorySettings] = useState<InventorySettingsDto>({
    autoCreatePurchaseOrdersOnLowStock: false,
    defaultLeadTimeDays: 2,
    lowStockAlertEmailEnabled: true,
    allowNegativeStock: false,
  });
  const initialProductSettings = useRef<ProductSettingsDto>(productSettings);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      settingsService.getProductSettings().catch(() => null),
      settingsService.getInventorySettings().catch(() => inventorySettings),
    ])
      .then(([prodRes, invRes]) => {
        if (prodRes) {
          setProductSettings(prodRes);
          initialProductSettings.current = prodRes;
        } else {
          setErrorMessage('Ürün ayarları yüklenemedi. Varsayılan değerler gösteriliyor.');
        }
        if (invRes) setInventorySettings(invRes);
      })
      .finally(() => setLoading(false));
  }, []);

  const productChanges = useMemo(() => [
    ['Para birimi', initialProductSettings.current.defaultCurrency, productSettings.defaultCurrency],
    ['Minimum marj', `%${initialProductSettings.current.minimumMarginPercentage}`, `%${productSettings.minimumMarginPercentage}`],
    ['Varsayılan KDV', `%${initialProductSettings.current.defaultTaxRatePercentage}`, `%${productSettings.defaultTaxRatePercentage}`],
  ].filter(([, before, after]) => before !== after), [productSettings]);

  const validateProductSettings = () => {
    if (!/^[A-Z]{3}$/.test(productSettings.defaultCurrency)) return 'Para birimi üç harfli ISO kodu olmalıdır.';
    if (!Number.isFinite(productSettings.minimumMarginPercentage) || productSettings.minimumMarginPercentage < 0) return 'Minimum marj sıfır veya daha büyük olmalıdır.';
    if (!Number.isFinite(productSettings.defaultTaxRatePercentage) || productSettings.defaultTaxRatePercentage < 0 || productSettings.defaultTaxRatePercentage > 100) return 'Varsayılan KDV oranı %0 ile %100 arasında olmalıdır.';
    return null;
  };

  const saveProductSettings = async () => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const res = await settingsService.updateProductSettings(productSettings);
      const nextSettings = res || productSettings;
      setProductSettings(nextSettings);
      initialProductSettings.current = nextSettings;
      setSuccessMessage('Ürün ayarları başarıyla güncellendi.');
      setIsProductSaveConfirmationOpen(false);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Ürün ayarları kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);
    if (activeTab === 'product') {
      const validationMessage = validateProductSettings();
      if (validationMessage) { setErrorMessage(validationMessage); return; }
      setIsProductSaveConfirmationOpen(true);
      return;
    }
    setSaving(true);
    try {
      const res = await settingsService.updateInventorySettings(inventorySettings);
      setInventorySettings(res || inventorySettings);
      setSuccessMessage('Ayarlar başarıyla güncellendi.');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Ayarlar kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '4rem', color: 'hsl(240 5% 45%)' }}>
        <Loader2 size={36} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} />
        <div>Sistem ayarları yükleniyor...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Settings color="#10b981" size={28} />
            <span>Sistem & Modül Ayarları</span>
          </h1>
          <p className="page-description">Ürün kataloğu, reçete maliyetlendirmesi ve envanter stok davranışı yapılandırmaları.</p>
        </div>
      </div>

      {successMessage && (
        <div className="card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', padding: '1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && <div role="alert" className="card" style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#b91c1c', padding: '1rem', marginBottom: '1.5rem' }}>{errorMessage}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
        <button
          className={`btn ${activeTab === 'product' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('product')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Utensils size={18} /> Ürün Ayarları
        </button>
        <button
          className={`btn ${activeTab === 'inventory' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('inventory')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Package size={18} /> Envanter Ayarları
        </button>
      </div>

      <div className="card" style={{ maxWidth: '680px' }}>
        <form onSubmit={handleSave}>
          {activeTab === 'product' && (
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', color: '#0f172a' }}>Ürün ve Satış Yapılandırması</h3>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="default-currency" className="form-label">Varsayılan Para Birimi</label>
                <select id="default-currency" className="form-select" value={productSettings.defaultCurrency} onChange={(e) => setProductSettings({ ...productSettings, defaultCurrency: e.target.value })}>
                  <option value="TRY">Türk Lirası (₺ - TRY)</option>
                  <option value="USD">Amerikan Doları ($ - USD)</option>
                  <option value="EUR">Euro (€ - EUR)</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="minimum-margin" className="form-label">Minimum Kâr Marjı (%)</label>
                <input id="minimum-margin" type="number" min="0" step="0.01" className="form-input" value={productSettings.minimumMarginPercentage} onChange={(e) => setProductSettings({ ...productSettings, minimumMarginPercentage: Number(e.target.value) })} />
              </div>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="default-tax-rate" className="form-label">Varsayılan KDV Oranı (%)</label>
                <input id="default-tax-rate" type="number" min="0" max="100" className="form-input" value={productSettings.defaultTaxRatePercentage} onChange={(e) => setProductSettings({ ...productSettings, defaultTaxRatePercentage: Number(e.target.value) })} />
                <p className="text-xs text-slate-500 mt-1">Ürün override → kategori → bu varsayılan sırası kullanılır. Değişiklik geçmiş siparişlerin donmuş KDV tutarlarını değiştirmez.</p>
              </div>
            </div>
          )}

          {activeTab === 'inventory' && (
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1.25rem', color: '#0f172a' }}>Envanter ve Stok Kuralları</h3>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Varsayılan Tedarik Süresi (Gün)</label>
                <input type="number" min="0" className="form-input" value={inventorySettings.defaultLeadTimeDays} onChange={(e) => setInventorySettings({ ...inventorySettings, defaultLeadTimeDays: Number(e.target.value) })} />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ minWidth: '140px' }}>
              {saving ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Kaydediliyor...</> : <><Save size={16} /> Kaydet</>}
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        isOpen={isProductSaveConfirmationOpen}
        onClose={() => setIsProductSaveConfirmationOpen(false)}
        onConfirm={saveProductSettings}
        loading={saving}
        variant="warning"
        title="Ürün ayarlarını kaydet"
        confirmText="Kaydet"
        message={<div className="space-y-3 text-sm text-slate-600"><p>Değişiklikler ürün ve kategori override'ı olmayan kayıtlarda kullanılır. Geçmiş siparişlerin donmuş vergi tutarları değişmez.</p><div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">{productChanges.length ? productChanges.map(([label, before, after]) => <p key={label}><strong>{label}:</strong> {before} → {after}</p>) : <p>Değerlerde değişiklik yok.</p>}</div><p>Efektif KDV sırası: ürün override → kategori → varsayılan ürün ayarı.</p></div>}
      />
    </div>
  );
};

export default SettingsView;
