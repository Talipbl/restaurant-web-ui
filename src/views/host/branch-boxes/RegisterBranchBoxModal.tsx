import React, { useState, useEffect } from 'react';
import { HardDrive, X, Loader2 } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { tenantManagementService, type TenantDto, getTenantDisplayName } from '../../../api/services/tenant/tenantManagementService';
import {
  hostBranchBoxService,
  type BranchBoxDto,
  type BranchBoxOrganizationUnitLookupDto,
} from '../../../api/services/devices/hostBranchBoxService';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface RegisterBranchBoxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newBox: BranchBoxDto) => void;
}

export const RegisterBranchBoxModal: React.FC<RegisterBranchBoxModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();

  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [units, setUnits] = useState<BranchBoxOrganizationUnitLookupDto[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [boxName, setBoxName] = useState('');

  const [loadingTenants, setLoadingTenants] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal açıldığında kiracıları yükle
  useEffect(() => {
    if (!isOpen) {
      setSelectedTenantId('');
      setSelectedUnitId('');
      setBoxName('');
      setErrorMsg(null);
      return;
    }

    let isMounted = true;
    const fetchTenants = async () => {
      setLoadingTenants(true);
      setErrorMsg(null);
      try {
        const res = await tenantManagementService.getTenants({ maxResultCount: 200 });
        if (isMounted) {
          setTenants(res.items || []);
        }
      } catch (err) {
        if (isMounted) {
          const parsed = parseApiError(err, l('FailedToLoadTenants', 'Kiracılar yüklenemedi.'));
          setErrorMsg(parsed.message);
        }
      } finally {
        if (isMounted) setLoadingTenants(false);
      }
    };

    void fetchTenants();
    return () => {
      isMounted = false;
    };
  }, [isOpen, l]);

  // Kiracı değiştiğinde o kiracının şubelerini yükle
  useEffect(() => {
    if (!selectedTenantId) {
      setUnits([]);
      setSelectedUnitId('');
      return;
    }

    let isMounted = true;
    const fetchUnits = async () => {
      setLoadingUnits(true);
      setSelectedUnitId('');
      try {
        // Host bağlamında kiracının OU ucu __tenant başlığıyla çağrılamaz; host rotası kullanılır.
        const res = await hostBranchBoxService.getTenantOrganizationUnits(selectedTenantId);
        if (isMounted) {
          setUnits(res);
        }
      } catch (err) {
        if (isMounted) {
          setUnits([]);
          const parsed = parseApiError(err, l('FailedToLoadBranches', 'Şubeler yüklenemedi.'));
          setErrorMsg(parsed.message);
        }
      } finally {
        if (isMounted) setLoadingUnits(false);
      }
    };

    void fetchUnits();
    return () => {
      isMounted = false;
    };
  }, [selectedTenantId, l]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenantId || !selectedUnitId || !boxName.trim()) {
      setErrorMsg(l('AllFieldsRequired', 'Lütfen tüm zorunlu alanları doldurunuz.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await hostBranchBoxService.create({
        tenantId: selectedTenantId,
        organizationUnitId: selectedUnitId,
        name: boxName.trim(),
      });
      onSuccess(created);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToRegisterBranchBox', 'Şube kutusu kaydı oluşturulamadı.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <HardDrive size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('RegisterBranchBoxTitle', 'Yeni BranchBox Cihazı Tanımla')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {l('RegisterBranchBoxSubtext', 'Kiracı ve şube eşleştirmesi yaparak cihaz kaydı oluşturun.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 p-3 text-xs text-rose-700 dark:text-rose-400">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Kiracı Seçimi */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {l('Tenant', 'Kiracı')} <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              disabled={loadingTenants || isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500 disabled:opacity-60"
            >
              <option value="">
                {loadingTenants ? l('Loading', 'Yükleniyor...') : l('SelectTenant', 'Kiracı seçiniz...')}
              </option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {getTenantDisplayName(t)} ({t.name})
                </option>
              ))}
            </select>
          </div>

          {/* Şube Seçimi */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {l('Branch', 'Şube (Organizasyon Birimi)')} <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              disabled={!selectedTenantId || loadingUnits || isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500 disabled:opacity-60"
            >
              <option value="">
                {!selectedTenantId
                  ? l('SelectTenantFirst', 'Önce kiracı seçiniz')
                  : loadingUnits
                  ? l('Loading', 'Yükleniyor...')
                  : units.length === 0
                  ? l('NoBranchesFound', 'Şube bulunamadı.')
                  : l('SelectBranch', 'Şube seçiniz...')}
              </option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName}
                </option>
              ))}
            </select>
          </div>

          {/* Cihaz Adı */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {l('BranchBoxName', 'Kutu Cihaz Adı')} <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={boxName}
              onChange={(e) => setBoxName(e.target.value)}
              placeholder="Örn: Kadıköy-Kasa-Kutusu-1"
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500 disabled:opacity-60"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {l('Cancel', 'İptal')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedTenantId || !selectedUnitId || !boxName.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white transition-colors disabled:opacity-50"
            >
              {isSubmitting && <Loader2 size={14} className="animate-spin" />}
              <span>{isSubmitting ? l('Saving', 'Kaydediliyor...') : l('Register', 'Cihazı Kaydet')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RegisterBranchBoxModal;
