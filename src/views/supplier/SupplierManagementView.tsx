import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit, Trash2, CheckCircle2, PhoneCall } from 'lucide-react';
import { useLocalization, usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import { supplierService, type SupplierDto } from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';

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

  const totalSuppliers = suppliers.length;
  const activeSuppliers = suppliers.filter((s) => s.isActive !== false).length;

  const columns: Column<SupplierDto>[] = [
    {
      key: 'code',
      title: 'Tedarikçi Kodu',
      sortable: true,
      render: (s) => (
        <span className="font-mono text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {s.code || '-'}
        </span>
      ),
    },
    {
      key: 'title',
      title: 'Firma Unvanı',
      sortable: true,
      render: (s) => <span className="font-bold text-slate-900">{s.title}</span>,
    },
    {
      key: 'contactName',
      title: 'İletişim Kişisi',
      sortable: true,
      render: (s) => <span className="text-slate-700">{s.contactName || '-'}</span>,
    },
    { key: 'phone', title: 'Telefon', render: (s) => <span className="text-slate-600 font-mono text-xs">{s.phone || '-'}</span> },
    { key: 'email', title: 'E-posta', render: (s) => <span className="text-slate-600 text-xs">{s.email || '-'}</span> },
    {
      key: 'isActive',
      title: 'Durum',
      render: (s) => (
        <StatusBadge
          status={s.isActive !== false ? 'active' : 'passive'}
          label={s.isActive !== false ? 'Aktif' : 'Pasif'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sayfa Üst Bilgisi */}
      <PageHeader
        title="Tedarikçi Yönetimi"
        description="Anlaşmalı tedarikçi firmalar ve iletişim bilgileri."
        icon={Truck}
        actions={
          isGranted('Inventory.Suppliers.Create') && (
            <button
              type="button"
              className="flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={handleOpenAddModal}
            >
              <Plus size={18} />
              <span>Yeni Tedarikçi Ekle</span>
            </button>
          )
        }
      />

      {/* Özet İstatistik Kartları */}
      <StatsGrid columns={2}>
        <StatCard
          title="Toplam Tedarikçi"
          value={totalSuppliers}
          icon={Truck}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Aktif Anlaşmalı Firmalar"
          value={activeSuppliers}
          icon={CheckCircle2}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
      </StatsGrid>

      {/* Veri Tablosu */}
      <DataTable
        data={suppliers}
        columns={columns}
        keyExtractor={(s) => s.id}
        loading={loading}
        searchPlaceholder="Tedarikçi adı veya kod ara..."
        actions={(s) => (
          <div className="flex items-center gap-1">
            {isGranted('Inventory.Suppliers.Update') && (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                onClick={() => handleOpenEditModal(s)}
                title="Düzenle"
              >
                <Edit size={16} />
              </button>
            )}
            {isGranted('Inventory.Suppliers.Delete') && (
              <button
                type="button"
                className="btn btn-danger btn-icon"
                onClick={() => handleDelete(s.id)}
                title="Sil"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      />

      {/* Tedarikçi Ekle/Düzenle Modalı - Common Modal */}
      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} maxWidthClass="max-w-[520px]">
          <ModalHeader
            title={editingSupplier ? 'Tedarikçi Düzenle' : 'Yeni Tedarikçi Ekle'}
            subtitle="Tedarikçi firma ünvanı ve iletişim detaylarını girin."
            icon={Truck}
            onClose={() => setIsModalOpen(false)}
          />

          <ModalBody>
            <form onSubmit={handleSubmit} id="supplier-form" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Firma Unvanı <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: Özgür Gıda A.Ş."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tedarikçi Kodu</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={Boolean(editingSupplier)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-700 font-mono text-sm uppercase focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Yetkili Kişi</label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Ad Soyad"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0532..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">E-posta</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@firma.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </form>
          </ModalBody>

          <ModalFooter
            onCancel={() => setIsModalOpen(false)}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitText={editingSupplier ? 'Değişiklikleri Kaydet' : 'Tedarikçiyi Kaydet'}
          />
        </Modal>
      )}
    </div>
  );
};

export default SupplierManagementView;
