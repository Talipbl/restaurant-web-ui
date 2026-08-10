import React, { useState, useEffect } from 'react';
import { ShoppingBag, Plus, CheckCircle2, XCircle } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { purchaseOrderService, type PurchaseOrderDto } from '../../api/services';

export const PurchaseOrderView: React.FC = () => {
  const { l } = useLocalization();

  const [orders, setOrders] = useState<PurchaseOrderDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await purchaseOrderService.getList();
      setOrders(res.items || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleApprove = async (id: string) => {
    try {
      await purchaseOrderService.approve(id);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.message || 'Onaylanamadı.');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await purchaseOrderService.cancel(id);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.message || 'İptal edilemedi.');
    }
  };

  const columns: Column<PurchaseOrderDto>[] = [
    { key: 'orderNumber', title: 'Sipariş No', sortable: true, render: (po) => <strong>{po.orderNumber}</strong> },
    { key: 'supplierName', title: 'Tedarikçi', sortable: true, render: (po) => po.supplierName || po.supplierId },
    { key: 'items', title: 'Kalem Sayısı', render: (po) => `${po.items?.length || 0} Malzeme` },
    { key: 'totalAmount', title: 'Toplam Tutar', sortable: true, render: (po) => <strong style={{ color: '#059669' }}>{(po.totalAmount ?? 0).toFixed(2)} TL</strong> },
    { key: 'orderDate', title: 'Tarih', sortable: true, render: (po) => new Date(po.orderDate).toLocaleDateString('tr-TR') },
    {
      key: 'status',
      title: 'Durum',
      render: (po) => {
        if (po.status === 2) return <span className="badge badge-success">Onaylandı</span>;
        if (po.status === 3) return <span className="badge badge-danger">İptal</span>;
        return <span className="badge badge-warning">Taslak</span>;
      },
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ShoppingBag color="#10b981" size={28} />
            <span>Satın Alma Siparişleri</span>
          </h1>
          <p className="page-description">Tedarikçilere geçilen satın alma sipariş takibi ve irsaliye girişleri.</p>
        </div>
      </div>

      <DataTable
        data={orders}
        columns={columns}
        keyExtractor={(po) => po.id}
        loading={loading}
        searchPlaceholder="Sipariş no veya tedarikçi ara..."
        actions={(po) => (
          po.status === 1 && (
            <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => handleApprove(po.id)}><CheckCircle2 size={14} /> Onayla</button>
              <button className="btn btn-danger btn-icon" onClick={() => handleCancel(po.id)}><XCircle size={14} /></button>
            </div>
          )
        )}
      />
    </div>
  );
};

export default PurchaseOrderView;
