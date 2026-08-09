import React, { useState, useEffect } from 'react';
import { ClipboardList, Plus, CheckCircle2, AlertCircle, Eye, X, Loader2, Save } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import stockCountService, { StockCountStatus, type StockCountDto } from '../../api/services/stockCountService';
import { useRestaurant } from '../../context/RestaurantContext';

export const StockCountManagement: React.FC = () => {
  const { l } = useLocalization();
  const { fetchIngredients } = useRestaurant();

  const [counts, setCounts] = useState<StockCountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCount, setSelectedCount] = useState<StockCountDto | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [editingActuals, setEditingActuals] = useState<{ [lineId: string]: number }>({});
  const [actionLoading, setActionLoading] = useState(false);

  const loadCounts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await stockCountService.getList({ maxResultCount: 100 });
      setCounts(res.items || []);
    } catch (err: any) {
      console.warn('Stok sayımları yüklenemedi (Demo mod):', err);
      setError(err?.message ?? 'Stok sayımları yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCounts();
  }, []);

  const handleStartNewCount = async () => {
    setActionLoading(true);
    try {
      const newCount = await stockCountService.create({
        notes: `Ay İçi Depo Fiili Stok Sayım Fişi (${new Date().toLocaleDateString('tr-TR')})`,
      });
      await loadCounts();
      setSelectedCount(newCount);
      const initialMap: { [lineId: string]: number } = {};
      (newCount.lines || []).forEach(l => {
        initialMap[l.ingredientId] = l.actualQuantity ?? l.systemQuantity;
      });
      setEditingActuals(initialMap);
      setIsDetailModalOpen(true);
    } catch (err: any) {
      alert(err?.message ?? 'Yeni stok sayım fişi açılamadı.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDetail = (count: StockCountDto) => {
    setSelectedCount(count);
    const map: { [lineId: string]: number } = {};
    (count.lines || []).forEach(l => {
      map[l.ingredientId] = l.actualQuantity ?? l.systemQuantity;
    });
    setEditingActuals(map);
    setIsDetailModalOpen(true);
  };

  const handleSaveActualQuantity = async (countId: string, ingredientId: string, qty: number) => {
    try {
      await stockCountService.setLineActualQuantity(countId, ingredientId, { actualQuantity: qty });
    } catch (err) {
      console.warn('Fiili miktar kaydı uyarısı:', err);
    }
  };

  const handleApproveCount = async (countId: string) => {
    if (!window.confirm('Bu stok sayımını onaylamak istediğinize emin misiniz? Sayım farkları envanter stoklarına yansıtılacaktır.')) return;

    setActionLoading(true);
    try {
      // Önce düzenlenmiş tüm fiili miktarları kaydet
      for (const [ingId, qty] of Object.entries(editingActuals)) {
        await stockCountService.setLineActualQuantity(countId, ingId, { actualQuantity: qty });
      }

      await stockCountService.approve(countId);
      await fetchIngredients(); // Envanter stoklarını güncelle
      await loadCounts();
      setIsDetailModalOpen(false);
      alert('Stok sayımı onaylandı. Envanter stokları fiili sayım sonuçları ile eşitlendi!');
    } catch (err: any) {
      alert(err?.message ?? 'Stok sayımı onaylanırken hata oluştu.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ClipboardList color="#10b981" size={28} />
            <span>{l('StockCounts', 'Stok Sayımı & Depo Düzeltme', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('StockCountsDescription', 'Depodaki fiili fiziksel stok sayım sonuçlarını girin, sistem farklarını görün ve stokları güncelleyin.', 'Inventory')}
          </p>
        </div>

        <button className="btn btn-primary" onClick={handleStartNewCount} disabled={actionLoading}>
          <Plus size={18} />
          <span>{l('NewStockCount', 'Yeni Sayım Fişi Aç', 'Inventory')}</span>
        </button>
      </header>

      {error && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>Stok Sayım Fişleri Yükleniyor...</p>
        </div>
      ) : counts.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Sayım No</th>
                <th>Sayım Tarihi</th>
                <th>Açıklama</th>
                <th>Durum</th>
                <th style={{ textAlign: 'right' }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {counts.map(cnt => (
                <tr key={cnt.id}>
                  <td style={{ fontWeight: 700 }}>#{cnt.countNumber}</td>
                  <td style={{ color: '#a1a1aa', fontSize: '0.85rem' }}>
                    {cnt.countDate ? new Date(cnt.countDate).toLocaleDateString('tr-TR') : '-'}
                  </td>
                  <td>{cnt.notes || '-'}</td>
                  <td>
                    {cnt.status === StockCountStatus.Approved ? (
                      <span className="badge badge-success">Onaylandı</span>
                    ) : cnt.status === StockCountStatus.Cancelled ? (
                      <span className="badge badge-danger">İptal</span>
                    ) : (
                      <span className="badge badge-warning">Taslak (Sayım Yapılıyor)</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-secondary btn-icon" onClick={() => handleOpenDetail(cnt)}>
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <ClipboardList size={48} className="empty-state-icon" />
          <h3>Stok Sayım Fişi Bulunamadı</h3>
          <p>Henüz hiç stok sayımı yapılmadı. Yeni bir sayım fişi açarak depodaki fiili stokları girebilirsiniz.</p>
        </div>
      )}

      {/* Detail / Editing Modal */}
      {isDetailModalOpen && selectedCount && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '800px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Fiili Stok Sayım Ekranı (#{selectedCount.countNumber})</h3>
              <button className="modal-close" onClick={() => setIsDetailModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#a1a1aa', marginBottom: '1rem' }}>
              Her bir hammadde için depoda fiilen (sayılan) miktarı girin. Sistem otomatik olarak farkı hesaplayacaktır.
            </p>

            <div className="table-container" style={{ maxHeight: '420px', overflowY: 'auto', marginBottom: '1.25rem' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Hammadde Adı</th>
                    <th>Sistem Stoğu</th>
                    <th>Fiili (Sayım) Miktarı</th>
                    <th>Fark</th>
                    <th>Fark Maliyeti</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedCount.lines || []).map(line => {
                    const actual = editingActuals[line.ingredientId] ?? (line.actualQuantity ?? line.systemQuantity ?? 0);
                    const sysQty = line.systemQuantity ?? 0;
                    const unitCost = line.unitCost ?? 0;
                    const diff = actual - sysQty;
                    const diffCost = diff * unitCost;

                    return (
                      <tr key={line.ingredientId}>
                        <td style={{ fontWeight: 700 }}>{line.ingredientName || `Hammadde #${line.ingredientId}`}</td>
                        <td style={{ color: '#a1a1aa' }}>{line.systemQuantity} {line.unitCode}</td>
                        <td>
                          {selectedCount.status === StockCountStatus.Draft ? (
                            <input
                              type="number"
                              step="0.001"
                              className="form-input"
                              style={{ width: '110px', padding: '0.35rem 0.5rem', fontWeight: 700 }}
                              value={actual}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setEditingActuals(prev => ({ ...prev, [line.ingredientId]: val }));
                                handleSaveActualQuantity(selectedCount.id, line.ingredientId, val);
                              }}
                            />
                          ) : (
                            <strong style={{ color: '#ffffff' }}>{actual} {line.unitCode}</strong>
                          )}
                        </td>
                        <td style={{ fontWeight: 700, color: diff === 0 ? '#a1a1aa' : diff > 0 ? '#10b981' : '#ef4444' }}>
                          {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} {line.unitCode}
                        </td>
                        <td style={{ fontWeight: 700, color: diffCost === 0 ? '#a1a1aa' : diffCost > 0 ? '#10b981' : '#ef4444' }}>
                          {diffCost.toFixed(2)} TL
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedCount.status === StockCountStatus.Draft && (
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setIsDetailModalOpen(false)}>Vazgeç</button>
                <button className="btn btn-primary" onClick={() => handleApproveCount(selectedCount.id)} disabled={actionLoading}>
                  <CheckCircle2 size={18} /> <span>Stok Sayımını Onayla & Stokları Eşitle</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StockCountManagement;
