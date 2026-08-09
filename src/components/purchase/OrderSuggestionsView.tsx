import React, { useState, useEffect } from 'react';
import { ShoppingCart, AlertTriangle, CheckCircle2, ArrowRight, RefreshCw, Loader2, Truck } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useLocalization } from '../../context/AbpContext';
import orderSuggestionService, { type OrderSuggestionItemDto } from '../../api/services/orderSuggestionService';
import supplierService, { type SupplierDto } from '../../api/services/supplierService';
import purchaseOrderService from '../../api/services/purchaseOrderService';

export const OrderSuggestionsView: React.FC = () => {
  const { l } = useLocalization();
  const { ingredients, ingredientsLoading, fetchIngredients } = useRestaurant();
  const [suggestions, setSuggestions] = useState<OrderSuggestionItemDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [selectedSuppliers, setSelectedSuppliers] = useState<{ [ingredientId: string]: string }>({});
  const [orderQuantities, setOrderQuantities] = useState<{ [ingredientId: string]: number }>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sugRes, supRes] = await Promise.all([
        orderSuggestionService.getList().catch(() => []),
        supplierService.getList().catch(() => ({ items: [] })),
      ]);

      setSuppliers(supRes.items || []);

      if (sugRes && sugRes.length > 0) {
        setSuggestions(sugRes);
      } else {
        // Context low-stock hammaddelerinden dinamik öneri oluştur (fallback)
        const lowStock = ingredients.filter(i => i.isBelowReorderPoint || i.currentStock <= i.reorderPoint);
        const fallbackSug: OrderSuggestionItemDto[] = lowStock.map(i => ({
          ingredientId: i.id,
          ingredientName: i.name,
          unitCode: i.baseUnitCode || 'kg',
          currentStock: i.currentStock,
          reorderPoint: i.reorderPoint,
          targetStockLevel: i.targetStockLevel || (i.reorderPoint * 2),
          suggestedQuantity: Math.max(0, (i.targetStockLevel || (i.reorderPoint * 2)) - i.currentStock),
          unitCost: i.unitCost,
        }));
        setSuggestions(fallbackSug);
      }
    } catch (err) {
      console.warn('Sipariş önerileri yüklenirken hata:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [ingredients]);

  const handleSupplierChange = (ingredientId: string, supplierId: string) => {
    setSelectedSuppliers(prev => ({ ...prev, [ingredientId]: supplierId }));
  };

  const handleQuantityChange = (ingredientId: string, qty: number) => {
    setOrderQuantities(prev => ({ ...prev, [ingredientId]: qty }));
  };

  const handleCreatePurchaseOrders = async () => {
    const validSuggestions = suggestions.filter(s => {
      const supId = selectedSuppliers[s.ingredientId];
      const qty = orderQuantities[s.ingredientId] ?? s.suggestedQuantity;
      return supId && qty > 0;
    });

    if (validSuggestions.length === 0) {
      alert(l('SelectSupplierAndQuantity', 'Lütfen en az bir malzeme için tedarikçi seçin ve miktar belirleyin.', 'Inventory'));
      return;
    }

    setConverting(true);
    setSuccessMessage(null);

    try {
      // Group items by supplierId
      const grouped: { [supId: string]: Array<{ ingredientId: string; quantity: number; unitCode: string; unitPrice: number }> } = {};

      for (const item of validSuggestions) {
        const supId = selectedSuppliers[item.ingredientId];
        const qty = orderQuantities[item.ingredientId] ?? item.suggestedQuantity;
        if (!grouped[supId]) grouped[supId] = [];
        grouped[supId].push({
          ingredientId: item.ingredientId,
          quantity: qty,
          unitCode: item.unitCode,
          unitPrice: item.unitCost,
        });
      }

      // Her tedarikçi için yeni Satın Alma Siparişi (Purchase Order) oluştur
      for (const [supId, lines] of Object.entries(grouped)) {
        await purchaseOrderService.create({
          supplierId: supId,
          notes: 'Otomatik Kritik Stok Öneri Sistemi ile oluşturuldu.',
          lines,
        });
      }

      setSuccessMessage(`${Object.keys(grouped).length} adet Satın Alma Siparişi başarıyla oluşturuldu!`);
      await fetchIngredients();
      await loadData();
    } catch (err: any) {
      alert(err?.message ?? 'Satın alma siparişi oluşturulurken hata oluştu.');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShoppingCart color="#10b981" size={28} />
            <span>{l('OrderSuggestions', 'Otomatik Satın Alma Önerileri', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('OrderSuggestionsDescription', 'Kritik stok seviyesinin altına düşen malzemeleri sistem otomatik tespit eder ve tedarikçi alım emrine dönüştürür.', 'Inventory')}
          </p>
        </div>

        <button className="btn btn-secondary" onClick={loadData} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
          <span>{l('Refresh', 'Yenile', 'Shared')}</span>
        </button>
      </header>

      {successMessage && (
        <div
          className="glass-card"
          style={{
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#10b981',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            borderRadius: '12px',
          }}
        >
          <CheckCircle2 size={24} />
          <span style={{ fontWeight: 700 }}>{successMessage}</span>
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>Kritik stok önerileri hesaplanıyor...</p>
        </div>
      ) : suggestions.length === 0 ? (
        <div className="card empty-state" style={{ padding: '3rem 1.5rem' }}>
          <CheckCircle2 size={48} color="#10b981" style={{ marginBottom: '1rem', opacity: 0.8 }} />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Tüm Stok Seviyeleri Yeterli!</h3>
          <p style={{ color: '#a1a1aa' }}>Kritik stok limitinin altına düşmüş herhangi bir malzeme bulunmuyor.</p>
        </div>
      ) : (
        <div>
          <div className="table-container" style={{ marginBottom: '1.5rem' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Malzeme Adı</th>
                  <th>Mevcut Stok</th>
                  <th>Kritik Limit</th>
                  <th>Hedef Stok</th>
                  <th>Önerilen Sipariş Miktarı</th>
                  <th>Tedarikçi Firma Seçimi</th>
                  <th style={{ textAlign: 'right' }}>Tahmini Tutar</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map((item) => {
                  const qty = orderQuantities[item.ingredientId] ?? item.suggestedQuantity;
                  const estimatedCost = qty * item.unitCost;
                  const selectedSup = selectedSuppliers[item.ingredientId];

                  return (
                    <tr key={item.ingredientId}>
                      <td style={{ fontWeight: 700 }}>{item.ingredientName}</td>
                      <td style={{ color: '#ef4444', fontWeight: 700 }}>
                        {item.currentStock} {item.unitCode}
                      </td>
                      <td style={{ color: '#a1a1aa' }}>
                        {item.reorderPoint} {item.unitCode}
                      </td>
                      <td style={{ color: '#a1a1aa' }}>
                        {item.targetStockLevel} {item.unitCode}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0.1"
                            className="form-input"
                            style={{ width: '90px', padding: '0.35rem 0.5rem', fontWeight: 700 }}
                            value={qty}
                            onChange={(e) => handleQuantityChange(item.ingredientId, Number(e.target.value))}
                          />
                          <span style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>{item.unitCode}</span>
                        </div>
                      </td>
                      <td>
                        <select
                          className="form-select"
                          style={{ padding: '0.4rem', fontSize: '0.85rem', minWidth: '180px' }}
                          value={selectedSup || ''}
                          onChange={(e) => handleSupplierChange(item.ingredientId, e.target.value)}
                        >
                          <option value="">-- Tedarikçi Seçin --</option>
                          {suppliers.map(s => (
                            <option key={s.id} value={s.id}>{s.title}</option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#10b981' }}>
                        {estimatedCost.toFixed(2)} TL
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action Bar */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem', background: '#18181b', padding: '1.25rem', borderRadius: '12px', border: '1px solid #27272a' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>Seçili Siparişlerin Tahmini Toplamı</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#10b981' }}>
                {suggestions
                  .reduce((sum, item) => {
                    if (!selectedSuppliers[item.ingredientId]) return sum;
                    const qty = orderQuantities[item.ingredientId] ?? item.suggestedQuantity;
                    return sum + qty * item.unitCost;
                  }, 0)
                  .toFixed(2)}{' '}
                TL
              </div>
            </div>

            <button
              className="btn btn-primary"
              onClick={handleCreatePurchaseOrders}
              disabled={converting}
              style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem' }}
            >
              {converting ? (
                <><Loader2 size={18} className="spin" /> Sipariş Oluşturuluyor...</>
              ) : (
                <><Truck size={18} /> <span>Satın Alma Siparişlerine Dönüştür</span> <ArrowRight size={18} /></>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderSuggestionsView;
