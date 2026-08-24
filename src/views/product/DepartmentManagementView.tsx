import React, { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, Plus, RefreshCw, Layers } from 'lucide-react';
import { usePermission } from '../../context/AbpContext';
import DataTable, { type Column } from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Toast from '../../components/common/Toast';
import { TableActionButton } from '../../components/common/TableActionButton';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';
import FormField from '../../components/common/FormField';
import SearchInput from '../../components/common/SearchInput';
import { Select } from '../../components/common/Select';
import { departmentService, type DepartmentDto } from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';

type StatusFilter = 'all' | 'active' | 'passive';
const PAGE_SIZE = 50;

export const DepartmentManagementView: React.FC = () => {
  const { isGranted } = usePermission();
  const [items, setItems] = useState<DepartmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [filter, setFilter] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [form, setForm] = useState<{ id?: string; name: string; displayOrder: number } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<DepartmentDto | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const canCreate = isGranted('Product.Departments.Create');
  const canUpdate = isGranted('Product.Departments.Update');
  const canDelete = isGranted('Product.Departments.Delete');

  const load = async () => {
    setLoading(true);
    try {
      const result = await departmentService.getList({
        filter: filter.trim() || undefined,
        isActive: status === 'all' ? undefined : status === 'active',
        maxResultCount: PAGE_SIZE,
        skipCount: 0,
      });
      setItems(result.items ?? []);
      setTotalCount(result.totalCount ?? 0);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Departmanlar alınamadı.').message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [status]);

  const activeCount = useMemo(() => items.filter((x) => x.isActive).length, [items]);
  const variantCount = useMemo(
    () => items.reduce((sum, item) => sum + (item.assignedVariantCount || 0), 0),
    [items]
  );

  const save = async () => {
    if (!form || !form.name.trim()) {
      setFormError('Departman adı zorunludur.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (form.id) {
        await departmentService.update(form.id, {
          name: form.name.trim(),
          displayOrder: form.displayOrder,
        });
      } else {
        await departmentService.create({
          name: form.name.trim(),
          displayOrder: form.displayOrder,
        });
      }
      setToast({
        message: `Departman başarıyla ${form.id ? 'güncellendi' : 'oluşturuldu'}.`,
        type: 'success',
      });
      setForm(null);
      await load();
    } catch (error) {
      const parsed = parseApiError(error, 'Departman kaydedilemedi.');
      setFormError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (department: DepartmentDto) => {
    try {
      if (department.isActive) {
        await departmentService.deactivate(department.id);
      } else {
        await departmentService.activate(department.id);
      }
      setToast({
        message: `Departman "${department.name}" ${department.isActive ? 'pasif' : 'aktif'} yapıldı.`,
        type: 'success',
      });
      await load();
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Departman durumu güncellenemedi.').message,
        type: 'error',
      });
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await departmentService.delete(deleting.id);
      setToast({ message: 'Departman silindi.', type: 'success' });
      setDeleting(null);
      await load();
    } catch (error) {
      const parsed = parseApiError(error, 'Departman silinemedi.');
      setToast({ message: parsed.message, type: 'error' });
      setDeleting(null);
    }
  };

  const columns: Column<DepartmentDto>[] = [
    {
      key: 'name',
      title: 'Departman / Gelir Merkezi',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-50 text-sky-600 border border-sky-100 shrink-0">
            <Building2 size={16} />
          </div>
          <div>
            <span className="font-semibold text-slate-900">{row.name}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'assignedVariantCount',
      title: 'Bağlı Varyant Sayısı',
      sortable: true,
      render: (row) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
          {row.assignedVariantCount ?? 0} varyant
        </span>
      ),
    },
    {
      key: 'displayOrder',
      title: 'Görüntüleme Sırası',
      sortable: true,
      render: (row) => (
        <span className="text-slate-600 font-medium">{row.displayOrder}</span>
      ),
    },
    {
      key: 'isActive',
      title: 'Durum',
      render: (row) => (
        <StatusBadge
          status={row.isActive ? 'active' : 'passive'}
          label={row.isActive ? 'Aktif' : 'Pasif'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        icon={Building2}
        iconColor="text-sky-600"
        badgeBgClass="bg-sky-50"
        badgeBorderClass="border-sky-200"
        title="Gelir Merkezi Yönetimi"
        subtitle="Ürün varyantlarını departmanlara bağlayarak satış ve mutfak raporlamalarını organize edin."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setForm({ name: '', displayOrder: 0 });
                  setFormError(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition-all shadow-md shadow-sky-600/20"
              >
                <Plus size={16} />
                <span>Yeni Departman</span>
              </button>
            )}
          </div>
        }
      />

      <StatsGrid columns={3}>
        <StatCard
          title="Toplam Departman"
          value={totalCount}
          icon={Building2}
          iconColor="text-sky-600"
          iconBgClass="bg-sky-50"
        />
        <StatCard
          title="Aktif Departman"
          value={activeCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600"
          iconBgClass="bg-emerald-50"
        />
        <StatCard
          title="Bağlı Ürün Varyantı"
          value={variantCount}
          icon={Layers}
          iconColor="text-violet-600"
          iconBgClass="bg-violet-50"
        />
      </StatsGrid>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <SearchInput
            placeholder="Departman adı ile ara..."
            value={filter}
            onChange={(val) => setFilter(val)}
            className="w-full sm:w-72"
          />
          <div className="w-44">
            <Select
              options={[
                { value: 'all', label: 'Tüm Durumlar' },
                { value: 'active', label: 'Yalnız Aktifler' },
                { value: 'passive', label: 'Yalnız Pasifler' },
              ]}
              value={status}
              onChange={(val) => setStatus(val as StatusFilter)}
            />
          </div>
        </div>
      </div>

      <DataTable
        data={items}
        columns={columns}
        keyExtractor={(row) => row.id}
        loading={loading}
        onRetry={load}
        searchPlaceholder="Departman tablosunda ara..."
        emptyText="Henüz gelir merkezi / departman tanımlanmadı."
        actions={(row) => (
          <div className="flex items-center gap-1">
            {canUpdate && (
              <>
                <TableActionButton
                  actionType="edit"
                  title="Düzenle"
                  onClick={() => {
                    setForm({ id: row.id, name: row.name, displayOrder: row.displayOrder });
                    setFormError(null);
                  }}
                />
                <TableActionButton
                  actionType="toggle"
                  title={row.isActive ? 'Pasif yap' : 'Aktif yap'}
                  onClick={() => void toggle(row)}
                />
              </>
            )}
            {canDelete && (
              <TableActionButton
                actionType="delete"
                title="Sil"
                onClick={() => setDeleting(row)}
              />
            )}
          </div>
        )}
      />

      {/* Create / Edit Modal */}
      <Modal
        isOpen={form !== null}
        onClose={() => setForm(null)}
        maxWidthClass="max-w-md"
      >
        <ModalHeader
          title={form?.id ? 'Departmanı Düzenle' : 'Yeni Gelir Merkezi'}
          subtitle="Departman adını ve menü/raporlardaki görüntüleme sırasını belirleyin."
          icon={Building2}
          iconColor="text-sky-600"
          badgeBgClass="bg-sky-50"
          badgeBorderClass="border-sky-200"
          onClose={() => setForm(null)}
        />
        <ModalBody error={formError}>
          <div className="space-y-4">
            <FormField label="Departman Adı" required>
              <input
                autoFocus
                type="text"
                value={form?.name || ''}
                maxLength={100}
                placeholder="Örn: Sıcak Mutfak, Bar, Fırın"
                onChange={(e) => setForm((prev) => prev ? { ...prev, name: e.target.value } : null)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </FormField>

            <FormField
              label="Görüntüleme Sırası"
              description="Menü ve raporlama listelerinde gösterilecek öncelik sırası."
            >
              <input
                type="number"
                min="0"
                value={form?.displayOrder ?? 0}
                onChange={(e) =>
                  setForm((prev) =>
                    prev ? { ...prev, displayOrder: Math.max(0, parseInt(e.target.value, 10) || 0) } : null
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </FormField>
          </div>
        </ModalBody>
        <ModalFooter
          onCancel={() => setForm(null)}
          onSubmit={save}
          submitText={form?.id ? 'Güncelle' : 'Kaydet'}
          submitting={saving}
          submitDisabled={!form?.name?.trim()}
        />
      </Modal>

      {/* Delete Confirmation */}
      {deleting && (
        <ConfirmDialog
          isOpen
          onClose={() => setDeleting(null)}
          onConfirm={remove}
          title={`"${deleting.name}" Departmanı Silinsin mi?`}
          message={
            deleting.assignedVariantCount > 0
              ? `Bu departmana ${deleting.assignedVariantCount} varyant bağlı. Silme işlemi sunucu tarafından engellenecektir; önce varyantları başka bir departmana taşıyın veya atamayı kaldırın.`
              : 'Bu işlem geri alınamaz. Departman kalıcı olarak silinecektir.'
          }
          hideConfirm={deleting.assignedVariantCount > 0}
          variant={deleting.assignedVariantCount > 0 ? 'warning' : 'danger'}
        />
      )}
    </div>
  );
};

export default DepartmentManagementView;
