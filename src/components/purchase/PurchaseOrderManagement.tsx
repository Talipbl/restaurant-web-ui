import React, { useState, useEffect } from 'react';
import { ShoppingBag, Plus, CheckCircle2, Clock, Send, XCircle, Trash2, Eye, X, Loader2, AlertCircle, PackageCheck } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import PermissionGuard from '../common/PermissionGuard';
import purchaseOrderService, { PurchaseOrderStatus, type PurchaseOrderDto, type PurchaseOrderLineDto } from '../../api/services/purchaseOrderService';
import supplierService, { type SupplierDto } from '../../api/services/supplierService';
import goodsReceiptService from '../../api/services/goodsReceiptService';
import { useRestaurant } from '../../context/RestaurantContext';

export const PurchaseOrderManagement: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { ingredients, fetchIngredients } = useRestaurant();

  const [orders, setOrders] = useState<PurchaseOrderDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrderDto | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // New Purchase Order Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Array<{ ingredientId: string; quantity: number; unitCode: string; unitPrice: number }>>([
    { ingredientId: '', quantity: 1, unitCode: 'kg', unitPrice: 0 }
  ]);
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordRes, supRes] = await Promise.all([
        purchaseOrderService.getList({ maxResultCount: 200 }),
        supplierService.getList({ maxResultCount: 100 }),
      ]);
      setOrders(ordRes.items || []);
      setSuppliers(supRes.items || []);
    } catch (err: any) {
      console.warn('Satın alma siparişleri yüklenemedi (Demo mod):', err);
      setError(err?.message ?? 'Satın alma siparişleri yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleOpenCreateModal = () => {
    setSupplierId(suppliers.length > 0 ? suppliers[0].id : '');
    setNotes('');
    setLines([{ ingredientId: ingredients.length > 0 ? ingredients[0].id : '', quantity: 1, unitCode: ingredients.length > 0 ? ingredients[0].baseUnitCode || 'kg' : 'kg', unitPrice: ingredients.length > 0 ? ingredients[0].unitCost : 0 }]);
    setIsCreateModalOpen(true);
  };

  const handleAddLine = () => {
    const firstIng = ingredients.length > 0 ? ingredients[0] : null;
    setLines([...lines, { ingredientId: firstIng ? firstIng.id : '', quantity: 1, unitCode: firstIng ? firstIng.baseUnitCode || 'kg' : 'kg', unitPrice: firstIng ? firstIng.unitCost : 0 }]);
  };

  const handleRemoveLine = (idx: number) => {
    const updated = [...lines];
    updated.splice(idx, 1);
    setLines(updated);
  };

  const handleLineChange = (idx: number, field: string, val: any) => {
    const updated = [...lines];
    if (field === 'ingredientId') {
      const ing = ingredients.find(i => i.id === val);
      updated[idx].ingredientId = val;
      if (ing) {
        updated[idx].unitCode = ing.baseUnitCode || 'kg';
        updated[idx].unitPrice = ing.unitCost;
      }
    } else if (field === 'quantity') {
      updated[idx].quantity = Number(val);
    } else if (field === 'unitPrice') {
      updated[idx].unitPrice = Number(val);
    }
    setLines(updated);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || lines.length === 0) return;

    setSubmitting(true);
    try {
      await purchaseOrderService.create({
        supplierId,
        notes,
        lines: lines.filter(l => l.ingredientId && l.quantity > 0),
      });
      setIsCreateModalOpen(false);
      await loadOrders();
    } catch (err: any) {
      alert(err?.message ?? 'Satın alma siparişi oluşturulurken hata oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id: string) => {
    setActionLoading(true);
    try {
      await purchaseOrderService.approve(id);
      await loadOrders();
      setIsDetailModalOpen(false);
    } catch (err: any) {
      alert(err?.message ?? 'Onaylanırken hata oluştu.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkAsSent = async (id: string) => {
    setActionLoading(true);
    try {
      await purchaseOrderService.markAsSent(id);
      await loadOrders();
      setIsDetailModalOpen(false);
    } catch (err: any) {
      alert(err?.message ?? 'Gönderildi işareti konulurken hata oluştu.');
    } finally {
      setActionLoading(false);
    }
  };

  // Mal Kabul / İrsaliye Girişi İşlemi (Otomatik Stok Artırımı)
  const handleGoodsReceipt = async (order: PurchaseOrderDto) => {
    if (!window.confirm(`"${order.orderNumber}" numaralı satın alma siparişinin mal kabulü onaylansın mı? Malzemeler envanter stoğuna eklenecektir.`)) return;

    setActionLoading(true);
    try {
      await goodsReceiptService.create({
        purchaseOrderId: order.id,
        supplierId: order.supplierId,
        invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
        notes: `PO ${order.orderNumber} irsaliyeli mal kabul kaydı.`,
        lines: order.lines.map(l => ({
          ingredientId: l.ingredientId,
          acceptedQuantity: l.quantity,
          unitCode: l.unitCode,
          unitPrice: l.unitPrice,
        })),
      });

      await purchaseOrderService.close(order.id);
      await fetchIngredients(); // Envanter stoklarını güncelle
      await loadOrders();
      setIsDetailModalOpen(false);
      alert('Mal kabul işlemi tamamlandı. Hammadde stokları otomatik artırıldı!');
    } catch (err: any) {
      alert(err?.message ?? 'Mal kabul işlemi sırasında hata oluştu.');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case PurchaseOrderStatus.Draft:
        return <span className="badge badge-info">Taslak</span>;
      case PurchaseOrderStatus.PendingApproval:
        return <span className="badge badge-warning">Onay Bekliyor</span>;
      case PurchaseOrderStatus.Approved:
        return <span className="badge badge-success">Onaylandı</span>;
      case PurchaseOrderStatus.Sent:
        return <span className="badge badge-primary" style={{ background: '#3b82f6', color: '#fff' }}>Tedarikçiye Gönderildi</span>;
      case PurchaseOrderStatus.Completed:
        return <span className="badge badge-success" style={{ background: '#059669', color: '#fff' }}>Teslim Alındı (Tamamlandı)</span>;
      case PurchaseOrderStatus.Cancelled:
        return <span className="badge badge-danger">İptal Edildi</span>;
      default:
        return <span className="badge badge-secondary">-</span>;
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShoppingBag color="#10b981" size={28} />
            <span>{l('PurchaseOrders', 'Satın Alma Siparişleri', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('PurchaseOrdersDescription', 'Tedarikçi firmalara verilen malzeme satın alma taleplerini ve irsaliyeli mal kabul akışını izleyin.', 'Inventory')}
          </p>
        </div>
        <PermissionGuard permission="Inventory.PurchaseOrders.Create">
          <button className="btn btn-primary" onClick={handleOpenCreateModal} disabled={suppliers.length === 0}>
            <Plus size={18} />
            <span>{l('NewPurchaseOrder', 'Yeni Satın Alma Siparişi', 'Inventory')}</span>
          </button>
        </PermissionGuard>
      </header>

      {error && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>{l('Loading', 'Satın Alma Siparişleri Yükleniyor...', 'Shared')}</p>
        </div>
      ) : orders.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Sipariş No</th>
                <th>Tedarikçi Firma</th>
                <th>Sipariş Tarihi</th>
                <th>Toplam Tutar</th>
                <th>Durum</th>
                <th style={{ textAlign: 'right' }}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((ord) => {
                const sup = suppliers.find(s => s.id === ord.supplierId);
                return (
                  <tr key={ord.id}>
                    <td style={{ fontWeight: 700 }}>#{ord.orderNumber}</td>
                    <td>{ord.supplierName || sup?.title || 'Tedarikçi'}</td>
                    <td style={{ color: '#a1a1aa', fontSize: '0.85rem' }}>
                      {new Date(ord.creationTime).toLocaleDateString('tr-TR')}
                    </td>
                    <td style={{ fontWeight: 700, color: '#10b981' }}>
                      {ord.totalAmount.toFixed(2)} TL
                    </td>
                    <td>{getStatusBadge(ord.status)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-secondary btn-icon"
                        onClick={() => {
                          setSelectedOrder(ord);
                          setIsDetailModalOpen(true);
                        }}
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <ShoppingBag size={48} className="empty-state-icon" />
          <h3>Satın Alma Siparişi Bulunamadı</h3>
          <p>Henüz açılmış bir satın alma siparişi bulunmamaktadır.</p>
        </div>
      )}

      {/* Detail Modal */}
      {isDetailModalOpen && selectedOrder && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Satın Alma Siparişi Detayı (#{selectedOrder.orderNumber})</h3>
              <button className="modal-close" onClick={() => setIsDetailModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid #27272a' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: '#a1a1aa' }}>Tedarikçi Firma</div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>{selectedOrder.supplierName || 'Tedarikçi'}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.8rem', color: '#a1a1aa' }}>Durum</div>
                <div>{getStatusBadge(selectedOrder.status)}</div>
              </div>
            </div>

            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.75rem' }}>Sipariş Edilen Malzemeler</h4>
            <div className="table-container" style={{ marginBottom: '1.25rem' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Malzeme</th>
                    <th>Miktar</th>
                    <th>Birim Fiyat</th>
                    <th style={{ textAlign: 'right' }}>Toplam</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.lines || []).map(line => (
                    <tr key={line.id}>
                      <td style={{ fontWeight: 600 }}>{line.ingredientName || `Hammadde #${line.ingredientId}`}</td>
                      <td>{line.quantity} {line.unitCode}</td>
                      <td>{line.unitPrice.toFixed(2)} TL</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{line.totalPrice.toFixed(2)} TL</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', background: '#18181b', padding: '0.75rem 1rem', borderRadius: '8px' }}>
              <span style={{ fontWeight: 600 }}>Genel Toplam:</span>
              <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981' }}>{selectedOrder.totalAmount.toFixed(2)} TL</span>
            </div>

            {/* Workflow Action Buttons */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              {selectedOrder.status === PurchaseOrderStatus.Draft && (
                <button className="btn btn-primary" onClick={() => handleApprove(selectedOrder.id)} disabled={actionLoading}>
                  <CheckCircle2 size={16} /> <span>Siparişi Onayla</span>
                </button>
              )}

              {(selectedOrder.status === PurchaseOrderStatus.Draft || selectedOrder.status === PurchaseOrderStatus.Approved) && (
                <button className="btn btn-secondary" onClick={() => handleMarkAsSent(selectedOrder.id)} disabled={actionLoading}>
                  <Send size={16} /> <span>Tedarikçiye Gönderildi İşaretle</span>
                </button>
              )}

              {(selectedOrder.status === PurchaseOrderStatus.Approved || selectedOrder.status === PurchaseOrderStatus.Sent) && (
                <button className="btn btn-primary" style={{ background: '#059669' }} onClick={() => handleGoodsReceipt(selectedOrder)} disabled={actionLoading}>
                  <PackageCheck size={16} /> <span>Mal Kabul Yap (Stokları Artır)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {isCreateModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Yeni Satın Alma Siparişi Aç</h3>
              <button className="modal-close" onClick={() => setIsCreateModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit}>
              <div className="form-group">
                <label className="form-label">Tedarikçi Firma *</label>
                <select className="form-select" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </select>
              </div>

              <h4 style={{ fontSize: '0.85rem', fontWeight: 700, margin: '1rem 0 0.5rem' }}>Sipariş Malzemeleri</h4>
              {lines.map((line, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                  <select className="form-select" style={{ flex: 2 }} value={line.ingredientId} onChange={(e) => handleLineChange(idx, 'ingredientId', e.target.value)} required>
                    {ingredients.map(ing => (
                      <option key={ing.id} value={ing.id}>{ing.name} ({ing.baseUnitCode})</option>
                    ))}
                  </select>
                  <input type="number" step="0.01" min="0.1" className="form-input" style={{ flex: 1 }} placeholder="Miktar" value={line.quantity} onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)} required />
                  <input type="number" step="0.01" min="0" className="form-input" style={{ flex: 1 }} placeholder="Birim Fiyat" value={line.unitPrice} onChange={(e) => handleLineChange(idx, 'unitPrice', e.target.value)} required />
                  <button type="button" className="btn btn-danger btn-icon" onClick={() => handleRemoveLine(idx)}><Trash2 size={14} /></button>
                </div>
              ))}

              <button type="button" className="btn btn-secondary" onClick={handleAddLine} style={{ marginTop: '0.5rem', width: '100%' }}>
                <Plus size={16} /> <span>Satır Ekle</span>
              </button>

              <div className="form-group" style={{ marginTop: '1rem' }}>
                <label className="form-label">Notlar</label>
                <textarea className="form-textarea" placeholder="Tedarikçi teslimat notu..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsCreateModalOpen(false)}>{l('Cancel', 'Vazgeç', 'Shared')}</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} className="spin" /> {l('Saving', 'Kaydediliyor...', 'Shared')}</> : 'Siparişi Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PurchaseOrderManagement;
