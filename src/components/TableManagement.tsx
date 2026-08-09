import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import type { TableDto } from '../context/RestaurantContext';
import { Plus, Edit, Trash2, Search, X, Loader2, AlertCircle, Utensils } from 'lucide-react';
import { useLocalization, usePermission } from '../context/AbpContext';
import PermissionGuard from './common/PermissionGuard';

export const TableManagement: React.FC = () => {
  const { tables, tablesLoading, tablesError, fetchTables, addTable, updateTable, deleteTable } = useRestaurant();
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [number, setNumber] = useState('');

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const handleOpenAddModal = () => {
    setEditingTable(null);
    setNumber(`Masa-${tables.length + 1}`);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (table: TableDto) => {
    setEditingTable(table);
    setNumber(table.number);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTable(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!number.trim()) return;

    setSubmitting(true);
    try {
      if (editingTable) {
        await updateTable(editingTable.id, { number: number.trim() });
      } else {
        await addTable({ number: number.trim() });
      }
      handleCloseModal();
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'İşlem sırasında hata oluştu.', 'Shared'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(l('AreYouSureToDelete', 'Bu masayı silmek istediğinize emin misiniz?', 'Shared'))) return;
    try {
      await deleteTable(id);
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'Silme sırasında hata oluştu.', 'Shared'));
    }
  };

  const filteredTables = tables.filter(t =>
    t.number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const occupiedCount = tables.filter(t => t.isOccupied).length;
  const freeCount = tables.length - occupiedCount;

  if (tablesLoading && tables.length === 0) {
    return (
      <div className="empty-state" style={{ height: '60vh' }}>
        <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
        <p>{l('Loading', 'Masalar yükleniyor...', 'Shared')}</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">{l('Tables', 'Masa Yönetimi & Kat Planı', 'Order')}</h1>
          <p className="page-description">{l('TableManagementSubTitle', 'Restoran masalarını tanımlayın, doluluk durumlarını takip edin.', 'Order')}</p>
        </div>
        <PermissionGuard permission="Order.Tables.Create">
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('NewTable', 'Yeni Masa Ekle', 'Order')}</span>
          </button>
        </PermissionGuard>
      </header>

      {tablesError && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{tablesError}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="card">
          <div className="card-title">Toplam Masa</div>
          <div className="card-value">{tables.length}</div>
        </div>
        <div className="card">
          <div className="card-title">Dolu Masalar</div>
          <div className="card-value text-danger">{occupiedCount}</div>
        </div>
        <div className="card">
          <div className="card-title">Boş Masalar</div>
          <div className="card-value text-success">{freeCount}</div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="action-bar">
        <div className="form-group search-input">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Masa numarası veya adı ara..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.5rem' }}
            />
          </div>
        </div>
      </div>

      {/* Masa Izgara Görünümü (Visual Table Grid) */}
      {filteredTables.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1.25rem' }}>
          {filteredTables.map(t => (
            <div
              key={t.id}
              className="glass-card"
              style={{
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                border: t.isOccupied ? '2px solid rgba(239, 68, 68, 0.5)' : '2px solid rgba(16, 185, 129, 0.3)',
                background: t.isOccupied ? 'rgba(239, 68, 68, 0.05)' : 'rgba(16, 185, 129, 0.03)',
                borderRadius: '16px',
                transition: 'transform 0.2s ease',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: 800 }}>{t.number}</span>
                  {t.isOccupied ? (
                    <span className="badge badge-danger">Dolu</span>
                  ) : (
                    <span className="badge badge-success">Boş</span>
                  )}
                </div>
                <p style={{ fontSize: '0.8rem', color: 'hsl(240 5% 65%)' }}>
                  {t.isOccupied ? 'Aktif sipariş bulunuyor' : 'Masa servise hazır'}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem', justifyContent: 'flex-end' }}>
                {isGranted('Order.Tables.Update') && (
                  <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(t)} title="Masayı Düzenle">
                    <Edit size={16} />
                  </button>
                )}
                {isGranted('Order.Tables.Delete') && (
                  <button
                    className="btn btn-danger btn-icon"
                    disabled={t.isOccupied}
                    onClick={() => handleDelete(t.id)}
                    title={t.isOccupied ? 'Dolu masa silinemez' : 'Masayı Sil'}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card empty-state">
          <Utensils size={48} className="empty-state-icon" />
          <h3>Masa Bulunamadı</h3>
          <p>{tables.length === 0 ? 'Henüz hiç masa eklemediniz.' : 'Arama kriterlerinize uygun masa bulunamadı.'}</p>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">
                {editingTable ? 'Masayı Düzenle' : 'Yeni Masa Ekle'}
              </h3>
              <button className="modal-close" onClick={handleCloseModal}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Masa Numarası / Adı *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Örn: Masa-1, Teras-3"
                  value={number}
                  onChange={e => setNumber(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCloseModal}>
                  Vazgeç
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Kaydediliyor...</> : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableManagement;
