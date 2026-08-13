import React, { useState, useEffect } from 'react';
import { Utensils, Plus, Edit, Trash2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { tableService, type TableDto } from '../../api/services';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';

export const TableManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const { isBranchSelected } = useRestaurant();

  const [tables, setTables] = useState<TableDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableDto | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [submitting, setSubmitting] = useState(false);

  const fetchTables = async () => {
    if (!isBranchSelected) return;
    setLoading(true);
    try {
      const data = await tableService.getList();
      setTables(data || []);
    } catch {
      setTables([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isBranchSelected) {
      fetchTables();
    }
  }, [isBranchSelected]);

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Masa Düzeni & Salon" />;
  }

  const handleOpenAddModal = () => {
    setEditingTable(null);
    setTableNumber(`Masa ${tables.length + 1}`);
    setCapacity(4);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (t: TableDto) => {
    setEditingTable(t);
    setTableNumber(t.tableNumber);
    setCapacity(t.capacity);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) return;

    setSubmitting(true);
    try {
      if (editingTable) {
        await tableService.updateTable(editingTable.id, { tableNumber, capacity });
      } else {
        await tableService.addTable({ tableNumber, capacity });
      }
      setIsModalOpen(false);
      await fetchTables();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu masayı silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await tableService.deleteTable(id);
        await fetchTables();
      } catch (err: any) {
        alert(err?.message || 'Silme işlemi başarısız.');
      }
    }
  };

  const columns: Column<TableDto>[] = [
    {
      key: 'tableNumber',
      title: l('TableNumber', 'Masa No / Adı', 'Order'),
      sortable: true,
      render: (t) => <strong>{t.tableNumber}</strong>,
    },
    {
      key: 'capacity',
      title: l('Capacity', 'Kapasite (Kişi)', 'Order'),
      sortable: true,
      render: (t) => <span>{t.capacity} Kişilik</span>,
    },
    {
      key: 'isOccupied',
      title: l('Status', 'Durum', 'Shared'),
      sortable: true,
      render: (t) =>
        t.isOccupied ? (
          <span className="badge badge-danger">{l('Occupied', 'Dolu', 'Order')}</span>
        ) : (
          <span className="badge badge-success">{l('Empty', 'Boş', 'Order')}</span>
        ),
    },
    {
      key: 'activeOrderTotalAmount',
      title: l('ActiveOrderTotal', 'Adisyon Tutar', 'Order'),
      sortable: true,
      render: (t) => (typeof t.activeOrderTotalAmount === 'number' ? `${t.activeOrderTotalAmount.toFixed(2)} TL` : '-'),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Utensils color="#10b981" size={28} />
            <span>{l('Tables', 'Masa Yönetimi', 'Order')}</span>
          </h1>
          <p className="page-description">
            Restoran masa düzeni, kapasiteleri ve canlı adisyon durumları.
          </p>
        </div>

        {isGranted('Order.Tables.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('AddTable', 'Yeni Masa Ekle', 'Order')}</span>
          </button>
        )}
      </div>

      <DataTable
        data={tables}
        columns={columns}
        keyExtractor={(t) => t.id}
        loading={loading}
        searchPlaceholder={l('SearchTables', 'Masa no veya durum ara...', 'Order')}
        actions={(t) => (
          <>
            {isGranted('Order.Tables.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(t)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Order.Tables.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(t.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingTable ? 'Masa Düzenle' : 'Yeni Masa Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Masa Numarası / Adı *</label>
                <input
                  type="text"
                  className="form-input"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Kapasite (Kişi) *</label>
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Vazgeç</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableManagementView;
