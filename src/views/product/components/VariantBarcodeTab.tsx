import React, { useCallback, useEffect, useState } from 'react';
import {
  Barcode,
  Plus,
  Trash2,
  SquarePen,
  Check,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Star,
  Info,
  Power,
  RotateCcw,
} from 'lucide-react';
import {
  productBarcodeService,
  BarcodeType,
  type ProductBarcodeDto,
  type CreateOrUpdateProductBarcodeDto,
} from '../../../api/services/product/productBarcodeService';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useLocalization } from '../../../context/AbpContext';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface Props {
  variantId: string;
  variantCode?: string;
  canManage: boolean;
  onSuccess: (message?: string) => void;
  onError: (message: string) => void;
}

export function getBarcodeTypeName(type?: BarcodeType): string {
  switch (type) {
    case BarcodeType.Ean8:
      return 'EAN-8';
    case BarcodeType.Ean13:
      return 'EAN-13';
    case BarcodeType.UpcA:
      return 'UPC-A';
    case BarcodeType.Code128:
      return 'Code 128';
    case BarcodeType.Internal:
      return 'Internal';
    default:
      return 'Standart';
  }
}

export function getBarcodeTypeBadge(type?: BarcodeType) {
  const name = getBarcodeTypeName(type);
  switch (type) {
    case BarcodeType.Ean13:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          {name}
        </span>
      );
    case BarcodeType.Ean8:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
          {name}
        </span>
      );
    case BarcodeType.UpcA:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
          {name}
        </span>
      );
    case BarcodeType.Code128:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
          {name}
        </span>
      );
    case BarcodeType.Internal:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          {name}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          {name}
        </span>
      );
  }
}

export default function VariantBarcodeTab({
  variantId,
  variantCode,
  canManage,
  onSuccess,
  onError,
}: Props) {
  const { l } = useLocalization();

  // State
  const [barcodes, setBarcodes] = useState<ProductBarcodeDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBarcode, setEditingBarcode] = useState<ProductBarcodeDto | null>(null);

  // Form fields
  const [barcodeValue, setBarcodeValue] = useState('');
  const [unitMultiplier, setUnitMultiplier] = useState<number | ''>(1);
  const [isPrimary, setIsPrimary] = useState(false);
  const [barcodeType, setBarcodeType] = useState<BarcodeType | ''>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Dialog states
  const [deleteTarget, setDeleteTarget] = useState<ProductBarcodeDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);

  // Fetch barcodes
  const loadBarcodes = useCallback(async () => {
    if (!variantId) return;
    setLoading(true);
    try {
      const data = await productBarcodeService.getByVariantId(variantId);
      setBarcodes(data);
    } catch (err) {
      const parsed = parseApiError(err);
      onError(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [variantId, onError]);

  useEffect(() => {
    void loadBarcodes();
  }, [loadBarcodes]);

  // Open add form
  const handleOpenAdd = () => {
    setEditingBarcode(null);
    setBarcodeValue('');
    setUnitMultiplier(1);
    setIsPrimary(barcodes.length === 0); // Varsayılan olarak ilk barkod ise primary olsun
    setBarcodeType('');
    setShowAdvanced(false);
    setFormError(null);
    setIsFormOpen(true);
  };

  // Open edit form
  const handleOpenEdit = (barcode: ProductBarcodeDto) => {
    setEditingBarcode(barcode);
    setBarcodeValue(barcode.value);
    setUnitMultiplier(barcode.unitMultiplier ?? 1);
    setIsPrimary(barcode.isPrimary);
    setBarcodeType(barcode.type ?? '');
    setShowAdvanced(barcode.type !== undefined && barcode.type !== null);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingBarcode(null);
    setFormError(null);
  };

  // Save (Create or Update)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanValue = barcodeValue.trim();
    if (!cleanValue) {
      setFormError(l('BarcodeValueRequired', 'Barkod değeri zorunludur.'));
      return;
    }

    const multiplier = typeof unitMultiplier === 'number' ? unitMultiplier : 1;
    if (multiplier <= 0) {
      setFormError(l('BarcodeUnitMultiplierMustBePositive', 'Barkod adet çarpanı sıfırdan büyük olmalı.'));
      return;
    }

    const payload: CreateOrUpdateProductBarcodeDto = {
      value: cleanValue,
      unitMultiplier: multiplier,
      isPrimary,
      type: barcodeType !== '' ? (barcodeType as BarcodeType) : undefined,
    };

    setSaving(true);
    setFormError(null);

    try {
      if (editingBarcode) {
        await productBarcodeService.update(editingBarcode.id, payload);
        onSuccess(l('BarcodeSavedSuccessfully', 'Barkod başarıyla kaydedildi.'));
      } else {
        await productBarcodeService.create(variantId, payload);
        onSuccess(l('BarcodeSavedSuccessfully', 'Barkod başarıyla kaydedildi.'));
      }
      handleCloseForm();
      await loadBarcodes();
    } catch (err) {
      const parsed = parseApiError(err);
      setFormError(parsed.message);
      onError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  // Toggle Activate / Deactivate
  const handleToggleStatus = async (barcode: ProductBarcodeDto) => {
    if (!canManage) return;
    setActionInProgressId(barcode.id);
    try {
      if (barcode.isActive) {
        await productBarcodeService.deactivate(barcode.id);
        onSuccess(l('BarcodeDeactivatedSuccessfully', 'Barkod pasifleştirildi.'));
      } else {
        await productBarcodeService.activate(barcode.id);
        onSuccess(l('BarcodeActivatedSuccessfully', 'Barkod aktifleştirildi.'));
      }
      await loadBarcodes();
    } catch (err) {
      const parsed = parseApiError(err);
      onError(parsed.message);
    } finally {
      setActionInProgressId(null);
    }
  };

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productBarcodeService.delete(deleteTarget.id);
      onSuccess(l('BarcodeDeletedSuccessfully', 'Barkod silindi.'));
      setDeleteTarget(null);
      await loadBarcodes();
    } catch (err) {
      const parsed = parseApiError(err);
      onError(parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-800">
              {l('Barcodes', 'Barkodlar')}
            </h3>
            <span className="px-2 py-0.5 text-xs font-semibold bg-slate-100 text-slate-600 rounded-full">
              {barcodes.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {l(
              'VariantBarcodesDesc',
              'Bu varyanta ait satış, kasa ve tedarikçi barkodlarını buradan yönetebilirsiniz.'
            )}
          </p>
        </div>

        {canManage && !isFormOpen && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus size={16} />
            <span>{l('AddBarcode', 'Barkod Ekle')}</span>
          </button>
        )}
      </div>

      {/* Add / Edit Form Card */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4 animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-2">
              <Barcode size={18} className="text-slate-700" />
              <h4 className="text-sm font-bold text-slate-800">
                {editingBarcode
                  ? l('EditBarcode', 'Barkod Düzenle')
                  : l('AddBarcode', 'Barkod Ekle')}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleCloseForm}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
            >
              {l('Cancel', 'İptal')}
            </button>
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Value */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {l('BarcodeValue', 'Barkod')} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={barcodeValue}
                  maxLength={50}
                  autoFocus
                  placeholder={l('BarcodePlaceholder', 'Barkod numarasını girin veya okutun')}
                  onChange={(e) => setBarcodeValue(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-400 focus:border-transparent transition-all"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {l(
                  'BarcodeLengthHelp',
                  'EAN-8 (8 hane), UPC-A (12 hane), EAN-13 (13 hane) veya serbest alfanümerik barkod girebilirsiniz.'
                )}
              </p>
            </div>

            {/* Unit Multiplier */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {l('UnitMultiplier', 'Adet Çarpanı')}
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={unitMultiplier}
                onChange={(e) => {
                  const val = e.target.value;
                  setUnitMultiplier(val === '' ? '' : Math.max(1, parseInt(val, 10) || 1));
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-400 focus:border-transparent transition-all"
              />
              <p className="text-[11px] text-slate-500">
                {l('UnitMultiplierHelp', 'Koli veya paket barkodları için adet çarpanı (varsayılan: 1).')}
              </p>
            </div>
          </div>

          {/* Primary Checkbox */}
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              <div>
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Star size={13} className="text-amber-500 fill-amber-400" />
                  {l('PrimaryBarcode', 'Asıl Barkod')}
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {l(
                    'PrimaryBarcodeHelp',
                    'Bu varyantın birincil satış barkodu. Yeni bir barkod asıl yapıldığında diğerlerinin asıl işareti otomatik kalkar.'
                  )}
                </p>
              </div>
            </label>
          </div>

          {/* Advanced options toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>{l('AdvancedOptions', 'Gelişmiş Seçenekler')}</span>
            </button>

            {showAdvanced && (
              <div className="mt-3 p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {l('BarcodeType', 'Barkod Türü')}
                </label>
                <select
                  value={barcodeType}
                  onChange={(e) =>
                    setBarcodeType(e.target.value === '' ? '' : (Number(e.target.value) as BarcodeType))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-slate-400 cursor-pointer"
                >
                  <option value="">{l('BarcodeTypeAuto', 'Otomatik Algıla (Önerilen)')}</option>
                  <option value={BarcodeType.Ean13}>EAN-13 (13 Haneli GTIN)</option>
                  <option value={BarcodeType.Ean8}>EAN-8 (8 Haneli GTIN)</option>
                  <option value={BarcodeType.UpcA}>UPC-A (12 Haneli GTIN)</option>
                  <option value={BarcodeType.Code128}>Code 128 (Serbest Alfanümerik)</option>
                  <option value={BarcodeType.Internal}>Internal (İç / Terazi Barkodu)</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  {l(
                    'BarcodeTypeHelp',
                    'Boş bırakıldığında backend değerin biçiminden türü otomatik belirler.'
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80">
            <button
              type="button"
              onClick={handleCloseForm}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
            >
              {l('Cancel', 'İptal')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>{l('Save', 'Kaydet')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Barcode List */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-xs font-medium">{l('Loading', 'Yükleniyor...')}</span>
        </div>
      ) : barcodes.length === 0 ? (
        <div className="text-center py-12 px-4 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <Barcode size={36} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            {l('NoBarcodesFound', 'Henüz kayıtlı barkod bulunmuyor.')}
          </p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            {l(
              'NoBarcodesHint',
              'Bu varyant için barkod ekleyerek POS satışlarında ve stok takibinde hızlı ürün okutabilirsiniz.'
            )}
          </p>
          {canManage && !isFormOpen && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <Plus size={14} />
              <span>{l('AddBarcode', 'İlk Barkodu Ekle')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden border border-slate-200 rounded-2xl bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3">{l('Barcode', 'Barkod')}</th>
                  <th className="px-4 py-3">{l('BarcodeType', 'Tür')}</th>
                  <th className="px-4 py-3">{l('UnitMultiplier', 'Adet Çarpanı')}</th>
                  <th className="px-4 py-3">{l('Status', 'Durum')}</th>
                  {canManage && <th className="px-4 py-3 text-right">{l('Actions', 'İşlemler')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {barcodes.map((b) => {
                  const isActionBusy = actionInProgressId === b.id;
                  return (
                    <tr
                      key={b.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        !b.isActive ? 'bg-slate-50/40 text-slate-400' : ''
                      }`}
                    >
                      {/* Barcode Value */}
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          <Barcode size={16} className="text-slate-400 shrink-0" />
                          <span className={!b.isActive ? 'line-through text-slate-400' : ''}>
                            {b.value}
                          </span>
                          {b.isPrimary && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Star size={11} className="fill-emerald-500 text-emerald-500" />
                              {l('Primary', 'Asıl')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="px-4 py-3">{getBarcodeTypeBadge(b.type)}</td>

                      {/* Unit Multiplier */}
                      <td className="px-4 py-3">
                        {b.unitMultiplier && b.unitMultiplier > 1 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded font-semibold text-xs bg-amber-50 text-amber-800 border border-amber-200">
                            x{b.unitMultiplier} adet
                          </span>
                        ) : (
                          <span className="text-slate-500 text-xs">1 adet</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        {b.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={12} />
                            <span>{l('ActiveBarcode', 'Aktif')}</span>
                          </span>
                        ) : (
                          <span
                            title={l(
                              'BarcodeDeactivatedDesc',
                              'Pasif barkodlar satış ekranında okunmaz ve değeri serbest kalır.'
                            )}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 cursor-help"
                          >
                            <XCircle size={12} />
                            <span>{l('PassiveBarcode', 'Pasif')}</span>
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Activate / Deactivate Toggle */}
                            <button
                              type="button"
                              disabled={isActionBusy}
                              onClick={() => handleToggleStatus(b)}
                              title={
                                b.isActive
                                  ? l('DeactivateBarcode', 'Pasifleştir')
                                  : l('ActivateBarcode', 'Aktifleştir')
                              }
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                b.isActive
                                  ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                              } disabled:opacity-50`}
                            >
                              {isActionBusy ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : b.isActive ? (
                                <Power size={15} />
                              ) : (
                                <RotateCcw size={15} />
                              )}
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(b)}
                              title={l('EditBarcode', 'Barkod Düzenle')}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <SquarePen size={15} />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(b)}
                              title={l('Delete', 'Sil')}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={l('ConfirmDeleteBarcode', 'Bu barkodu silmek istediğinize emin misiniz?')}
        message={
          deleteTarget ? (
            <div className="space-y-1.5 text-xs text-slate-600">
              <p>
                <span className="font-bold text-slate-800">{deleteTarget.value}</span> barkod kaydı
                kalıcı olarak silinecektir.
              </p>
              <p className="text-slate-500">
                {l(
                  'DeleteVsDeactivateNote',
                  'Eğer bu barkodu daha sonra yeniden kullanmak veya satışta geçici olarak kapatmak istiyorsanız silmek yerine "Pasifleştir" seçeneğini kullanabilirsiniz.'
                )}
              </p>
            </div>
          ) : null
        }
        confirmText={l('Delete', 'Sil')}
        cancelText={l('Cancel', 'İptal')}
        variant="danger"
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
