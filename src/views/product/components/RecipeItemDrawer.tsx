import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Search,
  Scale,
  Percent,
  FileText,
  Calculator,
  AlertCircle,
  Save,
  X,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import { UNIT_OPTIONS, type UnitCode } from '../../../constants/units';
import type { IngredientDefinitionLookupDto, IngredientDto } from '../../../api/services/inventory/ingredientService';

export interface RecipeLineItemState {
  id: string;
  ingredientDefinitionId: string;
  ingredientName?: string;
  quantity: number;
  unitCode: UnitCode;
  unitCost: number;
  wastePercentage?: number;
  notes?: string;
  displayOrder?: number;
}

export interface RecipeItemDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  item?: RecipeLineItemState | null;
  ingredientDefs: IngredientDefinitionLookupDto[];
  ingredients: IngredientDto[];
  existingIngredientIds?: string[];
  onSave: (savedItem: RecipeLineItemState) => void;
}

export const RecipeItemDrawer: React.FC<RecipeItemDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  item,
  ingredientDefs,
  ingredients,
  existingIngredientIds = [],
  onSave,
}) => {
  const [selectedIngDefId, setSelectedIngDefId] = useState<string>('');
  const [quantity, setQuantity] = useState<number | ''>(1);
  const [unitCode, setUnitCode] = useState<UnitCode>('kg');
  const [wastePercentage, setWastePercentage] = useState<number | ''>(0);
  const [notes, setNotes] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      if (mode === 'edit' && item) {
        setSelectedIngDefId(item.ingredientDefinitionId || '');
        setQuantity(item.quantity ?? 1);
        setUnitCode(item.unitCode || 'kg');
        setWastePercentage(item.wastePercentage ?? 0);
        setNotes(item.notes || '');
        setSearchTerm('');
      } else {
        setSelectedIngDefId('');
        setQuantity(1);
        setUnitCode('kg');
        setWastePercentage(0);
        setNotes('');
        setSearchTerm('');
      }
      setErrors({});
    }
  }, [isOpen, mode, item]);

  // Selected Ingredient details
  const selectedDef = useMemo(() => {
    return ingredientDefs.find((d) => d.id === selectedIngDefId);
  }, [ingredientDefs, selectedIngDefId]);

  const selectedIng = useMemo(() => {
    return ingredients.find(
      (i) => i.ingredientDefinitionId === selectedIngDefId || i.id === selectedIngDefId
    );
  }, [ingredients, selectedIngDefId]);

  // Filtered ingredients by search
  const filteredDefs = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return ingredientDefs;
    return ingredientDefs.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.code && d.code.toLowerCase().includes(q))
    );
  }, [ingredientDefs, searchTerm]);

  // When ingredient selection changes, auto-set base unit & cost
  const handleSelectDef = (defId: string) => {
    setSelectedIngDefId(defId);
    const def = ingredientDefs.find((d) => d.id === defId);
    const ing = ingredients.find(
      (i) => i.ingredientDefinitionId === defId || i.id === defId
    );

    if (def?.baseUnitCode) {
      setUnitCode((def.baseUnitCode as UnitCode) || 'kg');
    }
    if (ing?.wastePercentage && (wastePercentage === 0 || wastePercentage === '')) {
      setWastePercentage(ing.wastePercentage);
    }
  };

  // Cost calculations
  const unitCost = useMemo(() => {
    return selectedIng?.unitCost || item?.unitCost || 0;
  }, [selectedIng, item]);

  const numQuantity = typeof quantity === 'number' ? quantity : 0;
  const numWaste = typeof wastePercentage === 'number' ? wastePercentage : 0;

  const baseCost = useMemo(() => {
    return numQuantity * unitCost;
  }, [numQuantity, unitCost]);

  const wasteExtraCost = useMemo(() => {
    return baseCost * (numWaste / 100);
  }, [baseCost, numWaste]);

  const totalItemCost = useMemo(() => {
    return baseCost + wasteExtraCost;
  }, [baseCost, wasteExtraCost]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!selectedIngDefId) {
      errs.ingredient = 'Lütfen bir hammadde malzemesi seçin.';
    }

    // Duplicate check in create mode or when changing ingredient
    if (
      existingIngredientIds.includes(selectedIngDefId) &&
      (mode === 'create' || (item && item.ingredientDefinitionId !== selectedIngDefId))
    ) {
      errs.ingredient = 'Bu malzeme reçetede zaten mevcut. Lütfen mevcut satırı düzenleyin.';
    }

    if (quantity === '' || quantity <= 0) {
      errs.quantity = 'Miktar 0\'dan büyük bir değer olmalıdır.';
    }

    if (!unitCode) {
      errs.unitCode = 'Birim seçimi zorunludur.';
    }

    if (wastePercentage !== '' && (wastePercentage < 0 || wastePercentage > 100)) {
      errs.wastePercentage = 'Fire oranı %0 ile %100 arasında olmalıdır.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const resultItem: RecipeLineItemState = {
      id: item?.id || `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      ingredientDefinitionId: selectedIngDefId,
      ingredientName: selectedDef?.name || selectedIng?.name || 'Malzeme',
      quantity: Number(quantity),
      unitCode: unitCode,
      unitCost: unitCost,
      wastePercentage: Number(wastePercentage) || 0,
      notes: notes.trim(),
      displayOrder: item?.displayOrder,
    };

    onSave(resultItem);
    onClose();
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Yeni Malzeme Ekle' : 'Malzeme Satırını Düzenle'}
      subtitle="Reçete için hammadde seçimi, miktar, birim ve fire oranı"
      icon={Layers}
      widthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
          >
            <Save className="size-4" />
            <span>{mode === 'create' ? 'Satırı Ekle' : 'Güncelle'}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        {/* 1. Malzeme Seçimi & Arama */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Hammadde Malzemesi <span className="text-red-500">*</span>
          </label>

          {/* Arama Input */}
          <div className="relative">
            <input
              type="text"
              placeholder="Malzeme adı veya kodu ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Seçim Select Box */}
          <select
            value={selectedIngDefId}
            onChange={(e) => handleSelectDef(e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 cursor-pointer ${
              errors.ingredient
                ? 'border-red-300 ring-2 ring-red-100'
                : 'border-slate-200 focus:ring-emerald-500'
            }`}
          >
            <option value="">-- Malzeme Seçiniz --</option>
            {filteredDefs.map((def) => (
              <option key={def.id} value={def.id}>
                {def.name} {def.code ? `(${def.code})` : ''} - Birim: {def.baseUnitCode}
              </option>
            ))}
          </select>
          {errors.ingredient && <p className="text-xs text-red-500">{errors.ingredient}</p>}
        </div>

        {/* 2. Miktar & Birim */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Miktar <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="0.0001"
              step="any"
              placeholder="Örn: 0.25"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value === '' ? '' : Number(e.target.value))}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 ${
                errors.quantity
                  ? 'border-red-300 ring-2 ring-red-100'
                  : 'border-slate-200 focus:ring-emerald-500'
              }`}
            />
            {errors.quantity && <p className="text-xs text-red-500">{errors.quantity}</p>}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Ölçü Birimi <span className="text-red-500">*</span>
            </label>
            <select
              value={unitCode}
              onChange={(e) => setUnitCode(e.target.value as UnitCode)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
            {errors.unitCode && <p className="text-xs text-red-500">{errors.unitCode}</p>}
          </div>
        </div>

        {/* 3. Fire Oranı (% Fire) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Fire / Kayıp Oranı (%)
            </label>
            <span className="text-xs text-slate-500">
              Ayıklama, pişirme veya hazırlık kaybı
            </span>
          </div>
          <div className="relative">
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              placeholder="0"
              value={wastePercentage}
              onChange={(e) =>
                setWastePercentage(e.target.value === '' ? '' : Number(e.target.value))
              }
              className={`w-full pl-3.5 pr-8 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 ${
                errors.wastePercentage
                  ? 'border-red-300 ring-2 ring-red-100'
                  : 'border-slate-200 focus:ring-emerald-500'
              }`}
            />
            <Percent className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          </div>
          {errors.wastePercentage && (
            <p className="text-xs text-red-500">{errors.wastePercentage}</p>
          )}
        </div>

        {/* 4. Satır Notları */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Hazırlık / Malzeme Notu (Opsiyonel)
          </label>
          <input
            type="text"
            placeholder="Örn: İnce kıyılmış, oda sıcaklığında"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* 5. Anlık Satır Maliyet Önizlemesi */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Calculator className="size-4 text-emerald-600" />
            <span>Satır Maliyet Önizlemesi</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
            <div>
              <span>Birim Maliyet:</span>
              <strong className="block text-slate-900 font-mono">
                ₺{unitCost.toFixed(2)} / {unitCode}
              </strong>
            </div>

            <div>
              <span>Net Malzeme Maliyeti:</span>
              <strong className="block text-slate-900 font-mono">
                ₺{baseCost.toFixed(2)}
              </strong>
            </div>

            {numWaste > 0 && (
              <div className="col-span-2 text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 text-[11px]">
                <span>Fire İlavesi (+%{numWaste}): </span>
                <strong className="font-mono">₺{wasteExtraCost.toFixed(2)}</strong>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
            <span className="font-bold text-slate-800">Toplam Satır Maliyeti:</span>
            <strong className="text-emerald-700 font-mono font-extrabold text-base">
              ₺{totalItemCost.toFixed(2)}
            </strong>
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default RecipeItemDrawer;
