import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit, Trash2, Search, X, Check, Power, Loader2, AlertCircle } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import PermissionGuard from '../common/PermissionGuard';
import supplierService, { type SupplierDto } from '../../api/services/supplierService';

export const SupplierManagement: React.FC = () => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierDto | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [address, setAddress] = useState('');

  const loadSuppliers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await supplierService.getList({ maxResultCount: 200 });
      setSuppliers(res.items || []);
    } catch (err: any) {
      console.warn('Tedarikçi listesi yüklenemedi (Demo mod):', err);
      setError(err?.message ?? 'Tedarikçi listesi yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setCode(`SUP-${Math.floor(100 + Math.random() * 900)}`);
    setTitle('');
    setContactName('');
    setPhone('');
    setEmail('');
    setTaxOffice('');
    setTaxNumber('');
    setAddress('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sup: SupplierDto) => {
    setEditingSupplier(sup);
    setCode(sup.code || '');
    setTitle(sup.title);
    setContactName(sup.contactName || '');
    setPhone(sup.phone || '');
    setEmail(sup.email || '');
    setTaxOffice(sup.taxOffice || '');
    setTaxNumber(sup.taxNumber || '');
    setAddress(sup.address || '');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingSupplier(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      if (editingSupplier) {
        await supplierService.update(editingSupplier.id, {
          title,
          contactName,
          phone,
          email,
          taxOffice,
          taxNumber,
          address,
        });
      } else {
        await supplierService.create({
          code,
          title,
          contactName,
          phone,
          email,
          taxOffice,
          taxNumber,
          address,
        });
      }
      handleCloseModal();
      await loadSuppliers();
    } catch (err: any) {
      alert(err?.message ?? l('UnexpectedErrorOccurred', 'İşlem sırasında bir hata oluştu.', 'Shared'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (sup: SupplierDto) => {
    try {
      if (sup.isActive) {
        await supplierService.deactivate(sup.id);
      } else {
        await supplierService.activate(sup.id);
      }
      await loadSuppliers();
    } catch (err: any) {
      alert(err?.message ?? 'Durum değiştirilemedi.');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(l('AreYouSureToDelete', 'Bu tedarikçiyi silmek istediğinize emin misiniz?', 'Shared'))) {
      try {
        await supplierService.delete(id);
        await loadSuppliers();
      } catch (err: any) {
        alert(err?.message ?? 'Silme işlemi başarısız.');
      }
    }
  };

  const filteredSuppliers = suppliers.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.code && s.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.contactName && s.contactName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Truck color="#10b981" size={28} />
            <span>{l('Suppliers', 'Tedarikçi Firma Yönetimi', 'Inventory')}</span>
          </h1>
          <p className="page-description">
            {l('SuppliersDescription', 'Hammadde ve malzeme alımı yapılan tedarikçi firma bilgilerini ve iletişim kişilerini yönetin.', 'Inventory')}
          </p>
        </div>
        <PermissionGuard permission="Inventory.Suppliers.Create">
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            <Plus size={18} />
            <span>{l('NewSupplier', 'Yeni Tedarikçi Ekle', 'Inventory')}</span>
          </button>
        </PermissionGuard>
      </header>

      {error && (
        <div className="card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <AlertCircle className="text-danger" size={22} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {/* Action Bar */}
      <div className="action-bar">
        <div className="form-group search-input">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(240 5% 45%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder={l('SearchSuppliers', 'Firma adı, kodu veya yetkili adı ara...', 'Inventory')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', paddingLeft: '2.5rem' }}
            />
          </div>
        </div>
      </div>

      {/* Supplier List */}
      {loading ? (
        <div className="empty-state" style={{ height: '50vh' }}>
          <Loader2 size={40} className="empty-state-icon" style={{ animation: 'spin 1s linear infinite' }} />
          <p>{l('Loading', 'Tedarikçiler Yükleniyor...', 'Shared')}</p>
        </div>
      ) : filteredSuppliers.length > 0 ? (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>{l('Code', 'Firma Kodu', 'Shared')}</th>
                <th>{l('SupplierTitle', 'Firma Ünvanı', 'Inventory')}</th>
                <th>{l('ContactName', 'Yetkili Kişi', 'Inventory')}</th>
                <th>{l('Phone', 'Telefon', 'Shared')}</th>
                <th>{l('TaxInfo', 'Vergi Daire / No', 'Inventory')}</th>
                <th>{l('Status', 'Durum', 'Shared')}</th>
                <th style={{ textAlign: 'right' }}>{l('Actions', 'İşlemler', 'Shared')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredSuppliers.map((sup) => (
                <tr key={sup.id}>
                  <td style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>{sup.code || '-'}</td>
                  <td style={{ fontWeight: 700 }}>{sup.title}</td>
                  <td>{sup.contactName || '-'}</td>
                  <td>{sup.phone || '-'}</td>
                  <td style={{ fontSize: '0.85rem' }}>
                    {sup.taxOffice ? `${sup.taxOffice} / ${sup.taxNumber || '-'}` : '-'}
                  </td>
                  <td>
                    {sup.isActive ? (
                      <span className="badge badge-success">{l('Active', 'Aktif', 'Shared')}</span>
                    ) : (
                      <span className="badge badge-danger">{l('Passive', 'Pasif', 'Shared')}</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-secondary btn-icon"
                        onClick={() => handleToggleStatus(sup)}
                        title={sup.isActive ? 'Pasife Al' : 'Aktifleştir'}
                      >
                        <Power size={16} color={sup.isActive ? '#ef4444' : '#10b981'} />
                      </button>
                      <button className="btn btn-secondary btn-icon" onClick={() => handleOpenEditModal(sup)}>
                        <Edit size={16} />
                      </button>
                      <button className="btn btn-danger btn-icon" onClick={() => handleDelete(sup.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card empty-state">
          <Truck size={48} className="empty-state-icon" />
          <h3>Tedarikçi Bulunamadı</h3>
          <p>{suppliers.length === 0 ? 'Henüz hiç tedarikçi firma eklemediniz.' : 'Arama kriterlerinize uygun tedarikçi bulunamadı.'}</p>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingSupplier ? 'Tedarikçi Bilgilerini Düzenle' : 'Yeni Tedarikçi Firma Ekle'}
              </h3>
              <button className="modal-close" onClick={handleCloseModal}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                {!editingSupplier && (
                  <div className="form-group">
                    <label className="form-label">Firma Kodu *</label>
                    <input type="text" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} required />
                  </div>
                )}
                <div className="form-group" style={{ flex: 2 }}>
                  <label className="form-label">Firma Ticari Ünvanı *</label>
                  <input type="text" className="form-input" placeholder="Örn: Güven Gıda Tic. A.Ş." value={title} onChange={(e) => setTitle(e.target.value)} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Yetkili Kişi</label>
                  <input type="text" className="form-input" placeholder="Ahmet Yılmaz" value={contactName} onChange={(e) => setContactName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Telefon</label>
                  <input type="text" className="form-input" placeholder="0532 000 00 00" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">E-Posta Adresi</label>
                  <input type="email" className="form-input" placeholder="siparis@guvengida.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Vergi Dairesi / No</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input type="text" className="form-input" placeholder="Daire" value={taxOffice} onChange={(e) => setTaxOffice(e.target.value)} />
                    <input type="text" className="form-input" placeholder="VKN/TCKN" value={taxNumber} onChange={(e) => setTaxNumber(e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Adres</label>
                <textarea className="form-textarea" placeholder="Firma açık adresi..." value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={handleCloseModal}>
                  {l('Cancel', 'Vazgeç', 'Shared')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={16} className="spin" /> {l('Saving', 'Kaydediliyor...', 'Shared')}</> : l('Save', 'Kaydet', 'Shared')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierManagement;
