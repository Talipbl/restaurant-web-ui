import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import {
  GitCompare,
  ArrowRight,
  Plus,
  Trash2,
  Edit2,
  TrendingUp,
  TrendingDown,
  Minus,
  Loader2,
  Layers,
  ChefHat,
  Calendar,
  DollarSign,
  AlertCircle,
  Eye,
  CheckCircle2,
} from 'lucide-react';
import { Modal, ModalHeader } from '../../../components/common/Modal';
import { recipeService, type RecipeVersionCompareDto } from '../../../api/services/product/recipeService';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface RecipeVersionCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipeId: string;
  recipeName: string;
  fromVersionNumber: number;
  toVersionNumber: number;
}

export const RecipeVersionCompareModal: React.FC<RecipeVersionCompareModalProps> = ({
  isOpen,
  onClose,
  recipeId,
  recipeName,
  fromVersionNumber,
  toVersionNumber,
}) => {
  const { l } = useLocalization();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [compareData, setCompareData] = useState<RecipeVersionCompareDto | null>(null);

  const loadDiff = async () => {
    if (!recipeId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await recipeService.compareVersions(recipeId, {
        fromVersionNumber,
        toVersionNumber,
      });
      setCompareData(data);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Sürümler karşılaştırılırken hata oluştu.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && recipeId) {
      loadDiff();
    }
  }, [isOpen, recipeId, fromVersionNumber, toVersionNumber]);

  const costDiff = compareData?.costPerPortionDifference ?? 0;
  const isCostIncrease = costDiff > 0;
  const isCostEqual = Math.abs(costDiff) < 0.01;

  const totalChanges =
    (compareData?.addedItems.length || 0) +
    (compareData?.removedItems.length || 0) +
    (compareData?.changedItems.length || 0) +
    (compareData?.addedSubRecipes.length || 0) +
    (compareData?.removedSubRecipes.length || 0) +
    (compareData?.changedSubRecipes.length || 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      <ModalHeader
        title={l('VersionComparisonReadOnly', 'Sürüm Karşılaştırması (Salt Okunur)')}
        subtitle={`"${recipeName}" v${fromVersionNumber} ile v${toVersionNumber} karşılaştırması`}
        icon={GitCompare}
        iconColor="text-indigo-600"
        badgeBgClass="bg-indigo-50"
        badgeBorderClass="border-indigo-200"
        onClose={onClose}
      />
      <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-140px)]">
        {loading ? (
          <div className="py-16 text-center text-slate-400 space-y-3">
            <Loader2 className="size-8 animate-spin mx-auto text-blue-600" />
            <p className="text-sm">{l('CalculatingVersionDiffs', 'Sürüm farkları hesaplanıyor...')}</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{l('ComparisonError', 'Karşılaştırma Hatası')}</p>
                <p className="mt-0.5 text-rose-700">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadDiff}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-100 hover:bg-rose-200 transition-colors cursor-pointer shrink-0"
            >
              Tekrar Dene
            </button>
          </div>
        ) : compareData ? (

          <>
            {/* ── 1. KARŞILAŞTIRMA ÖZET KARTI ──────────────────────────────── */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white shadow-md space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <ChefHat className="size-5 text-indigo-400" />
                  <span className="font-bold text-sm tracking-tight">{recipeName}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Salt Okunur
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  Toplam {totalChanges} Değişiklik Tespit Edildi
                </div>
              </div>

              {/* Sürüm A vs Sürüm B */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                {/* Kaynak Sürüm */}
                <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 text-center space-y-1">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block">
                    Kaynak Sürüm (A)
                  </span>
                  <div className="text-lg font-black font-mono text-white">
                    v{compareData.fromVersionNumber}
                  </div>
                  <div className="text-xs font-mono text-indigo-300">
                    ₺{compareData.fromCostPerPortion.toFixed(2)} / Porsiyon
                  </div>
                </div>

                {/* Maliyet Farkı */}
                <div className="p-3.5 rounded-xl bg-indigo-900/50 border border-indigo-700/60 text-center space-y-1">
                  <span className="text-[11px] uppercase tracking-wider text-indigo-300 font-bold block">
                    Porsiyon Maliyet Farkı
                  </span>
                  <div
                    className={`text-xl font-black font-mono flex items-center justify-center gap-1.5 ${
                      isCostEqual
                        ? 'text-slate-300'
                        : isCostIncrease
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {isCostEqual ? (
                      <span>₺0.00</span>
                    ) : isCostIncrease ? (
                      <>
                        <TrendingUp className="size-4" />
                        <span>+₺{costDiff.toFixed(2)}</span>
                      </>
                    ) : (
                      <>
                        <TrendingDown className="size-4" />
                        <span>-₺{Math.abs(costDiff).toFixed(2)}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[10px] text-indigo-200">
                    {isCostEqual
                      ? 'Maliyet değişimi yok'
                      : isCostIncrease
                      ? 'Porsiyon maliyeti arttı'
                      : 'Porsiyon maliyeti tasarrufu sağlandı'}
                  </p>
                </div>

                {/* Hedef Sürüm */}
                <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 text-center space-y-1">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block">
                    Hedef Sürüm (B)
                  </span>
                  <div className="text-lg font-black font-mono text-white">
                    v{compareData.toVersionNumber}
                    {compareData.isToCurrent && (
                      <span className="ml-1.5 text-[10px] text-emerald-400 font-normal">
                        (Canlı)
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono text-indigo-300">
                    ₺{compareData.toCostPerPortion.toFixed(2)} / Porsiyon
                  </div>
                </div>
              </div>
            </div>

            {/* ── 2. DETAYLI SATIR DEĞİŞİKLİKLERİ TABLOSU ─────────────────── */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Hammadde & Malzeme Değişiklikleri
              </h3>

              {compareData.addedItems.length === 0 &&
              compareData.removedItems.length === 0 &&
              compareData.changedItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  Bu iki sürüm arasında hammadde kalemlerinde herhangi bir fark bulunmamaktadır.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        <th className="p-3 w-32">Durum</th>
                        <th className="p-3">{l('MaterialName', 'Malzeme Adı')}</th>
                        <th className="p-3 text-right">Kaynak (v{compareData.fromVersionNumber})</th>
                        <th className="p-3 text-center w-8"></th>
                        <th className="p-3 text-right">Hedef (v{compareData.toVersionNumber})</th>
                        <th className="p-3 text-right">{l('CostDifference', 'Maliyet Farkı')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {/* Eklenen Kalemler */}
                      {compareData.addedItems.map((it) => (
                        <tr key={it.ingredientDefinitionId} className="bg-emerald-50/40 hover:bg-emerald-50/70">
                          <td className="p-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <Plus className="size-3" />
                              + Eklendi
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-900">
                            {it.ingredientName}
                          </td>
                          <td className="p-3 text-right text-slate-400 font-mono">-</td>
                          <td className="p-3 text-center text-slate-400">
                            <ArrowRight className="size-3.5 mx-auto" />
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-900">
                            {it.quantity} {it.unitCode} (₺{it.totalCost.toFixed(2)})
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-700">
                            +₺{it.totalCost.toFixed(2)}
                          </td>
                        </tr>
                      ))}

                      {/* Kaldırılan Kalemler */}
                      {compareData.removedItems.map((it) => (
                        <tr key={it.ingredientDefinitionId} className="bg-rose-50/40 hover:bg-rose-50/70">
                          <td className="p-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              <Trash2 className="size-3" />
                              - Kaldırıldı
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-900 line-through text-slate-500">
                            {it.ingredientName}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold text-slate-700">
                            {it.quantity} {it.unitCode} (₺{it.totalCost.toFixed(2)})
                          </td>
                          <td className="p-3 text-center text-slate-400">
                            <ArrowRight className="size-3.5 mx-auto" />
                          </td>
                          <td className="p-3 text-right text-slate-400 font-mono">-</td>
                          <td className="p-3 text-right font-mono font-bold text-rose-700">
                            -₺{it.totalCost.toFixed(2)}
                          </td>
                        </tr>
                      ))}

                      {/* Değişen Kalemler */}
                      {compareData.changedItems.map((ch) => {
                        const diffCost = ch.newCost - ch.oldCost;
                        return (
                          <tr key={ch.ingredientDefinitionId} className="bg-amber-50/30 hover:bg-amber-50/60">
                            <td className="p-3">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <Edit2 className="size-3" />
                                ~ Değişti
                              </span>
                            </td>
                            <td className="p-3 font-semibold text-slate-900">
                              {ch.ingredientName}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-600">
                              {ch.oldQuantity} {ch.oldUnitCode} (₺{ch.oldCost.toFixed(2)})
                            </td>
                            <td className="p-3 text-center text-amber-600">
                              <ArrowRight className="size-3.5 mx-auto" />
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-slate-900">
                              {ch.newQuantity} {ch.newUnitCode} (₺{ch.newCost.toFixed(2)})
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-slate-800">
                              {diffCost >= 0 ? `+₺${diffCost.toFixed(2)}` : `-₺${Math.abs(diffCost).toFixed(2)}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Alt Reçete Değişiklikleri */}
              {(compareData.addedSubRecipes.length > 0 ||
                compareData.removedSubRecipes.length > 0 ||
                compareData.changedSubRecipes.length > 0) && (
                <div className="space-y-3 pt-4">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Alt Reçete Değişiklikleri
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                          <th className="p-3 w-32">Durum</th>
                          <th className="p-3">{l('SubRecipeName', 'Alt Reçete Adı')}</th>
                          <th className="p-3 text-right">Kaynak</th>
                          <th className="p-3 text-center w-8"></th>
                          <th className="p-3 text-right">Hedef</th>
                          <th className="p-3 text-right">{l('CostContribution', 'Maliyet Katkısı')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {compareData.addedSubRecipes.map((sr) => (
                          <tr key={sr.subRecipeId} className="bg-emerald-50/40">
                            <td className="p-3">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                + Eklendi
                              </span>
                            </td>
                            <td className="p-3 font-semibold text-slate-900">{sr.subRecipeName}</td>
                            <td className="p-3 text-right text-slate-400 font-mono">-</td>
                            <td className="p-3 text-center text-slate-400">
                              <ArrowRight className="size-3.5 mx-auto" />
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-emerald-900">
                              {sr.quantity} Porsiyon (₺{sr.totalCost.toFixed(2)})
                            </td>
                            <td className="p-3 text-right font-mono font-bold text-emerald-700">
                              +₺{sr.totalCost.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}

        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Kapat
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default RecipeVersionCompareModal;
