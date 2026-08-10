import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit, Trash2 } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { supplierService, type SupplierDto } from '../../api/services';

export const SupplierManagementView: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierDto | null>(null);

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const res = await supplierService.getList();
      setSuppliers(res.items || []);
    } catch {
      setSuppliers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setTitle('');
    setCode(`SUP-${suppliers.length + 1}`);
    setContactName('');
    setPhone('');
    setEmail('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (s: SupplierDto) => {
    setEditingSupplier(s);
    setTitle(s.title);
    setCode(s.code || '');
    setContactName(s.contactName || '');
    setPhone(s.phone || '');
    setEmail(s.email || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      if (editingSupplier) {
        await supplierService.update(editingSupplier.id, { title, contactName, phone, email });
      } else {
        await supplierService.create({ title, code, contactName, phone, email });
      }
      setIsModalOpen(false);
      await fetchSuppliers();
    } catch (err: any) {
      alert(err?.message || 'İşlem başarısız.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu tedarikçiyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await supplierService.delete(id);
        await fetchSuppliers();
      } catch (err: any) {
        alert(err?.message || 'Silme başarısız.');
      }
    }
  };

  const columns: Column<SupplierDto>[] = [
    { key: 'code', title: 'Tedarikçi Kodu', sortable: true, render: (s) => <code>{s.code || '-'}</code> },
    { key: 'title', title: 'Firma Unvanı', sortable: true, render: (s) => <strong>{s.title}</strong> },
    { key: 'contactName', title: 'İletişim Kişisi', sortable: true, render: (s) => s.contactName || '-' },
    { key: 'phone', title: 'Telefon', render: (s) => s.phone || '-' },
    { key: 'email', title: 'E-posta', render: (s) => s.email || '-' },
    { key: 'isActive', title: 'Durum', render: (s) => (s.isActive ? <span className="badge badge-success">Aktif</span> : <span className="badge badge-secondary">Pasif</span>) },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Truck color="#10b981" size={28} />
            <span>Tedarikçi Yönetimi</span>
          </h1>
          <p className="page-description">Anlaşmalı tedarikçi firmalar ve iletişim bilgileri.</p>
        </div>

        {isGranted('Inventory.Suppliers.Create') && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>Yeni Tedarikçi Ekle</span>
          </button>
        )}
      </div>

      <DataTable
        data={suppliers}
        columns={columns}
        keyExtractor={(s) => s.id}
        loading={loading}
        searchPlaceholder="Tedarikçi adı veya kod ara..."
        actions={(s) => (
          <>
            {isGranted('Inventory.Suppliers.Update') && (
              <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(s)}>
                <Edit size={16} />
              </button>
            )}
            {isGranted('Inventory.Suppliers.Delete') && (
              <button className="btn btn-danger btn-icon" onClick={() => handleDelete(s.id)}>
                <Trash2 size={16} />
              </button>
            )}
          </>
        )}
      />

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingSupplier ? 'Tedarikçi Düzenle' : 'Yeni Tedarikçi Ekle'}</h2>
              <button className="btn btn-secondary btn-icon" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Firma Unvanı *</label>
                <input type="text" className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tedarikçi Kodu</label>
                  <input type="text" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!editingSupplier} />
                </div>
                <div className="form-group">
                  <label className="form-label">Yetkili Kişi</label>
                  <input type="text" className="form-input" value={contactName} onChange={(e) => setContactName(e.target.value)} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Telefon</label>
                  <input type="text" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">E-posta</label>
                  <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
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

export default SupplierManagementView;
