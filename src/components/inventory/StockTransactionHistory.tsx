import React, { useState, useEffect } from 'react';
import { History, Search, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import stockTransactionService, { StockTransactionType, type StockTransactionDto } from '../../api/services/stockTransactionService';

export const StockTransactionHistory: React.FC = () => {
  const { l } = useLocalization();
  const [transactions, setTransactions] = useState<StockTransactionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');

  const loadTransactions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await stockTransactionService.getList({ maxResultCount: 200 });
      setTransactions(res.items || []);
    } catch (err: any) {
      console.warn('Stok hareket günlüğü yüklenemedi (Demo mod):', err);
      setError(err?.message ?? 'Stok hareket günlüğü yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  const getTypeLabel = (type: StockTransactionType) => {
    switch (type) {
      case StockTransactionType.GoodsReceipt:
        return <span className="badge badge-success">İrsaliye / Mal Kabul (+)</span>;
      case StockTransactionType.OrderDeduction:
        return <span className="badge badge-info">Satış / Sipariş Düşümü (-)</span>;
      case StockTransactionType.Waste:
        return <span className="badge badge-danger">Zayi / İptal (-)</span>;
      case StockTransactionType.StockCountAdjustment:
        return <span className="badge badge-warning">Stok Sayım Düzeltmesi</span>;
      case StockTransactionType.ProductionConsume:
        return <span className="badge badge-danger">Mutfak Üretim Tüketimi (-)</span>;
      case StockTransactionType.ProductionYield:
        return <span className="badge badge-success">Mutfak Üretim Çıktısı (+)</span>;
      default:
        return <span className="badge badge-secondary">Stok Hareketi</span>;
    }
  };

  const filtered = transactions.filter(t => {
    const matchesSearch = (t.ingredientName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.referenceNumber || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === 'all' || t.type.toString() === selectedType;
    return matchesSearch && matchesType;
  });

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <History color="#10b981" size={28} />
            <span>{l('StockTransactions', 'Stok Hareket Günlüğü (Audit Log)', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('StockTransactionsDescription', 'Satış, mal kabul, zayi, üretim ve sayım düzeltme kaynaklı tüm stok hareketlerini tarih ve referans bazlı izleyin.', 'Inventory')}
          </p>
        </div>

        <button className="btn btn-secondary" onClick={loadTransactions} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
          <span>{l('Refresh', 'Yenile', 'Shared')}</span>
        </button>
      </header>

      {error && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {/* Action Bar */}
      <div className="action-bar">
        <div className="form-group search-input" style={{ marginBottom: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Hammadde adı veya referans numarası ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.5rem' }}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0, minWidth: '180px' }}>
          <select className="form-select" value={selectedType} onChange={(e) => setSelectedType(e.target.value)} style={{ height: '100%' }}>
            <option value="all">Tüm Hareket Tipleri</option>
            <option value="1">Mal Kabul (+)</option>
            <option value="2">Satış Düşümü (-)</option>
            <option value="3">Zayi (-)</option>
            <option value="4">Sayım Düzeltmesi</option>
            <option value="7">Üretim Tüketimi (-)</option>
            <option value="8">Üretim Çıktısı (+)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>Stok Hareketleri Yükleniyor...</p>
        </div>
      ) : filtered.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Tarih & Saat</th>
                <th>Hammadde</th>
                <th>Hareket Tipi</th>
                <th>Miktar</th>
                <th>Birim Fiyat</th>
                <th>Toplam Maliyet Etkisi</th>
                <th>Referans No</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(t => {
                const qty = t.quantity ?? 0;
                const unitCost = t.unitCost ?? 0;
                const totalCost = t.totalCost ?? 0;
                return (
                  <tr key={t.id}>
                    <td style={{ color: '#a1a1aa', fontSize: '0.85rem' }}>
                      {t.transactionTime ? new Date(t.transactionTime).toLocaleString('tr-TR') : '-'}
                    </td>
                    <td style={{ fontWeight: 700 }}>{t.ingredientName || `Hammadde #${t.ingredientId}`}</td>
                    <td>{getTypeLabel(t.type)}</td>
                    <td style={{ fontWeight: 700, color: qty > 0 ? '#10b981' : '#ef4444' }}>
                      {qty > 0 ? `+${qty}` : qty} {t.unitCode || ''}
                    </td>
                    <td>{unitCost.toFixed(2)} TL</td>
                    <td style={{ fontWeight: 700, color: totalCost > 0 ? '#10b981' : '#ef4444' }}>
                      {totalCost > 0 ? `+${totalCost.toFixed(2)}` : totalCost.toFixed(2)} TL
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>{t.referenceNumber || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <History size={48} className="empty-state-icon" />
          <h3>Stok Hareketi Bulunamadı</h3>
          <p>Seçilen filtre kriterlerine uygun stok hareketi bulunamadı.</p>
        </div>
      )}
    </div>
  );
};

export default StockTransactionHistory;
