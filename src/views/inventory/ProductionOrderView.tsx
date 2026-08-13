import React, { useState, useEffect } from 'react';
import { Utensils, CheckCircle2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { productionOrderService, type ProductionOrderDto } from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';

export const ProductionOrderView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected } = useRestaurant();
  const [orders, setOrders] = useState<ProductionOrderDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const ordRes = await productionOrderService.getList();
      setOrders(ordRes.items || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchOrders();
    }
  }, [isBranchSelected]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Üretim Emirleri" />;
  }

  const handleComplete = async (id: string) => {
    try {
      await productionOrderService.complete(id);
      await fetchOrders();
    } catch (err: any) {
      alert(err?.message || 'Tamamlanamadı.');
    }
  };

  const columns: Column<ProductionOrderDto>[] = [
    { key: 'orderNumber', title: 'Emir No', sortable: true, render: (p) => <strong>{p.orderNumber}</strong> },
    { key: 'productName', title: 'Üretilen Ürün', sortable: true, render: (p) => p.productName || p.productId },
    { key: 'quantity', title: 'Miktar', sortable: true, render: (p) => `${p.quantity} Adet` },
    { key: 'status', title: 'Durum', render: (p) => (p.status === 2 ? <span className="badge badge-success">Tamamlandı</span> : <span className="badge badge-warning">Üretimde</span>) },
    { key: 'productionDate', title: 'Tarih', sortable: true, render: (p) => new Date(p.productionDate).toLocaleDateString('tr-TR') },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils color="#10b981" size={28} />
            <span>Üretim Emirleri</span>
          </h1>
          <p className="page-description">Merkez mutfak yarı mamul ve toplu üretim emri takibi.</p>
        </div>
      </div>

      <DataTable
        data={orders}
        columns={columns}
        keyExtractor={(p) => p.id}
        loading={loading}
        searchPlaceholder="Emir no veya ürün ara..."
        actions={(p) => (
          p.status !== 2 && (
            <button className="btn btn-primary" onClick={() => handleComplete(p.id)}>
              <CheckCircle2 size={16} /> Tamamla
            </button>
          )
        )}
      />
    </div>
  );
};

export default ProductionOrderView;
