import React, { useState, useEffect } from 'react';
import { History, Search, Loader2 } from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { stockTransactionService, getStockTransactionInfo, type StockTransactionDto } from '../../api/services';

export const StockTransactionView: React.FC = () => {
  const { l } = useLocalization();

  const [transactions, setTransactions] = useState<StockTransactionDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const res = await stockTransactionService.getList({ maxResultCount: 200 });
      setTransactions(res.items || []);
    } catch {
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const columns: Column<StockTransactionDto>[] = [
    { key: 'ingredientName', title: 'Hammadde', sortable: true, render: (t) => <strong>{t.ingredientName || t.ingredientId}</strong> },
    {
      key: 'transactionType',
      title: 'İşlem Tipi',
      sortable: true,
      render: (t) => {
        const info = getStockTransactionInfo(t);
        return <span className={`badge ${info.badgeClass}`}>{info.label}</span>;
      },
    },
    { key: 'quantity', title: 'Miktar', sortable: true, render: (t) => <span>{t.quantity} {t.unitCode}</span> },
    { key: 'totalCost', title: 'Toplam Tutar', sortable: true, render: (t) => `${(t.totalCost ?? 0).toFixed(2)} TL` },
    { key: 'creationTime', title: 'Tarih', sortable: true, render: (t) => new Date(t.creationTime).toLocaleString('tr-TR') },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <History color="#10b981" size={28} />
            <span>Stok Hareket Geçmişi</span>
          </h1>
          <p className="page-description">Giriş, çıkış, zayi ve üretim kaynaklı tüm stok hareketlerinin denetim izi.</p>
        </div>
      </div>

      <DataTable
        data={transactions}
        columns={columns}
        keyExtractor={(t) => t.id}
        loading={loading}
        searchPlaceholder="Hammadde adı veya işlem tipi ara..."
      />
    </div>
  );
};

export default StockTransactionView;
