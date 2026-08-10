import React, { useState, useEffect } from 'react';
import { ShoppingCart, CheckCircle2, Loader2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { orderSuggestionService, type OrderSuggestionDto } from '../../api/services';

export const OrderSuggestionsView: React.FC = () => {
  const { l } = useLocalization();

  const [suggestions, setSuggestions] = useState<OrderSuggestionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchSuggestions = async () => {
    setLoading(true);
    try {
      const data = await orderSuggestionService.getSuggestions();
      setSuggestions(data || []);
      setSelectedIds((data || []).map((s) => s.ingredientId));
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
  }, []);

  const handleToggleSelect = (ingId: string) => {
    setSelectedIds((prev) =>
      prev.includes(ingId) ? prev.filter((id) => id !== ingId) : [...prev, ingId]
    );
  };

  const handleCreateOrders = async () => {
    if (selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      await orderSuggestionService.createPurchaseOrdersFromSuggestions(selectedIds);
      alert('Seçilen önerilerden satın alma sipariş taslakları oluşturuldu!');
      await fetchSuggestions();
    } catch (err: any) {
      alert(err?.message || 'Siparişler oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<OrderSuggestionDto>[] = [
    {
      key: 'select',
      title: '',
      render: (s) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(s.ingredientId)}
          onChange={() => handleToggleSelect(s.ingredientId)}
        />
      ),
    },
    { key: 'ingredientName', title: 'Hammadde', sortable: true, render: (s) => <strong>{s.ingredientName}</strong> },
    { key: 'currentStock', title: 'Mevcut Stok', render: (s) => `${s.currentStock} ${s.unitCode}` },
    { key: 'reorderPoint', title: 'Kritik Limit', render: (s) => `${s.reorderPoint} ${s.unitCode}` },
    { key: 'suggestedQuantity', title: 'Önerilen Miktar', sortable: true, render: (s) => <strong style={{ color: '#10b981' }}>{s.suggestedQuantity} {s.unitCode}</strong> },
    { key: 'preferredSupplierName', title: 'Tercih Edilen Tedarikçi', render: (s) => s.preferredSupplierName || '-' },
    { key: 'estimatedTotalCost', title: 'Tahmini Tutar', sortable: true, render: (s) => `${(s.estimatedTotalCost ?? 0).toFixed(2)} TL` },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShoppingCart color="#10b981" size={28} />
            <span>Akıllı Satın Alma Önerileri</span>
          </h1>
          <p className="page-description">Kritik stok limitlerine göre otomatik hesaplanan hammadde sipariş önerileri.</p>
        </div>

        {suggestions.length > 0 && (
          <button className="btn btn-primary" onClick={handleCreateOrders} disabled={submitting || selectedIds.length === 0}>
            <CheckCircle2 size={18} />
            <span>Seçilenlerden Satın Alma Siparişi Aç ({selectedIds.length})</span>
          </button>
        )}
      </div>

      <DataTable
        data={suggestions}
        columns={columns}
        keyExtractor={(s) => s.ingredientId}
        loading={loading}
        searchPlaceholder="Hammadde veya tedarikçi ara..."
      />
    </div>
  );
};

export default OrderSuggestionsView;
