import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useMemo } from 'react';
import {
  GitBranch,
  Search,
  Scale,
  Calculator,
  AlertCircle,
  Save,
  X,
  Layers,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import { recipeService, type RecipeDto } from '../../../api/services/product/recipeService';

export interface RecipeSubRecipeLineState {
  id: string;
  subRecipeId: string;
  subRecipeName?: string;
  quantity: number;
  unitCode: string;
  costPerPortion: number;
  notes?: string;
  displayOrder?: number;
}

export interface RecipeSubRecipeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  subRecipe?: RecipeSubRecipeLineState | null;
  currentRecipeId?: string;
  availableRecipes: RecipeDto[];
  existingSubRecipeIds?: string[];
  onSave: (savedSubRecipe: RecipeSubRecipeLineState) => void;
}

export const RecipeSubRecipeDrawer: React.FC<RecipeSubRecipeDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  subRecipe,
  currentRecipeId,
  availableRecipes,
  existingSubRecipeIds = [],
  onSave,
}) => {
  const { l } = useLocalization();
  const [selectedSubRecId, setSelectedSubRecId] = useState<string>('');
  const [quantity, setQuantity] = useState<number | ''>(1);
  const [notes, setNotes] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resolvedCostPerPortion, setResolvedCostPerPortion] = useState<number | null>(null);
  const [isCostLoading, setIsCostLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (mode === 'edit' && subRecipe) {
        setSelectedSubRecId(subRecipe.subRecipeId || '');
        setQuantity(subRecipe.quantity ?? 1);
        setNotes(subRecipe.notes || '');
        setSearchTerm('');
      } else {
        setSelectedSubRecId('');
        setQuantity(1);
        setNotes('');
        setSearchTerm('');
      }
      setErrors({});
    }
  }, [isOpen, mode, subRecipe]);

  // Exclude current recipe to prevent self-reference
  const validRecipes = useMemo(() => {
    return availableRecipes.filter((r) => r.id !== currentRecipeId);
  }, [availableRecipes, currentRecipeId]);

  // Filtered sub-recipes by search
  const filteredRecipes = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return validRecipes;
    return validRecipes.filter(
      (r) =>
        (r.name && r.name.toLowerCase().includes(q)) ||
        (r.outputProductName && r.outputProductName.toLowerCase().includes(q)) ||
        (r.description && r.description.toLowerCase().includes(q))
    );
  }, [validRecipes, searchTerm]);

  // Selected sub-recipe details
  const selectedRec = useMemo(() => {
    return availableRecipes.find((r) => r.id === selectedSubRecId);
  }, [availableRecipes, selectedSubRecId]);

  useEffect(() => {
    if (!isOpen || !selectedSubRecId) {
      setResolvedCostPerPortion(null);
      setIsCostLoading(false);
      return;
    }

    let cancelled = false;
    setResolvedCostPerPortion(null);
    setIsCostLoading(true);
    recipeService.calculateCost(selectedSubRecId)
      .then((cost) => {
        if (!cancelled) setResolvedCostPerPortion(cost.costPerPortion);
      })
      .catch(() => {
        // Liste DTO'sundaki son bilinen maliyet önizleme için kullanılmaya devam eder.
      })
      .finally(() => {
        if (!cancelled) setIsCostLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedSubRecId]);

  const costPerPortion = useMemo(() => {
    return resolvedCostPerPortion ?? selectedRec?.costPerPortion ?? subRecipe?.costPerPortion ?? 0;
  }, [resolvedCostPerPortion, selectedRec, subRecipe]);

  const numQuantity = typeof quantity === 'number' ? quantity : 0;
  const totalCost = useMemo(() => {
    return numQuantity * costPerPortion;
  }, [numQuantity, costPerPortion]);

  const isCircularReference = useMemo(() => {
    if (!selectedRec || !currentRecipeId) return false;
    // Check if the selected sub-recipe itself uses currentRecipeId in its sub-recipes
    const nestedSubRecipeIds = (selectedRec.subRecipes || []).map((sr) => sr.subRecipeId);
    return nestedSubRecipeIds.includes(currentRecipeId) || selectedRec.id === currentRecipeId;
  }, [selectedRec, currentRecipeId]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!selectedSubRecId) {
      errs.subRecipe = 'Lütfen bir alt reçete seçin.';
    }

    if (isCircularReference) {
      errs.subRecipe = 'Döngüsel reçete bağımlılığı: Bu alt reçete doğrudan veya dolaylı olarak mevcut reçeteyi içeriyor.';
    }

    // Duplicate check
    if (
      existingSubRecipeIds.includes(selectedSubRecId) &&
      (mode === 'create' || (subRecipe && subRecipe.subRecipeId !== selectedSubRecId))
    ) {
      errs.subRecipe = 'Bu alt reçete zaten eklenmiş. Lütfen mevcut satırı düzenleyin.';
    }

    if (quantity === '' || quantity <= 0) {
      errs.quantity = 'Porsiyon miktarı 0\'dan büyük bir değer olmalıdır.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const resultSubRecipe: RecipeSubRecipeLineState = {
      id: subRecipe?.id || `sub-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      subRecipeId: selectedSubRecId,
      subRecipeName: selectedRec?.name || selectedRec?.outputProductName || 'Alt Reçete',
      quantity: Number(quantity),
      unitCode: 'Porsiyon',
      costPerPortion: costPerPortion,
      notes: notes.trim(),
      displayOrder: subRecipe?.displayOrder,
    };

    onSave(resultSubRecipe);
    onClose();
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={mode === 'create' ? 'Yeni Alt Reçete Ekle' : 'Alt Reçete Satırını Düzenle'}
      subtitle={l('LinkSauceBunchMarinadeOrIntermediateRecipe', 'Sos, demet, marinasyon veya ara üretim reçetesi bağlama')}
      icon={GitBranch}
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
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 transition-all shadow-md shadow-indigo-600/20 cursor-pointer"
          >
            <Save className="size-4" />
            <span>{mode === 'create' ? 'Alt Reçeteyi Ekle' : 'Güncelle'}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        {/* 1. Alt Reçete Seçimi */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Alt Reçete Seçimi <span className="text-red-500">*</span>
          </label>

          {/* Arama Input */}
          <div className="relative">
            <input
              type="text"
              placeholder={l('SearchSubRecipeName', 'Alt reçete adı ara...')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            value={selectedSubRecId}
            onChange={(e) => setSelectedSubRecId(e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 cursor-pointer ${
              errors.subRecipe
                ? 'border-red-300 ring-2 ring-red-100'
                : 'border-slate-200 focus:ring-indigo-500'
            }`}
          >
            <option value="">{l('ChooseSubRecipe', '-- Alt Reçete Seçiniz --')}</option>
            {filteredRecipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name || r.outputProductName} - Porsiyon Maliyeti: ₺{(r.costPerPortion || 0).toFixed(2)}
              </option>
            ))}
          </select>
          {errors.subRecipe && <p className="text-xs text-red-500">{errors.subRecipe}</p>}
        </div>

        {/* 2. Porsiyon Miktarı */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Tüketim Miktarı (Porsiyon) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min="0.001"
              step="any"
              placeholder={l('ExampleOneOrHalf', 'Örn: 1 veya 0.5')}
              value={quantity}
              onChange={(e) =>
                setQuantity(e.target.value === '' ? '' : Number(e.target.value))
              }
              className={`w-full pl-3.5 pr-24 py-2.5 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 ${
                errors.quantity
                  ? 'border-red-300 ring-2 ring-red-100'
                  : 'border-slate-200 focus:ring-indigo-500'
              }`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              Porsiyon
            </span>
          </div>
          {errors.quantity && <p className="text-xs text-red-500">{errors.quantity}</p>}
        </div>

        {/* 3. Satır Notları */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Alt Reçete Notu (Opsiyonel)
          </label>
          <input
            type="text"
            placeholder={l('ExamplePrepInstruction', 'Örn: Servisten önce ısıtılarak eklenir')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* 4. Anlık Alt Reçete Maliyet Önizlemesi */}
        <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/50 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
            <Calculator className="size-4 text-indigo-600" />
            <span>{l('SubRecipeCostPreview', 'Alt Reçete Maliyet Önizlemesi')}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
            <div>
              <span>Porsiyon Maliyeti:</span>
              <strong className="block text-slate-900 font-mono">
                {isCostLoading ? 'Hesaplanıyor...' : `₺${costPerPortion.toFixed(2)}`}
              </strong>
            </div>

            <div>
              <span>{l('ConsumedQuantity', 'Tüketilen Miktar:')}</span>
              <strong className="block text-slate-900 font-mono">
                {numQuantity} Porsiyon
              </strong>
            </div>
          </div>

          <div className="pt-2 border-t border-indigo-200/60 flex items-center justify-between text-sm">
            <span className="font-bold text-indigo-950">{l('TotalLineContribution', 'Toplam Satır Katkısı:')}</span>
            <strong className="text-indigo-700 font-mono font-extrabold text-base">
              ₺{totalCost.toFixed(2)}
            </strong>
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default RecipeSubRecipeDrawer;
