import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Search,
  Check,
  X,
  Package,
  FileText,
  Building2,
  Sparkles,
  Info,
} from 'lucide-react';
import { Drawer } from '../../../components/common/Drawer';
import FormField from '../../../components/common/FormField';
import {
  stockCountService,
  ingredientService,
  StockCountType,
  type IngredientLookupDto,
  type StockCountDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface NewStockCountDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCount: StockCountDto) => void;
}

export const NewStockCountDrawer: React.FC<NewStockCountDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const [countType, setCountType] = useState<StockCountType>(StockCountType.Full);
  const [notes, setNotes] = useState('');
  const [ingredients, setIngredients] = useState<IngredientLookupDto[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(false);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCountType(StockCountType.Full);
      setNotes('');
      setSelectedIngredientIds([]);
      setSearchQuery('');
      setError(null);
      fetchIngredients();
    }
  }, [isOpen]);

  const fetchIngredients = async () => {
    setLoadingIngredients(true);
    try {
      const data = await ingredientService.getLookup();
      setIngredients(data || []);
    } catch {
      setIngredients([]);
    } finally {
      setLoadingIngredients(false);
    }
  };

  const filteredIngredients = ingredients.filter(
    (i) =>
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (i.code && i.code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleToggleIngredient = (id: string) => {
    setSelectedIngredientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setError(null);
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredIngredients.map((i) => i.id);
    const combined = Array.from(new Set([...selectedIngredientIds, ...filteredIds]));
    setSelectedIngredientIds(combined);
    setError(null);
  };

  const handleClearSelection = () => {
    setSelectedIngredientIds([]);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (countType === StockCountType.Partial && selectedIngredientIds.length === 0) {
      setError('Kısmi sayım başlatabilmek için en az 1 hammadde seçmelisiniz.');
      return;
    }

    setSubmitting(true);
    try {
      const newCount = await stockCountService.create({
        isFullCount: countType === StockCountType.Full,
        notes: notes.trim() || undefined,
        ingredientIds: countType === StockCountType.Partial ? selectedIngredientIds : undefined,
      });

      onSuccess(newCount);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Stok sayımı taslağı oluşturulamadı.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('NewStockCountDraft', 'Yeni Stok Sayımı Taslağı')}
      subtitle={l('DefineScopeFirstThenLockStockInSeparateStep', 'Önce kapsamı belirleyin; sayımı ayrı bir adımda başlatarak teorik stokları sabitleyin.')}
      icon={ClipboardList}
      widthClass="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-4 w-full">
          <div className="text-xs text-slate-500 font-medium">
            {countType === StockCountType.Full ? (
              <span>{l('AllActiveBranchIngredientsIncluded', 'Tüm aktif şube hammaddeleri dahil edilir.')}</span>
            ) : (
              <span><strong>{selectedIngredientIds.length}</strong> hammadde seçildi.</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-all cursor-pointer"
              onClick={onClose}
              disabled={submitting}
            >
              İptal
            </button>
            <button
              type="button"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              onClick={() => handleSubmit()}
              disabled={submitting || (countType === StockCountType.Partial && selectedIngredientIds.length === 0)}
            >
              {submitting ? 'Taslak Oluşturuluyor...' : 'Taslak Oluştur'}
            </button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3 shadow-2xs">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">{l('TransactionBlocked', 'İşlem Engellendi')}</span>
              <p className="text-xs text-rose-700 font-normal">{error}</p>
            </div>
          </div>
        )}

        {/* 1. Sayım Türü Seçimi */}
        <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3.5">
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            Sayım Kapsamı & Türü <span className="text-rose-500">*</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Tam Sayım Kartı */}
            <div
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                countType === StockCountType.Full
                  ? 'bg-emerald-50/70 border-emerald-500 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
              onClick={() => {
                setCountType(StockCountType.Full);
                setError(null);
              }}
            >
              <div className="flex items-start justify-between">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Layers size={18} />
                </div>
                {countType === StockCountType.Full && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    <Check size={13} />
                  </span>
                )}
              </div>
              <h4 className="font-bold text-sm text-slate-900 mt-2.5">{l('FullStockCount', 'Tam Stok Sayımı')}</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Şubedeki tüm aktif hammadde kalemleri sayım listesine otomatik dahil edilir.
              </p>
            </div>

            {/* Kısmi Sayım Kartı */}
            <div
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                countType === StockCountType.Partial
                  ? 'bg-emerald-50/70 border-emerald-500 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
              onClick={() => {
                setCountType(StockCountType.Partial);
                setError(null);
              }}
            >
              <div className="flex items-start justify-between">
                <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <Package size={18} />
                </div>
                {countType === StockCountType.Partial && (
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    <Check size={13} />
                  </span>
                )}
              </div>
              <h4 className="font-bold text-sm text-slate-900 mt-2.5">{l('PartialSpotCount', 'Kısmi / Noktasal Sayım')}</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Yalnızca seçtiğiniz belirli hammadde veya kategorileri kapsar.
              </p>
            </div>
          </div>
        </div>

        {/* 2. Kısmi Sayım İçin Malzeme Çoklu Seçici */}
        {countType === StockCountType.Partial && (
          <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Package size={15} className="text-indigo-600" />
                  <span>{l('IngredientsIncludedInCount', 'Sayıma Dahil Edilecek Hammaddeler')}</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{l('AtLeastOneIngredientRequired', 'En az 1 hammadde seçilmelidir.')}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-xs text-emerald-700 font-semibold hover:underline cursor-pointer"
                >
                  Tümünü Seç ({filteredIngredients.length})
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="text-xs text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                >
                  Temizle
                </button>
              </div>
            </div>

            {/* Arama Input */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={l('SearchByMaterialNameOrCode', 'Malzeme adı veya kodu ara...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Hammadde Listesi */}
            <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {loadingIngredients ? (
                <div className="p-6 text-center text-xs text-slate-500">{l('LoadingIngredients', 'Hammaddeler yükleniyor...')}</div>
              ) : filteredIngredients.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">{l('NoMatchingIngredientFound', 'Eşleşen hammadde bulunamadı.')}</div>
              ) : (
                filteredIngredients.map((ing) => {
                  const isSelected = selectedIngredientIds.includes(ing.id);
                  return (
                    <div
                      key={ing.id}
                      onClick={() => handleToggleIngredient(ing.id)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50/50 hover:bg-emerald-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">{ing.name}</span>
                          <span className="text-[10px] font-mono text-slate-500">{ing.code}</span>
                        </div>
                      </div>

                      <span className="text-[11px] font-semibold text-slate-600 px-2 py-0.5 rounded bg-slate-100">
                        {ing.baseUnitCode}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 3. Sayım Açıklaması & Not */}
        <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
          <FormField label={l('CountDescriptionOrReasonNote', 'Sayım Açıklaması / Gerekçe Notu')} htmlFor="stockCountNotes">
            <textarea
              id="stockCountNotes"
              rows={2}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white text-slate-900 transition-all focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              placeholder={l('ExamplePeriodicCountNote', 'Örn: Ay sonu periyodik sayımı, hafta sonu kapanış sayımı vb.')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
        </div>

        {/* Bilgilendirme Notu */}
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3 shadow-2xs">
          <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold block">{l('TwoStageCountFlow', 'İki Aşamalı Sayım Akışı')}</span>
            <p className="text-slate-600 font-normal">
              Bu adım yalnızca taslağı oluşturur. Taslaktaki <strong>{l('StartCount', 'Sayımı Başlat')}</strong> eylemi teorik stokları sabitler; tam sayımda şubenin stok etkili işlemlerini geçici olarak dondurur.
            </p>
          </div>
        </div>
      </form>
    </Drawer>
  );
};

export default NewStockCountDrawer;
