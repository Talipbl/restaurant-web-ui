import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import {
  History,
  Calendar,
  Layers,
  ChefHat,
  Loader2,
  Package,
  Info,
  Scale,
  DollarSign,
  AlertCircle,
} from 'lucide-react';
import { Modal, ModalHeader } from '../../../components/common/Modal';
import {
  recipeService,
  type RecipeVersionSummaryDto,
  type RecipeVersionDetailDto,
} from '../../../api/services/product/recipeService';
import { getUnitLabel } from '../../../constants/units';
import { parseApiError } from '../../../utils/apiErrorHandler';

export interface RecipeVersionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipeId: string;
  recipeName: string;
  versionSummary: RecipeVersionSummaryDto | null;
}

export const RecipeVersionDetailModal: React.FC<RecipeVersionDetailModalProps> = ({
  isOpen,
  onClose,
  recipeId,
  recipeName,
  versionSummary,
}) => {
  const { l } = useLocalization();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<RecipeVersionDetailDto | null>(null);

  const loadDetail = async () => {
    if (!recipeId || !versionSummary) return;
    setLoading(true);
    setError(null);
    try {
      const asOfDate = new Date(versionSummary.validFrom).toISOString();

      const data = await recipeService.getVersionAtDate(
        recipeId,
        asOfDate
      );
      setDetail(data);

    } catch (err: any) {
      const parsed = parseApiError(err, 'Sürüm detayları alınamadı.');
      setError(`${parsed.title}: ${parsed.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && recipeId && versionSummary) {
      loadDetail();
    }
  }, [isOpen, recipeId, versionSummary]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <ModalHeader
        title={`Reçete Sürümü v${versionSummary?.versionNumber || 1} Detayı (Salt Okunur)`}
        subtitle={`"${recipeName}" v${versionSummary?.versionNumber} reçete içeriği`}
        icon={History}
        iconColor="text-blue-600"
        badgeBgClass="bg-blue-50"
        badgeBorderClass="border-blue-200"
        onClose={onClose}
      />
      <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-140px)]">
        {loading ? (
          <div className="py-16 text-center text-slate-400 space-y-3">
            <Loader2 className="size-8 animate-spin mx-auto text-blue-600" />
            <p className="text-sm">{l('LoadingVersionContent', 'Sürüm içeriği yükleniyor...')}</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">{l('DetailLoadFailed', 'Detay Yüklenemedi')}</p>
                <p className="mt-0.5 text-rose-700">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadDetail}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-100 hover:bg-rose-200 transition-colors cursor-pointer shrink-0"
            >
              Tekrar Dene
            </button>
          </div>
        ) : (

          <>
            {/* Header info */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-100/80 text-blue-700">
                  <ChefHat className="size-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{recipeName}</h4>
                  <p className="text-slate-500 mt-0.5">
                    Geçerlilik:{' '}
                    <span className="font-medium text-slate-700">
                      {versionSummary?.validFrom
                        ? new Date(versionSummary.validFrom).toLocaleDateString('tr-TR')
                        : '-'}{' '}
                      -{' '}
                      {versionSummary?.validTo
                        ? new Date(versionSummary.validTo).toLocaleDateString('tr-TR')
                        : 'Şu ana kadar (Canlı)'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {versionSummary?.portionSize || 1} {getUnitLabel(versionSummary?.portionUnit || 'portion')}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  v{versionSummary?.versionNumber}
                </span>
              </div>
            </div>

            {/* Satırlar Listesi */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Reçete Kalemleri ({(detail?.items || []).length} Malzeme, {(detail?.subRecipes || []).length} Alt Reçete)
                </h4>
                <span className="text-[11px] font-medium text-slate-400">Salt Okunur</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                      <th className="p-3">{l('TypeLabel', 'Tür')}</th>
                      <th className="p-3">{l('IngredientOrSubRecipe', 'Hammadde / Alt Reçete')}</th>
                      <th className="p-3 text-right">Miktar</th>
                      <th className="p-3 text-right">Birim</th>
                      <th className="p-3 text-right">Birim Maliyet</th>
                      <th className="p-3 text-right">Toplam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail?.items || []).map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50/60">
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Malzeme
                          </span>
                        </td>
                        <td className="p-3 font-semibold text-slate-900">{it.ingredientName}</td>
                        <td className="p-3 text-right font-mono font-bold text-slate-900">{it.quantity}</td>
                        <td className="p-3 text-right text-slate-600">{getUnitLabel(it.unitCode)}</td>
                        <td className="p-3 text-right font-mono text-slate-600">
                          ₺{(it.unitCost || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-slate-900">
                          ₺{((it.quantity || 0) * (it.unitCost || 0)).toFixed(2)}
                        </td>
                      </tr>
                    ))}

                    {(detail?.subRecipes || []).map((sr) => (
                      <tr key={sr.id} className="hover:bg-indigo-50/40 bg-indigo-50/20">
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                            Alt Reçete
                          </span>
                        </td>
                        <td className="p-3 font-semibold text-indigo-950">{sr.subRecipeName}</td>
                        <td className="p-3 text-right font-mono font-bold text-indigo-950">{sr.quantity}</td>
                        <td className="p-3 text-right text-indigo-800">Porsiyon</td>
                        <td className="p-3 text-right font-mono text-indigo-700">
                          ₺{(sr.cost || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-indigo-950">
                          ₺{((sr.quantity || 0) * (sr.cost || 0)).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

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

export default RecipeVersionDetailModal;
