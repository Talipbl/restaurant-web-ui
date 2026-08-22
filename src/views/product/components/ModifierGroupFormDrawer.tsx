import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Save,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  Info,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Scale,
  CheckCircle2,
  XCircle,
  Building2,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import { Select } from '../../../components/common/Select';
import {
  modifierGroupService,
  type ModifierGroupDto,
  type CreateOrUpdateModifierGroupDto,
  type CreateOrUpdateModifierOptionDto,
  type CreateOrUpdateModifierIngredientDeltaDto,
} from '../../../api/services/product/modifierGroupService';
import { ingredientService, type IngredientDefinitionLookupDto } from '../../../api/services';
import { ModifierSelectionType } from '../../../api/models/commerce';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useLocalization, usePermission } from '../../../context/AbpContext';
import ModifierOptionBranchSettingsModal from './ModifierOptionBranchSettingsModal';

interface Props {
  isOpen: boolean;
  group: ModifierGroupDto | null;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSuccess: (savedGroup: ModifierGroupDto) => void;
  onError: (message: string) => void;
}

interface OptionFormState {
  tempId: string;
  id?: string | null;
  name: string;
  displayOrder: number;
  ingredientDeltas: CreateOrUpdateModifierIngredientDeltaDto[];
  isExpanded?: boolean;
}

export const ModifierGroupFormDrawer: React.FC<Props> = ({
  isOpen,
  group,
  mode,
  onClose,
  onSuccess,
  onError,
}) => {
  const { l } = useLocalization();
  const { isGranted } = usePermission();

  const canCreate = isGranted('Product.Products.Create');
  const canUpdate = isGranted('Product.Products.Update');
  const canEdit = mode === 'create' ? canCreate : canUpdate;

  // Form Basic Fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [selectionType, setSelectionType] = useState<ModifierSelectionType>(ModifierSelectionType.Single);
  const [isRequired, setIsRequired] = useState(false);
  const [displayOrder, setDisplayOrder] = useState<number>(1);

  // Options State (Full-replace list)
  const [options, setOptions] = useState<OptionFormState[]>([]);
  const [selectedOptionForBranchSettings, setSelectedOptionForBranchSettings] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Ingredient Lookups for Deltas
  const [ingredients, setIngredients] = useState<IngredientDefinitionLookupDto[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(false);

  // Loading & Validation
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load Ingredient definitions lookup
  const loadIngredients = useCallback(async () => {
    setLoadingIngredients(true);
    try {
      const data = await ingredientService.getIngredientDefinitionsLookup();
      setIngredients(data || []);
    } catch {
      setIngredients([]);
    } finally {
      setLoadingIngredients(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadIngredients();
    }
  }, [isOpen, loadIngredients]);

  // Initialize or reset form when drawer opens or group changes
  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      if (mode === 'edit' && group) {
        setName(group.name || '');
        setCode(group.code || '');
        setSelectionType(group.selectionType ?? ModifierSelectionType.Single);
        setIsRequired(Boolean(group.isRequired));
        setDisplayOrder(group.displayOrder ?? 1);

        const mappedOptions: OptionFormState[] = (group.options || []).map((opt, idx) => ({
          tempId: `opt-${opt.id || idx}-${Date.now()}`,
          id: opt.id,
          name: opt.name,
          displayOrder: opt.displayOrder ?? idx + 1,
          isExpanded: true,
          ingredientDeltas: (opt.ingredientDeltas || []).map((d) => ({
            ingredientDefinitionId: d.ingredientDefinitionId,
            deltaQuantity: d.deltaQuantity,
            unitCode: d.unitCode,
          })),
        }));
        setOptions(mappedOptions.sort((a, b) => a.displayOrder - b.displayOrder));
      } else {
        // Default create state
        setName('');
        setCode('');
        setSelectionType(ModifierSelectionType.Single);
        setIsRequired(false);
        setDisplayOrder(1);
        setOptions([
          {
            tempId: `opt-init-${Date.now()}`,
            name: '',
            displayOrder: 1,
            ingredientDeltas: [],
            isExpanded: true,
          },
        ]);
      }
    }
  }, [isOpen, mode, group]);

  // Options list manipulation handlers
  const handleAddOption = () => {
    const nextOrder = options.length > 0 ? Math.max(...options.map((o) => o.displayOrder)) + 1 : 1;
    setOptions((prev) => [
      ...prev,
      {
        tempId: `opt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: '',
        displayOrder: nextOrder,
        ingredientDeltas: [],
        isExpanded: true,
      },
    ]);
  };

  const handleRemoveOption = (tempId: string) => {
    setOptions((prev) => prev.filter((o) => o.tempId !== tempId));
  };

  const handleMoveOption = (index: number, direction: 'up' | 'down') => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === options.length - 1)) {
      return;
    }
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const newOptions = [...options];
    const temp = newOptions[index];
    newOptions[index] = newOptions[targetIndex];
    newOptions[targetIndex] = temp;

    // Recalculate displayOrder sequentially
    const reordered = newOptions.map((opt, idx) => ({
      ...opt,
      displayOrder: idx + 1,
    }));
    setOptions(reordered);
  };

  const handleOptionNameChange = (tempId: string, value: string) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.tempId === tempId ? { ...opt, name: value } : opt))
    );
  };

  const handleToggleOptionExpand = (tempId: string) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.tempId === tempId ? { ...opt, isExpanded: !opt.isExpanded } : opt))
    );
  };

  // Ingredient delta manipulation handlers
  const handleAddIngredientDelta = (optionTempId: string) => {
    const defaultIngredient = ingredients[0];
    const defaultUnit = defaultIngredient?.baseUnitCode || 'adet';

    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.tempId !== optionTempId) return opt;
        return {
          ...opt,
          ingredientDeltas: [
            ...opt.ingredientDeltas,
            {
              ingredientDefinitionId: defaultIngredient ? defaultIngredient.id : '',
              deltaQuantity: 1,
              unitCode: defaultUnit,
            },
          ],
        };
      })
    );
  };

  const handleRemoveIngredientDelta = (optionTempId: string, deltaIndex: number) => {
    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.tempId !== optionTempId) return opt;
        const newDeltas = [...opt.ingredientDeltas];
        newDeltas.splice(deltaIndex, 1);
        return { ...opt, ingredientDeltas: newDeltas };
      })
    );
  };

  const handleIngredientChange = (
    optionTempId: string,
    deltaIndex: number,
    ingredientId: string
  ) => {
    const selectedIng = ingredients.find((i) => i.id === ingredientId);
    const defaultUnit = selectedIng?.baseUnitCode || 'adet';

    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.tempId !== optionTempId) return opt;
        const newDeltas = [...opt.ingredientDeltas];
        newDeltas[deltaIndex] = {
          ...newDeltas[deltaIndex],
          ingredientDefinitionId: ingredientId,
          unitCode: defaultUnit,
        };
        return { ...opt, ingredientDeltas: newDeltas };
      })
    );
  };

  const handleDeltaQuantityChange = (
    optionTempId: string,
    deltaIndex: number,
    quantity: number
  ) => {
    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.tempId !== optionTempId) return opt;
        const newDeltas = [...opt.ingredientDeltas];
        newDeltas[deltaIndex] = {
          ...newDeltas[deltaIndex],
          deltaQuantity: quantity,
        };
        return { ...opt, ingredientDeltas: newDeltas };
      })
    );
  };

  const handleDeltaUnitChange = (
    optionTempId: string,
    deltaIndex: number,
    unitCode: string
  ) => {
    setOptions((prev) =>
      prev.map((opt) => {
        if (opt.tempId !== optionTempId) return opt;
        const newDeltas = [...opt.ingredientDeltas];
        newDeltas[deltaIndex] = {
          ...newDeltas[deltaIndex],
          unitCode,
        };
        return { ...opt, ingredientDeltas: newDeltas };
      })
    );
  };

  // Helper to get compatible units for a chosen ingredient definition
  const getCompatibleUnits = (ingredientDefinitionId: string): string[] => {
    const ing = ingredients.find((i) => i.id === ingredientDefinitionId);
    if (!ing) return ['adet', 'kg', 'gr', 'lt', 'ml', 'porsiyon'];
    const units = [ing.baseUnitCode, ...(ing.recipeUnitCodes || [])].filter(Boolean);
    return Array.from(new Set(units));
  };

  // POS Effect Explanation Helper
  const posExplanation = useMemo(() => {
    const isSingle = selectionType === ModifierSelectionType.Single;
    if (isRequired) {
      return isSingle
        ? 'Zorunlu Tekli Seçim: POS ekranında sipariş sepete eklenirken müşterinin tam 1 seçenek belirlemesi zorunludur.'
        : 'Zorunlu Çoklu Seçim: POS ekranında sipariş eklenirken en az 1 veya birden fazla seçenek seçilebilir.';
    }
    return isSingle
      ? 'İsteğe Bağlı Tekli Seçim: Müşteri dilerse en fazla 1 seçenek belirleyebilir ya da seçimsiz devam edebilir.'
      : 'İsteğe Bağlı Çoklu Seçim: Müşteri dilerse birden fazla opsiyonu serbestçe ekleyebilir/çıkarabilir.';
  }, [selectionType, isRequired]);

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    setFormError(null);

    // Client-side validations
    if (!name.trim()) {
      setFormError('Modifier grup adı zorunludur.');
      return;
    }

    if (!code.trim()) {
      setFormError('Modifier grup kodu zorunludur.');
      return;
    }

    const trimmedOptions = options.map((opt, idx) => ({
      id: opt.id,
      name: opt.name.trim(),
      displayOrder: idx + 1,
      ingredientDeltas: opt.ingredientDeltas.filter((d) => Boolean(d.ingredientDefinitionId)),
    }));

    if (trimmedOptions.length === 0) {
      setFormError('En az bir modifier seçeneği eklemelisiniz.');
      return;
    }

    for (let i = 0; i < trimmedOptions.length; i++) {
      const opt = trimmedOptions[i];
      if (!opt.name) {
        setFormError(`${i + 1}. seçeneğin adı boş bırakılamaz.`);
        return;
      }
      for (let j = 0; j < (opt.ingredientDeltas || []).length; j++) {
        const delta = opt.ingredientDeltas![j];
        if (delta.deltaQuantity === 0 || isNaN(delta.deltaQuantity)) {
          setFormError(`"${opt.name}" seçeneğindeki malzeme stok delta miktarı 0 olamaz.`);
          return;
        }
      }
    }

    const payload: CreateOrUpdateModifierGroupDto = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      isRequired,
      selectionType,
      displayOrder: Number(displayOrder) || 1,
      options: trimmedOptions.map((opt) => ({
        id: opt.id ?? null,
        name: opt.name,
        displayOrder: opt.displayOrder,
        ingredientDeltas: (opt.ingredientDeltas || []).map((d) => ({
          ingredientDefinitionId: d.ingredientDefinitionId,
          deltaQuantity: Number(d.deltaQuantity),
          unitCode: d.unitCode,
        })),
      })),
    };

    setSaving(true);
    try {
      let result: ModifierGroupDto;
      if (mode === 'edit' && group) {
        result = await modifierGroupService.update(group.id, payload);
      } else {
        result = await modifierGroupService.create(payload);
      }
      onSuccess(result);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Modifier grubu kaydedilemedi.');
      setFormError(parsed.message);
      onError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={mode === 'create' ? 'Yeni Modifier Grubu Oluştur' : `Modifier Grubu Düzenle: ${group?.name || ''}`}
        subtitle={l('DefineGroupAndStockOptionsForPosModifiers', 'POS ürün özelleştirmeleri için grup ve malzeme stok etkili seçenekleri tanımlayın.')}
        icon={Layers}
        placement="right"
        widthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn btn-secondary text-xs"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !canEdit}
            className="btn btn-primary text-xs"
          >
            <Save size={14} />
            <span>{saving ? 'Kaydediliyor...' : mode === 'create' ? 'Grubu Oluştur' : 'Değişiklikleri Kaydet'}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Error Alert Box */}
        {formError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
            <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-bold">{l('RecordError', 'Kayıt Hatası')}</p>
              <p className="mt-0.5 text-rose-700">{formError}</p>
            </div>
          </div>
        )}

        {/* 1. SECTION: Group Basic Details */}
        <div className="space-y-4">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
            <Layers size={14} className="text-emerald-600" />
            <span>Grup Temel Bilgileri</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Grup Adı *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={l('ExampleModifierGroupName', 'Örn: Burger Sosları, İçecek Boyutu')}
                disabled={!canEdit}
                className="form-input text-xs w-full font-medium"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Grup Kodu *
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder={l('ExampleModifierCodes', 'Örn: MOD-SAUCE, MOD-SIZE')}
                disabled={!canEdit}
                className="form-input text-xs w-full font-mono font-medium uppercase"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Seçim Tipi *
              </label>
              <Select
                value={String(selectionType)}
                onChange={(val) => setSelectionType(Number(val) as ModifierSelectionType)}
                disabled={!canEdit}
                options={[
                  { value: String(ModifierSelectionType.Single), label: l('SingleSelectMin1', 'Tekli Seçim (Single = 1)') },
                  { value: String(ModifierSelectionType.Multi), label: l('MultiSelectMin2', 'Çoklu Seçim (Multi = 2)') },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Görüntüleme Sırası
              </label>
              <input
                type="number"
                min="0"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                disabled={!canEdit}
                className="form-input text-xs w-full"
              />
            </div>
          </div>

          {/* Zorunluluk Toggle */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-900 block">{l('RequiredSelectionGroup', 'Zorunlu Seçim Grubu')}</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Müşteri bu gruptan seçim yapmadan ürünü sepete ekleyemez.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                disabled={!canEdit}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {/* POS Effect Overview Banner */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900">
            <Info size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{l('PosBehaviorAndImpact', 'POS Davranışı ve Etkisi')}</p>
              <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">{posExplanation}</p>
            </div>
          </div>
        </div>

        {/* 2. SECTION: Options List (Full Replace) */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} className="text-emerald-600" />
                <span>Modifier Seçenekleri ({options.length})</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Seçenekleri yukarı/aşağı sıralayabilir, reçete/malzeme stok tüketim deltasını belirleyebilirsiniz.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={handleAddOption}
                className="btn btn-secondary text-xs py-1.5 px-3"
              >
                <Plus size={13} />
                <span>{l('AddOption', 'Seçenek Ekle')}</span>
              </button>
            )}
          </div>

          {options.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed rounded-xl bg-slate-50 flex flex-col items-center gap-2">
              <Layers size={20} className="text-slate-400" />
              <p>{l('NoOptionAddedUseButtonAbove', 'Henüz seçenek eklenmedi. Yukarıdaki butonu kullanarak ekleyin.')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {options.map((opt, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === options.length - 1;

                return (
                  <div
                    key={opt.tempId}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3"
                  >
                    {/* Option Header Row */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleOptionExpand(opt.tempId)}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded transition-colors cursor-pointer"
                        title={opt.isExpanded ? 'Detayları Gizle' : 'Detayları Göster'}
                      >
                        {opt.isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>

                      <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </div>

                      <div className="flex-1">
                        <input
                          type="text"
                          value={opt.name}
                          onChange={(e) => handleOptionNameChange(opt.tempId, e.target.value)}
                          placeholder={l('OptionNamePlaceholder', 'Seçenek Adı (Örn: Ketçap, Büyük Boy, Ekstra Peynir)')}
                          disabled={!canEdit}
                          className="form-input text-xs w-full font-semibold text-slate-900"
                        />
                      </div>

                      {/* Branch Settings Button (if option exists in backend) */}
                      {opt.id && canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedOptionForBranchSettings({
                              id: opt.id!,
                              name: opt.name || 'Seçenek',
                            })
                          }
                          className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                          title={l('BranchSalesAndExtraFeeSettings', 'Şube Satış & Ek Ücret Ayarları')}
                        >
                          <Building2 size={13} />
                          <span className="hidden sm:inline">{l('BranchSettings', 'Şube Ayarları')}</span>
                        </button>
                      )}

                      {/* Reorder Buttons */}
                      {canEdit && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveOption(idx, 'up')}
                            disabled={isFirst}
                            className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded hover:bg-slate-100 cursor-pointer"
                            title={l('MoveUp', 'Yukarı Taşı')}
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveOption(idx, 'down')}
                            disabled={isLast}
                            className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 rounded hover:bg-slate-100 cursor-pointer"
                            title={l('MoveDown', 'Aşağı Taşı')}
                          >
                            <ArrowDown size={14} />
                          </button>
                        </div>
                      )}

                      {/* Delete Option */}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(opt.tempId)}
                          disabled={options.length <= 1}
                          className="p-1.5 text-rose-500 hover:text-rose-700 disabled:opacity-30 rounded hover:bg-rose-50 ml-1 cursor-pointer"
                          title={l('DeleteOption', 'Seçeneği Sil')}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {/* Expandable Stock Impact Sub-Panel */}
                    {opt.isExpanded && (
                      <div className="mt-2 pt-2.5 border-t border-slate-100 pl-8 pr-1 space-y-2.5 bg-slate-50/50 p-3 rounded-lg">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                            <Scale size={13} className="text-emerald-600" />
                            <span>{l('IngredientStockConsumptionImpact', 'Hammadde Stok Tüketim Etkisi (Deltalar)')}</span>
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleAddIngredientDelta(opt.tempId)}
                              className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={12} />
                              <span>Malzeme Etkisi Ekle</span>
                            </button>
                          )}
                        </div>

                        {opt.ingredientDeltas.length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">
                            Bu seçenek seçildiğinde ek bir hammadde stok düşüşü/artışı gerçekleşmez (Salt seçenek).
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {opt.ingredientDeltas.map((delta, dIdx) => {
                              const isPositive = delta.deltaQuantity > 0;
                              const isNegative = delta.deltaQuantity < 0;
                              const compatibleUnits = getCompatibleUnits(delta.ingredientDefinitionId);

                              return (
                                <div
                                  key={`delta-${dIdx}`}
                                  className="flex items-center gap-2 text-xs bg-white p-2 rounded-lg border border-slate-200 flex-wrap sm:flex-nowrap"
                                >
                                  {/* Ingredient Selector */}
                                  <div className="flex-1 min-w-[140px]">
                                    <select
                                      value={delta.ingredientDefinitionId}
                                      onChange={(e) =>
                                        handleIngredientChange(opt.tempId, dIdx, e.target.value)
                                      }
                                      disabled={!canEdit || loadingIngredients}
                                      className="form-select text-xs w-full py-1"
                                    >
                                      <option value="">{l('SelectIngredient', 'Hammadde seçin')}</option>
                                      {ingredients.map((ing) => (
                                        <option key={ing.id} value={ing.id}>
                                          {ing.name} ({ing.code || ing.baseUnitCode})
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  {/* Delta Quantity */}
                                  <div className="w-24">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={delta.deltaQuantity}
                                      onChange={(e) =>
                                        handleDeltaQuantityChange(
                                          opt.tempId,
                                          dIdx,
                                          parseFloat(e.target.value) || 0
                                        )
                                      }
                                      disabled={!canEdit}
                                      placeholder="± Miktar"
                                      className={`form-input text-xs w-full py-1 font-bold ${
                                        isPositive
                                          ? 'text-emerald-700 bg-emerald-50/50'
                                          : isNegative
                                          ? 'text-amber-700 bg-amber-50/50'
                                          : 'text-slate-700'
                                      }`}
                                    />
                                  </div>

                                  {/* Unit Selector */}
                                  <div className="w-24">
                                    <select
                                      value={delta.unitCode}
                                      onChange={(e) =>
                                        handleDeltaUnitChange(opt.tempId, dIdx, e.target.value)
                                      }
                                      disabled={!canEdit}
                                      className="form-select text-xs w-full py-1"
                                    >
                                      {compatibleUnits.map((u) => (
                                        <option key={u} value={u}>
                                          {u}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  {/* Visual Badge: Positive = Ekle, Negative = Azalt */}
                                  <div className="shrink-0 min-w-[70px] text-center">
                                    {isPositive && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        <TrendingUp size={11} />
                                        <span>Ekle</span>
                                      </span>
                                    )}
                                    {isNegative && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                        <TrendingDown size={11} />
                                        <span>Azalt</span>
                                      </span>
                                    )}
                                    {delta.deltaQuantity === 0 && (
                                      <span className="text-[10px] text-slate-400 font-semibold">
                                        0 (Etkisiz)
                                      </span>
                                    )}
                                  </div>

                                  {/* Delete Delta */}
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveIngredientDelta(opt.tempId, dIdx)}
                                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                      title={l('RemoveMaterialEffect', 'Malzeme etkisini kaldır')}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </Drawer>

    {/* Modifier Option Branch Settings Modal */}
    <ModifierOptionBranchSettingsModal
      isOpen={Boolean(selectedOptionForBranchSettings)}
      option={selectedOptionForBranchSettings}
      groupName={name || group?.name || 'Modifier Grubu'}
      onClose={() => setSelectedOptionForBranchSettings(null)}
    />
  </>
  );
};

export default ModifierGroupFormDrawer;
