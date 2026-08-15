import React, { useState, useEffect, useMemo } from 'react';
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
  type CreateStockTransferDto,
  type CreateStockTransferLineDto,
  type StockTransferDto,
  type IngredientDto,
  type OrganizationUnitLookupDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface CreateStockTransferDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sourceOuId: string;
  sourceOuName: string;
  availableOus: OrganizationUnitLookupDto[];
  ingredients: IngredientDto[];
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
  ingredients,
  onSuccess,
}) => {
  const [targetOuId, setTargetOuId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<TransferFormLine[]>([]);

  // Current row add state
  const [selectedIngredientId, setSelectedIngredientId] = useState('');
  const [inputQuantity, setInputQuantity] = useState<number | string>(1);
  const [inputUnitCode, setInputUnitCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Filter available target branches (exclude source)
  const targetBranchOptions = useMemo(() => {
    return availableOus.filter((ou) => ou.id !== sourceOuId);
  }, [availableOus, sourceOuId]);

  // Reset state on open
  useEffect(() => {
    if (!isOpen) return;

    setTargetOuId('');
    setNotes('');
    setLines([]);
    setSelectedIngredientId('');
    setInputQuantity(1);
    setInputUnitCode('');
    setErrors({});
    setGeneralError(null);
  }, [isOpen]);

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

    const ing = ingredients.find((i) => (i.ingredientDefinitionId || i.id) === selectedIngredientId);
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
        unitCode: inputUnitCode || ing.baseUnitCode || 'kg',
      },
    ]);

    setSelectedIngredientId('');
    setInputQuantity(1);
    setInputUnitCode('');
    setErrors({});
  };

  const handleRemoveLine = (ingredientId: string) => {
    setLines((prev) => prev.filter((l) => l.ingredientId !== ingredientId));
  };

  // Selected ingredient change
  const handleIngredientChange = (ingId: string) => {
    setSelectedIngredientId(ingId);
    setErrors({});
    const ing = ingredients.find((i) => i.ingredientDefinitionId === ingId);
    if (ing) {
      setInputUnitCode(ing.baseUnitCode || 'kg');
    }
  };

  // Validate full form
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!targetOuId) {
      errs.targetOuId = 'Lütfen bir varış (hedef) şubesi seçiniz.';
    }
    if (targetOuId === sourceOuId) {
      errs.targetOuId = 'Kaynak ve hedef şube aynı olamaz.';
    }
    if (lines.length === 0) {
      errs.lines = 'Transfer için en az bir malzeme satırı eklemelisiniz.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit transfer draft
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setGeneralError(null);
    try {
      const payload: CreateStockTransferDto = {
        sourceOrganizationUnitId: sourceOuId,
        destinationOrganizationUnitId: targetOuId,
        notes: notes.trim() || undefined,
        lines: lines.map((l) => ({
          ingredientDefinitionId: l.ingredientId,
          sentQuantity: Number(l.quantity),
          unitCode: l.unitCode,
        })),
      };

      const created = await stockTransferService.create(payload);
      onSuccess(created);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok transfer taslağı oluşturulamadı.');
      setGeneralError(parsed.message);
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
        onClick={() => handleSubmit()}
        disabled={submitting || lines.length === 0}
        className="btn btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 shadow-sm"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Oluşturuluyor...</span>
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
      subtitle="Şubeler arası malzeme sevkiyatı için transfer taslağı oluşturun."
      icon={ArrowLeftRight}
      placement="right"
      widthClass="max-w-2xl"
      footer={footer}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General Error Banner */}
        {generalError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="font-medium leading-relaxed">{generalError}</span>
          </div>
        )}

        {/* 1. Source and Target Branches */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Source Branch (Fixed) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Çıkış Şubesi (Kaynak)
              </label>
              <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100/80 text-slate-800 text-xs font-bold flex items-center gap-2">
                <Building2 size={14} className="text-slate-400" />
                <span className="truncate">{sourceOuName}</span>
              </div>
            </div>

            {/* Target Branch (Selectable) */}
            <div>
              <label htmlFor="target-ou-select" className="block text-xs font-semibold text-slate-700 mb-1">
                Varış Şubesi (Hedef) <span className="text-rose-500">*</span>
              </label>
              <select
                id="target-ou-select"
                value={targetOuId}
                disabled={submitting}
                onChange={(e) => setTargetOuId(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs bg-white text-slate-900 focus:outline-none ${errors.targetOuId
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-slate-300 focus:border-emerald-500'
                  }`}
              >
                <option value="">-- Hedef Şube Seçiniz --</option>
                {targetBranchOptions.map((ou) => (
                  <option key={ou.id} value={ou.id}>
                    {ou.displayName}
                  </option>
                ))}
              </select>
              {errors.targetOuId && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.targetOuId}</p>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="transfer-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Transfer Notu / Sevkiyat Açıklaması
            </label>
            <input
              id="transfer-notes"
              type="text"
              placeholder="Örn: Haftalık şube desteği sevkiyatı..."
              value={notes}
              disabled={submitting}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* 2. Add Ingredient Line Section */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Transfer Edilecek Malzemeleri Ekle
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            {/* Ingredient Select */}
            <div className="sm:col-span-6">
              <label htmlFor="transfer-ingredient-select" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Malzeme Seçimi
              </label>
              <select
                id="transfer-ingredient-select"
                value={selectedIngredientId}
                onChange={(e) => handleIngredientChange(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs bg-white text-slate-900 focus:outline-none ${errors.ingredient ? 'border-rose-400' : 'border-slate-300 focus:border-emerald-500'
                  }`}
              >
                <option value="">-- Malzeme Seçiniz --</option>
                {ingredients.map((ing) => {
                  const ingKey = ing.ingredientDefinitionId || ing.id;
                  return (
                    <option
                      key={ingKey}
                      value={ingKey}
                      disabled={lines.some((l) => l.ingredientId === ingKey)}
                    >
                      {ing.name} {ing.code ? `(${ing.code})` : ''} — [{ing.baseUnitCode}]
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Quantity */}
            <div className="sm:col-span-3">
              <label htmlFor="transfer-quantity-input" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Gönderim Miktarı
              </label>
              <input
                id="transfer-quantity-input"
                type="number"
                min="0.0001"
                step="any"
                value={inputQuantity}
                onChange={(e) => setInputQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none ${errors.quantity ? 'border-rose-400' : 'border-slate-300 focus:border-emerald-500'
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

          {/* Lines Table */}
          {errors.lines && (
            <p className="text-xs text-rose-500 font-bold">{errors.lines}</p>
          )}

          {lines.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              Transfer listesinde henüz malzeme bulunmamaktadır.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Malzeme</th>
                    <th className="px-3 py-2.5 text-right">Gönderilecek Miktar</th>
                    <th className="px-3 py-2.5 text-right w-16">Sil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((l) => (
                    <tr key={l.ingredientId} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-slate-900 block">{l.ingredientName}</span>
                        {l.ingredientCode && (
                          <span className="font-mono text-[10px] text-slate-400 block">
                            {l.ingredientCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {l.quantity} {l.unitCode}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(l.ingredientId)}
                          className="p-1 rounded-md text-rose-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Sil"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
};

export default CreateStockTransferDrawer;
