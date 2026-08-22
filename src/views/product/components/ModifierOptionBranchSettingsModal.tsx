import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Save,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Info,
  Edit,
  DollarSign,
  Power,
  RotateCcw,
} from 'lucide-react';
import {
  modifierGroupService,
  type ModifierOptionOrganizationUnitDto,
} from '../../../api/services/product/modifierGroupService';
import { organizationUnitService } from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useLocalization, usePermission } from '../../../context/AbpContext';

interface Props {
  isOpen: boolean;
  option: { id: string; name: string } | null;
  groupName: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ModifierOptionBranchSettingsModal: React.FC<Props> = ({
  isOpen,
  option,
  groupName,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();
  const canUpdate = isGranted('Product.Products.Update');

  const [branches, setBranches] = useState<Array<{ id: string; displayName: string }>>([]);
  const [settings, setSettings] = useState<ModifierOptionOrganizationUnitDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingBranchId, setSavingBranchId] = useState<string | null>(null);

  // Row inline edit state
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editIsAvailable, setEditIsAvailable] = useState(true);
  const [editExtraCharge, setEditExtraCharge] = useState<number | ''>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!option) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ouCtx, branchSettings] = await Promise.all([
        organizationUnitService.getContext(true).catch(() => ({ accessibleOrganizationUnits: [] })),
        modifierGroupService.getOptionBranchSettings(option.id).catch(() => []),
      ]);
      setBranches(ouCtx.accessibleOrganizationUnits || []);
      setSettings(branchSettings || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Şube ayarları yüklenemedi.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [option]);

  useEffect(() => {
    if (isOpen && option) {
      setEditingBranchId(null);
      setErrorMsg(null);
      setSuccessMsg(null);
      loadData();
    }
  }, [isOpen, option, loadData]);

  const handleStartEdit = (branchId: string, currentSetting?: ModifierOptionOrganizationUnitDto) => {
    setEditingBranchId(branchId);
    setEditIsAvailable(currentSetting ? currentSetting.isAvailableForSale : true);
    setEditExtraCharge(currentSetting ? currentSetting.extraCharge : 0);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleCancelEdit = () => {
    setEditingBranchId(null);
    setErrorMsg(null);
  };

  const handleSaveBranchSetting = async (branchId: string) => {
    if (!option) return;

    if (editExtraCharge !== '' && Number(editExtraCharge) < 0) {
      setErrorMsg('Ekstra ücret negatif olamaz.');
      return;
    }

    setSavingBranchId(branchId);
    setErrorMsg(null);
    try {
      await modifierGroupService.setOptionBranchSetting(option.id, {
        organizationUnitId: branchId,
        isAvailableForSale: editIsAvailable,
        extraCharge: Number(editExtraCharge) || 0,
      });
      setSuccessMsg('Şube ayarı başarıyla kaydedildi.');
      setEditingBranchId(null);
      await loadData();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Şube ayarı kaydedilemedi.');
      setErrorMsg(parsed.message);
    } finally {
      setSavingBranchId(null);
    }
  };

  const handleDeleteBranchSetting = async (settingId: string) => {
    if (!option) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await modifierGroupService.deleteOptionBranchSetting(settingId);
      setSuccessMsg('Özel şube ayarı silindi ve varsayılana döndürüldü.');
      await loadData();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Şube ayarı silinemedi.');
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !option) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-emerald-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Şube Ayarları: {option.name}
              </h4>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-normal">
              Grup: <strong>{groupName}</strong> · Şube bazlı satışa uygunluk ve ek ücret tanımları
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            title="Kapat"
          >
            <X size={16} />
          </button>
        </div>

        {/* Feedback Messages */}
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 shrink-0">
            <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
            <p className="font-medium">{errorMsg}</p>
          </div>
        )}
        {successMsg && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 shrink-0">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
            <p className="font-medium">{successMsg}</p>
          </div>
        )}

        {/* Notice Info */}
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 shrink-0">
          <Info size={15} className="text-slate-500 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            Şubeye özel ayar tanımlanmadığında seçenek <strong>{l('OpenForSaleByDefault', 'varsayılan olarak satışa açık')}</strong> ve <strong>{l('Key000EkUcretli', '₺0.00 ek ücretli')}</strong> kabul edilir. Şubede pasifleştirilen seçenek POS sipariş ekranında seçilemez.
          </p>
        </div>

        {/* Branch Matrix Table */}
        <div className="overflow-y-auto overflow-x-auto flex-1 rounded-xl border border-slate-200">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider sticky top-0">
              <tr>
                <th className="py-2.5 px-3">{l('BranchLabel', 'Şube')}</th>
                <th className="py-2.5 px-3 text-center">{l('SalesStatus', 'Satış Durumu')}</th>
                <th className="py-2.5 px-3 text-right">{l('ExtraFee', 'Ekstra Ücret')}</th>
                <th className="py-2.5 px-3 text-right">{l('TransactionsLabel', 'İşlemler')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {branches.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Erişilebilir şube bulunamadı.
                  </td>
                </tr>
              ) : (
                branches.map((branch) => {
                  const setting = settings.find((s) => s.organizationUnitId === branch.id);
                  const isEditing = editingBranchId === branch.id;
                  const isAvailable = setting ? setting.isAvailableForSale : true;
                  const extraCharge = setting ? setting.extraCharge : 0;
                  const hasCustomSetting = Boolean(setting);

                  if (isEditing) {
                    return (
                      <tr key={branch.id} className="bg-emerald-50/40">
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {branch.displayName}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editIsAvailable}
                              onChange={(e) => setEditIsAvailable(e.target.checked)}
                              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span className="font-semibold text-[11px] text-slate-700">
                              {editIsAvailable ? 'Satışa Açık' : 'Kapalı'}
                            </span>
                          </label>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <span className="text-slate-400 font-bold">₺</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={editExtraCharge}
                              onChange={(e) =>
                                setEditExtraCharge(
                                  e.target.value === '' ? '' : parseFloat(e.target.value)
                                )
                              }
                              className="form-input text-xs w-20 py-1 font-bold text-right text-slate-900"
                              placeholder="0.00"
                              autoFocus
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="p-1 rounded text-slate-500 hover:bg-slate-100"
                              title={l('CancelLabel', 'İptal')}
                            >
                              <X size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveBranchSetting(branch.id)}
                              disabled={savingBranchId === branch.id}
                              className="btn btn-primary text-xs py-1 px-2"
                              title="Kaydet"
                            >
                              <Save size={12} />
                              <span>Kaydet</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={branch.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{branch.displayName}</span>
                          {hasCustomSetting && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Özel Ayar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isAvailable ? 'Satışa Açık' : 'Satışa Kapalı'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {extraCharge > 0 ? (
                          <span className="text-emerald-700 font-bold">+₺{extraCharge.toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-400 font-normal">₺0.00</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(branch.id, setting)}
                              className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
                              title={l('Edit', 'Düzenle')}
                            >
                              <Edit size={13} />
                            </button>
                          )}
                          {hasCustomSetting && canUpdate && (
                            <button
                              type="button"
                              onClick={() => handleDeleteBranchSetting(setting!.id)}
                              className="p-1 rounded text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 transition-colors"
                              title={l('ResetToDefault', 'Varsayılana Sıfırla')}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary text-xs"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModifierOptionBranchSettingsModal;
