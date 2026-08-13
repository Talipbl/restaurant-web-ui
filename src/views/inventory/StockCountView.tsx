import React, { useState, useEffect } from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { stockCountService, type StockCountDto } from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';

export const StockCountView: React.FC = () => {
  const { l } = useLocalization();
  const { isBranchSelected } = useRestaurant();
  const [counts, setCounts] = useState<StockCountDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCounts = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const cntRes = await stockCountService.getList();
      setCounts(cntRes.items || []);
    } catch {
      setCounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchCounts();
    }
  }, [isBranchSelected]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Stok Sayımı" />;
  }

  const handleApprove = async (id: string) => {
    try {
      await stockCountService.approve(id);
      await fetchCounts();
    } catch (err: any) {
      alert(err?.message || 'Onaylanamadı.');
    }
  };

  const columns: Column<StockCountDto>[] = [
    { key: 'countNumber', title: 'Sayım No', sortable: true, render: (c) => <strong>{c.countNumber}</strong> },
    { key: 'countDate', title: 'Tarih', sortable: true, render: (c) => new Date(c.countDate).toLocaleDateString('tr-TR') },
    { key: 'items', title: 'Kalem Sayısı', render: (c) => `${c.items?.length || 0} Malzeme` },
    {
      key: 'status',
      title: 'Durum',
      render: (c) => (c.status === 2 ? <span className="badge badge-success">Onaylandı</span> : <span className="badge badge-warning">Bekliyor</span>),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <ClipboardList color="#10b981" size={28} />
            <span>Stok Sayım Yönetimi</span>
          </h1>
          <p className="page-description">Fiziki stok sayım kayıtları ve envanter eşitleme.</p>
        </div>
      </div>

      <DataTable
        data={counts}
        columns={columns}
        keyExtractor={(c) => c.id}
        loading={loading}
        searchPlaceholder="Sayım numarası ara..."
        actions={(c) => (
          c.status !== 2 && (
            <button className="btn btn-primary" onClick={() => handleApprove(c.id)}>
              <CheckCircle2 size={16} /> Onayla
            </button>
          )
        )}
      />
    </div>
  );
};

export default StockCountView;
