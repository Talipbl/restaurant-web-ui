import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ArrowLeftRight,
  Plus,
  Trash2,
  Building2,
  FileText,
  AlertCircle,
  Loader2,
  Package,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  stockTransferService,
  ingredientService,
  type CreateStockTransferDto,
  type CreateStockTransferLineDto,
  type StockTransferDto,
  type IngredientDto,
  type OrganizationUnitLookupDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { AsyncSelect, type Option } from '../../../components/common/Select';

interface CreateStockTransferDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sourceOuId: string;
  sourceOuName: string;
  availableOus: OrganizationUnitLookupDto[];
  onSuccess: (created: StockTransferDto) => void;
}

interface TransferFormLine {
  ingredientId: string;
  ingredientName: string;
  ingredientCode?: string;
  quantity: number | string;
  unitCode: string;
}

export const CreateStockTransferDrawer: React.FC<CreateStockTransferDrawerProps> = ({
  isOpen,
  onClose,
  sourceOuId,
  sourceOuName,
  availableOus,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [targetOuId, setTargetOuId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<TransferFormLine[]>([]);

  // Current row add state
  const [selectedIngredientId, setSelectedIngredientId] = useState('');
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientDto | null>(null);
  const [inputQuantity, setInputQuantity] = useState<number | string>(1);
  const [inputUnitCode, setInputUnitCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const ingredientCacheRef = useRef(new Map<string, IngredientDto>());

  // Normalize lists safely
  const safeOus: OrganizationUnitLookupDto[] = useMemo(() => {
    return Array.isArray(availableOus) ? availableOus : (availableOus as any)?.items || [];
  }, [availableOus]);

  // Filter available target branches (exclude source)
  const targetBranchOptions = useMemo(() => {
    return safeOus.filter((ou) => ou.id !== sourceOuId);
  }, [safeOus, sourceOuId]);

  // Reset state on open
  useEffect(() => {
    if (!isOpen) return;

    setTargetOuId('');
    setNotes('');
    setLines([]);
    setSelectedIngredientId('');
    setSelectedIngredient(null);
    setInputQuantity(1);
    setInputUnitCode('');
    setErrors({});
    setGeneralError(null);
  }, [isOpen]);

  const loadIngredientOptions = useCallback(async (query: string): Promise<Option[]> => {
    const filter = query.trim();
    if (filter.length < 2) return [];

    const response = await ingredientService.getList({
      filter,
      isActive: true,
      maxResultCount: 50,
    });

    return (response.items || []).map((ingredient) => {
      const ingredientKey = ingredient.ingredientDefinitionId || ingredient.id;
      ingredientCacheRef.current.set(ingredientKey, ingredient);
      return {
        value: ingredientKey,
        label: `${ingredient.name}${ingredient.code ? ` (${ingredient.code})` : ''} — [${ingredient.baseUnitCode}]`,
      };
    });
  }, []);

  // Handle ingredient selection change
  const handleIngredientChange = (ingId: string) => {
    setSelectedIngredientId(ingId);
    setErrors((prev) => ({ ...prev, ingredient: '' }));

    const ing = ingredientCacheRef.current.get(ingId) || null;
    setSelectedIngredient(ing);
    if (ing) {
      setInputUnitCode(ing.baseUnitCode || '');
    } else {
      setInputUnitCode('');
    }
  };

  // Handle adding a line item
  const handleAddLine = () => {
    const errs: Record<string, string> = {};

    if (!selectedIngredientId) {
      errs.ingredient = 'Lütfen bir hammadde seçiniz.';
    }

    const numQty = typeof inputQuantity === 'number' ? inputQuantity : parseFloat(inputQuantity);
    if (isNaN(numQty) || numQty <= 0) {
      errs.quantity = 'Miktar 0’dan büyük olmalıdır.';
    }

    const ing = selectedIngredient;
    if (!ing) return;

    const ingKey = ing.ingredientDefinitionId || ing.id;

    if (lines.some((l) => l.ingredientId === ingKey)) {
      errs.ingredient = 'Bu malzeme transfer listesine zaten eklendi.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        ingredientId: ingKey,
        ingredientName: ing.name,
        ingredientCode: ing.code,
        quantity: numQty,
        unitCode: ing.baseUnitCode || inputUnitCode || 'Adet',
      },
    ]);

    // Reset line inputs
    setSelectedIngredientId('');
    setSelectedIngredient(null);
    setInputQuantity(1);
    setInputUnitCode('');
    setErrors({});
  };

  // Remove line item
  const handleRemoveLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  // Update quantity in list
  const handleUpdateLineQuantity = (index: number, newQty: number | string) => {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, quantity: newQty } : line))
    );
  };

  // Validate and submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    const formErrors: Record<string, string> = {};

    if (!targetOuId) {
      formErrors.targetOuId = 'Lütfen varış şubesini seçiniz.';
    } else if (targetOuId === sourceOuId) {
      formErrors.targetOuId = 'Kaynak ve varış şubesi aynı olamaz.';
    }

    if (lines.length === 0) {
      formErrors.lines = 'En az 1 adet transfer malzemesi eklemelisiniz.';
    }

    const hasInvalidQty = lines.some((l) => {
      const q = typeof l.quantity === 'number' ? l.quantity : parseFloat(l.quantity);
      return isNaN(q) || q <= 0;
    });

    if (hasInvalidQty) {
      formErrors.lines = 'Tüm transfer kalemlerinin miktarı 0’dan büyük olmalıdır.';
    }

    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payloadLines: CreateStockTransferLineDto[] = lines.map(item => ({
        ingredientDefinitionId: item.ingredientId,
        sentQuantity: typeof item.quantity === 'number' ? item.quantity : parseFloat(item.quantity),
        unitCode: item.unitCode,
      }));

      const payload: CreateStockTransferDto = {
        sourceOrganizationUnitId: sourceOuId,
        destinationOrganizationUnitId: targetOuId,
        notes: notes.trim() || undefined,
        lines: payloadLines,
      };

      const created = await stockTransferService.create(payload);
      onSuccess(created);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok transfer taslağı oluşturulamadı.');
      setGeneralError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <div className="flex items-center justify-end gap-3 w-full">
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="btn btn-secondary text-xs"
      >
        Vazgeç
      </button>
      <button
        type="button"
        onClick={handleSubmit}
        disabled={submitting || lines.length === 0}
        className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{l('Creating', 'Oluşturuluyor...')}</span>
          </>
        ) : (
          <span>Taslak Transferi Oluştur ({lines.length} Kalem)</span>
        )}
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Yeni Stok Transferi"
      subtitle={l('CreateTransferDraftForInterBranchShipment', 'Şubeler arası malzeme sevkiyatı için transfer taslağı oluşturun.')}
      icon={ArrowLeftRight}
      placement="right"
      widthClass="max-w-2xl"
      footer={footer}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Error Alert */}
        {generalError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        {/* 1. Header Information (Source & Target Branch) */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Source Branch (Locked to Active Branch) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Çıkış Şubesi (Kaynak)
              </label>
              <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100/80 text-slate-800 text-xs font-bold flex items-center gap-2">
                <Building2 size={14} className="text-slate-400" />
                <span className="truncate">{sourceOuName || 'Seçili Şube'}</span>
                <span className="ml-auto text-[10px] text-slate-400 font-normal">Kilitli</span>
              </div>
            </div>

            {/* Target Branch Selector */}
            <div>
              <label
                htmlFor="target-ou-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Varış Şubesi (Hedef) <span className="text-rose-500">*</span>
              </label>
              <select
                id="target-ou-select"
                value={targetOuId}
                onChange={(e) => {
                  setTargetOuId(e.target.value);
                  setErrors((prev) => ({ ...prev, targetOuId: '' }));
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-white text-slate-900 focus:outline-none ${
                  errors.targetOuId
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              >
                <option value="">{l('ChooseTargetBranch', '-- Hedef Şube Seçiniz --')}</option>
                {targetBranchOptions.map((ou) => (
                  <option key={ou.id} value={ou.id}>
                    {ou.displayName}
                  </option>
                ))}
              </select>
              {errors.targetOuId && (
                <p className="text-xs text-rose-500 mt-1 font-medium">{errors.targetOuId}</p>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="transfer-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Transfer Notu / Sevkiyat Açıklaması
            </label>
            <input
              id="transfer-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={l('ExampleTransferNote', 'Örn: Haftalık şube desteği sevkiyatı...')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* 2. Line Item Addition Form */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Transfer Edilecek Malzemeleri Ekle
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            {/* Ingredient Select */}
            <div className="sm:col-span-6">
              <label
                htmlFor="transfer-ingredient-select"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Malzeme Seçimi
              </label>
              <AsyncSelect
                value={selectedIngredientId}
                onChange={handleIngredientChange}
                loadOptions={loadIngredientOptions}
                placeholder={l('ChooseMaterial', 'Malzeme ara...')}
                minQueryLength={2}
                minQueryMessage={l('SearchIngredientMinimumChars', 'Hammadde aramak için en az 2 karakter girin.')}
                isClearable
                className={errors.ingredient ? 'ring-1 ring-rose-400 rounded-xl' : ''}
              />
            </div>

            {/* Quantity */}
            <div className="sm:col-span-3">
              <label
                htmlFor="transfer-quantity-input"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Gönderim Miktarı
              </label>
              <input
                id="transfer-quantity-input"
                type="number"
                min="0.0001"
                step="any"
                value={inputQuantity}
                onChange={(e) =>
                  setInputQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none ${
                  errors.quantity
                    ? 'border-rose-400'
                    : 'border-slate-300 focus:border-emerald-500'
                }`}
              />
            </div>

            {/* Unit */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Birim
              </label>
              <input
                type="text"
                value={inputUnitCode}
                readOnly
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-600"
              />
            </div>

            {/* Add Button */}
            <div className="sm:col-span-1">
              <button
                type="button"
                onClick={handleAddLine}
                className="w-full h-9 flex items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Listeye Ekle"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>

          {(errors.ingredient || errors.quantity) && (
            <p className="text-xs text-rose-500 font-medium">
              {errors.ingredient || errors.quantity}
            </p>
          )}

          {/* 3. Lines Table */}
          {lines.length > 0 ? (
            <div className="border border-slate-200 rounded-xl overflow-hidden mt-3">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Malzeme</th>
                    <th className="px-3 py-2.5">{l('SentQuantity', 'Gönderilen Miktar')}</th>
                    <th className="px-3 py-2.5">Birim</th>
                    <th className="px-3 py-2.5 text-right">{l('Transaction', 'İşlem')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line, idx) => (
                    <tr key={line.ingredientId} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="px-3 py-2">
                        <span className="font-bold text-slate-900 block">
                          {line.ingredientName}
                        </span>
                        {line.ingredientCode && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            {line.ingredientCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={line.quantity}
                          onChange={(e) =>
                            handleUpdateLineQuantity(
                              idx,
                              e.target.value === '' ? '' : parseFloat(e.target.value)
                            )
                          }
                          className="w-24 px-2 py-1 border border-slate-300 rounded-lg font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                        />
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-600">
                        {line.unitCode}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title="Sil"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              Transfer listesinde henüz malzeme bulunmamaktadır.
            </div>
          )}

          {errors.lines && (
            <p className="text-xs text-rose-500 font-medium">{errors.lines}</p>
          )}
        </div>
      </form>
    </Drawer>
  );
};

export default CreateStockTransferDrawer;
