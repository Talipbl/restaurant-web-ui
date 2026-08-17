import React, { useState, useEffect } from 'react';
import { Settings, Save, Loader2, Package, Utensils, CheckCircle2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { settingsService, type ProductSettingsDto, type InventorySettingsDto } from '../../api/services';

export const SettingsView: React.FC = () => {
  const { l } = useLocalization();
  const [activeTab, setActiveTab] = useState<'product' | 'inventory'>('product');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [productSettings, setProductSettings] = useState<ProductSettingsDto>({
    defaultCurrency: 'TRY',
    minimumProfitMarginPercentage: 30,
    defaultTaxRatePercentage: 10,
  });

  const [inventorySettings, setInventorySettings] = useState<InventorySettingsDto>({
    autoCreatePurchaseOrdersOnLowStock: false,
    defaultLeadTimeDays: 2,
    lowStockAlertEmailEnabled: true,
    allowNegativeStock: false,
  });

  useEffect(() => {
    setLoading(true);
    Promise.all([
      settingsService.getProductSettings().catch(() => productSettings),
      settingsService.getInventorySettings().catch(() => inventorySettings),
    ])
      .then(([prodRes, invRes]) => {
        if (prodRes) setProductSettings(prodRes);
        if (invRes) setInventorySettings(invRes);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'product' && !window.confirm(`Ürün ayarları güncellenecek:\n• Para birimi: ${productSettings.defaultCurrency}\n• Minimum marj: %${productSettings.minimumProfitMarginPercentage}\n• Varsayılan KDV: %${productSettings.defaultTaxRatePercentage}\n\nBu değişiklik geçmiş siparişlerin donmuş vergi tutarlarını etkilemez.`)) {
      return;
    }
    setSaving(true);
    setSuccessMessage(null);
    try {
      if (activeTab === 'product') {
        const res = await settingsService.updateProductSettings(productSettings);
        setProductSettings(res || productSettings);
      } else {
        const res = await settingsService.updateInventorySettings(inventorySettings);
        setInventorySettings(res || inventorySettings);
      }
      setSuccessMessage('Ayarlar başarıyla güncellendi.');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: any) {
      alert(err?.message || 'Ayarlar kaydedilemedi.');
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
                <label className="form-label">Varsayılan Para Birimi</label>
                <select className="form-select" value={productSettings.defaultCurrency} onChange={(e) => setProductSettings({ ...productSettings, defaultCurrency: e.target.value })}>
                  <option value="TRY">Türk Lirası (₺ - TRY)</option>
                  <option value="USD">Amerikan Doları ($ - USD)</option>
                  <option value="EUR">Euro (€ - EUR)</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Minimum Kâr Marjı (%)</label>
                <input type="number" min="0" max="1000" className="form-input" value={productSettings.minimumProfitMarginPercentage} onChange={(e) => setProductSettings({ ...productSettings, minimumProfitMarginPercentage: Number(e.target.value) })} />
              </div>
              <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Varsayılan KDV Oranı (%)</label>
                <input type="number" min="0" max="100" className="form-input" value={productSettings.defaultTaxRatePercentage} onChange={(e) => setProductSettings({ ...productSettings, defaultTaxRatePercentage: Number(e.target.value) })} />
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
    </div>
  );
};

export default SettingsView;
