import React, { useState, useEffect } from 'react';
import { ArrowLeftRight, Plus, Truck, PackageCheck } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { ingredientService, stockTransferService, organizationUnitService, StockTransferStatus, type StockTransferDto, type OrganizationUnitLookupDto, type IngredientDto } from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';

export const StockTransferView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected } = useRestaurant();
  const [ingredients, setIngredients] = useState<IngredientDto[]>([]);

  const [transfers, setTransfers] = useState<StockTransferDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [orgUnits, setOrgUnits] = useState<OrganizationUnitLookupDto[]>([]);

  // Create Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sourceOuId, setSourceOuId] = useState('');
  const [targetOuId, setTargetOuId] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedIngredientId, setSelectedIngredientId] = useState('');
  const [requestedQty, setRequestedQty] = useState(1);
  const [items, setItems] = useState<{ ingredientId: string; ingredientName: string; requestedQuantity: number; unitCode: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchTransfers = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const [res, ingRes] = await Promise.all([
        stockTransferService.getList({}),
        ingredientService.getList({ maxResultCount: 500 }),
      ]);
      setTransfers(res.items || []);
      setIngredients(ingRes.items || []);
    } catch (err: any) {
      console.warn('Stok transferleri yüklenirken hata oluştu.', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchTransfers();
      organizationUnitService.getAll().then((data) => setOrgUnits(data || [])).catch(() => {});
    }
  }, [isBranchSelected]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Stok Transferleri" />;
  }

  const handleAddItem = () => {
    if (!selectedIngredientId || requestedQty <= 0) return;
    const ing = ingredients.find((i) => i.id === selectedIngredientId);
    if (!ing || items.some((it) => it.ingredientId === ing.id)) return;

    setItems((prev) => [
      ...prev,
      {
        ingredientId: ing.id,
        ingredientName: ing.name,
        requestedQuantity: Number(requestedQty),
        unitCode: ing.baseUnitCode || 'kg',
      },
    ]);
    setSelectedIngredientId('');
    setRequestedQty(1);
  };

  const handleRemoveItem = (ingId: string) => {
    setItems((prev) => prev.filter((i) => i.ingredientId !== ingId));
  };

  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceOuId || !targetOuId || sourceOuId === targetOuId || items.length === 0) {
      alert('Lütfen farklı kaynak/hedef şube seçin ve en az 1 hammadde ekleyin.');
      return;
    }

    setSubmitting(true);
    try {
      await stockTransferService.create({
        sourceOrganizationUnitId: sourceOuId,
        targetOrganizationUnitId: targetOuId,
        notes,
        items: items.map((it) => ({
          ingredientId: it.ingredientId,
          requestedQuantity: it.requestedQuantity,
          unitCode: it.unitCode,
        })),
      });
      setIsModalOpen(false);
      setItems([]);
      setNotes('');
      await fetchTransfers();
    } catch (err: any) {
      alert(err?.message || 'Stok transfer talebi oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'ship' | 'receive' | 'cancel') => {
    try {
      if (action === 'approve') await stockTransferService.approve(id);
      if (action === 'ship') await stockTransferService.ship(id);
      if (action === 'receive') await stockTransferService.receive(id);
      if (action === 'cancel') await stockTransferService.cancel(id);
      await fetchTransfers();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    }
  };

  const columns: Column<StockTransferDto>[] = [
    { key: 'transferNumber', title: 'Transfer No', sortable: true, render: (tr) => <strong>{tr.transferNumber || tr.id.substring(0, 8)}</strong> },
    { key: 'sourceOrganizationUnitName', title: 'Çıkış Şubesi (Kaynak)', sortable: true, render: (tr) => tr.sourceOrganizationUnitName || tr.sourceOrganizationUnitId },
    { key: 'targetOrganizationUnitName', title: 'Varış Şubesi (Hedef)', sortable: true, render: (tr) => tr.targetOrganizationUnitName || tr.targetOrganizationUnitId },
    { key: 'items', title: 'Kalem Sayısı', render: (tr) => `${tr.items?.length || 0} Malzeme` },
    { key: 'creationTime', title: 'Tarih', sortable: true, render: (tr) => new Date(tr.creationTime).toLocaleDateString('tr-TR') },
    {
      key: 'status',
      title: 'Durum',
      render: (tr) => {
        if (tr.status === StockTransferStatus.Draft) return <span className="badge badge-secondary">Bekliyor</span>;
        if (tr.status === StockTransferStatus.Approved) return <span className="badge badge-info">Onaylandı</span>;
        if (tr.status === StockTransferStatus.Shipped) return <span className="badge badge-warning">Yolda</span>;
        if (tr.status === StockTransferStatus.Received) return <span className="badge badge-success">Teslim Alındı</span>;
        return <span className="badge badge-danger">İptal</span>;
      },
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ArrowLeftRight color="#10b981" size={28} />
            <span>Şubeler Arası Stok Transferi</span>
          </h1>
          <p className="page-description">Şubeler ve depo arasında hammadde sevk süreçleri.</p>
        </div>

        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={18} />
          <span>Yeni Transfer Talebi</span>
        </button>
      </div>

      <DataTable
        data={transfers}
        columns={columns}
        keyExtractor={(tr) => tr.id}
        loading={loading}
        searchPlaceholder="Transfer no veya şube ara..."
        actions={(tr) => (
          <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
            {tr.status === StockTransferStatus.Draft && (
              <>
                <button className="btn btn-secondary" onClick={() => handleAction(tr.id, 'approve')}>Onayla</button>
                <button className="btn btn-danger btn-icon" onClick={() => handleAction(tr.id, 'cancel')}>×</button>
              </>
            )}
            {tr.status === StockTransferStatus.Approved && (
              <button className="btn btn-primary" onClick={() => handleAction(tr.id, 'ship')}><Truck size={14} /> Sevk Et</button>
            )}
            {tr.status === StockTransferStatus.Shipped && (
              <button className="btn btn-primary" onClick={() => handleAction(tr.id, 'receive')}><PackageCheck size={14} /> Teslim Al</button>
            )}
          </div>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Yeni Stok Transfer Talebi</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleCreateTransfer}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Çıkış Şubesi *</label>
                  <select className="form-select" value={sourceOuId} onChange={(e) => setSourceOuId(e.target.value)} required>
                    <option value="">Seçiniz...</option>
                    {orgUnits.map((ou) => (
                      <option key={ou.id} value={ou.id}>{ou.displayName}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Varış Şubesi *</label>
                  <select className="form-select" value={targetOuId} onChange={(e) => setTargetOuId(e.target.value)} required>
                    <option value="">Seçiniz...</option>
                    {orgUnits.map((ou) => (
                      <option key={ou.id} value={ou.id}>{ou.displayName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Açıklama / Not</label>
                <input type="text" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1rem', marginTop: '1rem' }}>
                <h4 style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>Transfer Edilecek Malzemeler</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.5rem', marginBottom: '1rem' }}>
                  <select className="form-select" value={selectedIngredientId} onChange={(e) => setSelectedIngredientId(e.target.value)}>
                    <option value="">Hammadde seçin...</option>
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>{ing.name} ({ing.baseUnitCode})</option>
                    ))}
                  </select>
                  <input type="number" min="0.01" step="0.01" className="form-input" value={requestedQty} onChange={(e) => setRequestedQty(Number(e.target.value))} />
                  <button type="button" className="btn btn-secondary" onClick={handleAddItem}>Ekle</button>
                </div>

                {items.length > 0 && (
                  <div className="table-container" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Malzeme</th>
                          <th>Miktar</th>
                          <th style={{ textAlign: 'right' }}>Sil</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it) => (
                          <tr key={it.ingredientId}>
                            <td>{it.ingredientName}</td>
                            <td>{it.requestedQuantity} {it.unitCode}</td>
                            <td style={{ textAlign: 'right' }}>
                              <button type="button" className="btn btn-danger btn-icon" onClick={() => handleRemoveItem(it.ingredientId)}>×</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Vazgeç</button>
                <button type="submit" className="btn btn-primary" disabled={submitting || items.length === 0}>
                  {submitting ? 'Oluşturuluyor...' : 'Transfer Talebi Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockTransferView;
