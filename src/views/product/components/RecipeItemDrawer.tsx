import { useLocalization } from '../../../context/AbpContext';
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
import { UnitSelect } from '../../../components/common/UnitSelect';
import { UNIT_OPTIONS, type UnitCode, getUnitLabel } from '../../../constants/units';
import type { IngredientDefinitionLookupDto, IngredientDto } from '../../../api/services/inventory/ingredientService';
import { calculateRecipeLineTotal, getRecipeUnitCost } from '../../../utils/recipeCost';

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
  const { l } = useLocalization();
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

  // Strictly compute compatible units defined for this selected ingredient
  const compatibleUnits = useMemo(() => {
    if (!selectedIngDefId) return [];
    const unitsSet = new Set<string>();

    if (selectedDef?.baseUnitCode) {
      unitsSet.add(selectedDef.baseUnitCode);
    }
    if (selectedIng?.baseUnitCode) {
      unitsSet.add(selectedIng.baseUnitCode);
    }
    if (Array.isArray(selectedDef?.recipeUnitCodes)) {
      selectedDef.recipeUnitCodes.forEach((u) => u && unitsSet.add(u));
    }
    if (Array.isArray(selectedIng?.unitConversions)) {
      selectedIng.unitConversions.forEach((c) => {
        if (c.isActive !== false && c.isForRecipe !== false) {
          if (c.unitCode) unitsSet.add(c.unitCode);
          if (c.fromUnitCode) unitsSet.add(c.fromUnitCode);
          if (c.toUnitCode) unitsSet.add(c.toUnitCode);
        }
      });
    }

    const arr = Array.from(unitsSet).filter(Boolean);
    if (arr.length === 0 && (selectedDef || selectedIng)) {
      const base = selectedDef?.baseUnitCode || selectedIng?.baseUnitCode;
      if (base) arr.push(base);
    }
    return arr;
  }, [selectedIngDefId, selectedDef, selectedIng]);

  const unitOptions = useMemo(() => {
    if (!selectedIngDefId) return [];
    if (compatibleUnits.length > 0) {
      return compatibleUnits.map((u) => ({
        value: u,
        label: getUnitLabel(u),
      }));
    }
    return [];
  }, [selectedIngDefId, compatibleUnits]);

  // When ingredient selection changes, auto-set base unit & cost
  const handleSelectDef = (defId: string) => {
    setSelectedIngDefId(defId);
    const def = ingredientDefs.find((d) => d.id === defId);
    const ing = ingredients.find(
      (i) => i.ingredientDefinitionId === defId || i.id === defId
    );

    const firstUnit =
      def?.baseUnitCode ||
      ing?.baseUnitCode ||
      (def?.recipeUnitCodes && def.recipeUnitCodes[0]) ||
      '';

    if (firstUnit) {
      setUnitCode(firstUnit as UnitCode);
    }
    if (ing?.wastePercentage && (wastePercentage === 0 || wastePercentage === '')) {
      setWastePercentage(ing.wastePercentage);
    }
  };

  // Ensure current unitCode matches compatible units when an ingredient is chosen
  useEffect(() => {
    if (selectedIngDefId && compatibleUnits.length > 0) {
      const match = compatibleUnits.some(
        (u) => u.toLowerCase() === unitCode.toLowerCase()
      );
      if (!match) {
        setUnitCode(compatibleUnits[0] as UnitCode);
      }
    }
  }, [selectedIngDefId, compatibleUnits, unitCode]);

  // Cost calculations
  const unitCost = useMemo(() => {
    if (!selectedIng) return item?.unitCost || 0;
    return getRecipeUnitCost(
      selectedIng.unitCost,
      String(selectedIng.baseUnitCode),
      unitCode,
      selectedIng.unitConversions
    );
  }, [selectedIng, item, unitCode]);

  const numQuantity = typeof quantity === 'number' ? quantity : 0;
  const numWaste = typeof wastePercentage === 'number' ? wastePercentage : 0;

  const baseCost = useMemo(() => numQuantity * unitCost, [numQuantity, unitCost]);

  const totalItemCost = useMemo(() => {
    return calculateRecipeLineTotal(numQuantity, unitCost, numWaste);
  }, [numQuantity, unitCost, numWaste]);

  const wasteExtraCost = useMemo(
    () => totalItemCost - baseCost,
    [totalItemCost, baseCost]
  );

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
    } else if (
      compatibleUnits.length > 0 &&
      !compatibleUnits.some((u) => u.toLowerCase() === unitCode.toLowerCase())
    ) {
      errs.unitCode = `Seçilen '${unitCode}' birimi bu malzeme için tanımlı reçete birimleri arasında değil.`;
    }

    if (wastePercentage !== '' && (wastePercentage < 0 || wastePercentage >= 100)) {
      errs.wastePercentage = 'Fire oranı %0 (dahil) ile %100 (hariç) arasında olmalıdır.';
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
      subtitle={l('SelectIngredientQuantityUnitAndWasteRate', 'Reçete için hammadde seçimi, miktar, birim ve fire oranı')}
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
              placeholder={l('SearchByMaterialNameOrCode', 'Malzeme adı veya kodu ara...')}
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
            <option value="">{l('ChooseMaterial', '-- Malzeme Seçiniz --')}</option>
            {filteredDefs.map((def) => (
              <option key={def.id} value={def.id}>
                {def.name} {def.code ? `(${def.code})` : ''} - Birim: {getUnitLabel(def.baseUnitCode)}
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
              placeholder={l('ExampleQuarter', 'Örn: 0.25')}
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
            <label htmlFor="recipe-item-unit-select" className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Ölçü Birimi <span className="text-red-500">*</span>
            </label>
            <UnitSelect
              id="recipe-item-unit-select"
              aria-label={l('MeasurementUnit', 'Ölçü Birimi')}
              value={unitCode}
              onChange={(val) => setUnitCode(val as UnitCode)}
              options={unitOptions}
              disabled={!selectedIngDefId}
              placeholder={!selectedIngDefId ? 'Önce malzeme seçiniz...' : 'Birim seçiniz...'}
              error={errors.unitCode}
            />
            {selectedIngDefId && compatibleUnits.length > 0 && (
              <p className="text-[11px] text-slate-500 font-medium">
                Tanımlı reçete birimleri: {compatibleUnits.map((u) => getUnitLabel(u)).join(', ')}
              </p>
            )}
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
            placeholder={l('ExamplePrepNote', 'Örn: İnce kıyılmış, oda sıcaklığında')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* 5. Anlık Satır Maliyet Önizlemesi */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Calculator className="size-4 text-emerald-600" />
            <span>{l('LineCostPreview', 'Satır Maliyet Önizlemesi')}</span>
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
            <span className="font-bold text-slate-800">{l('TotalLineCost', 'Toplam Satır Maliyeti:')}</span>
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
