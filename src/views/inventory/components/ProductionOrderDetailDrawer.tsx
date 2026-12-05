import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Utensils,
  CheckCircle2,
  Calendar,
  Layers,
  Package,
  FileText,
  Loader2,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  Clock,
} from 'lucide-react';
import Drawer from '../../../components/common/Drawer';
import {
  productionOrderService,
  getProductionOrderNumber,
  type ProductionOrderDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface ProductionOrderDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  productionOrderId: string | null;
}

export const ProductionOrderDetailDrawer: React.FC<ProductionOrderDetailDrawerProps> = ({
  isOpen,
  onClose,
  productionOrderId,
}) => {
  const { l } = useLocalization();
  const [order, setOrder] = useState<ProductionOrderDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!productionOrderId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await productionOrderService.get(productionOrderId);
      setOrder(data);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Üretim belgesi detayları yüklenemedi.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [productionOrderId]);

  useEffect(() => {
    if (isOpen && productionOrderId) {
      loadOrder();
    } else {
      setOrder(null);
      setError(null);
    }
  }, [isOpen, productionOrderId, loadOrder]);

  if (!isOpen || !productionOrderId) return null;

  const orderNumberDisplay = getProductionOrderNumber(order);
  const targetQuantity = Number(order?.targetQuantity) || 0;
  const actualQuantity = Number(order?.actualQuantity) || 0;
  const variance =
    order?.yieldVariance !== undefined
      ? Number(order.yieldVariance)
      : targetQuantity - actualQuantity;
  const totalCost = Number(order?.totalCost) || 0;
  const unitCost = Number(order?.unitCost) || 0;
  const dateStr =
    order?.productionDate || order?.creationTime || (order as any)?.date;

  const footer = (
    <div className="flex items-center justify-end w-full">
      <button type="button" onClick={onClose} className="btn btn-secondary text-xs">
        Kapat
      </button>
    </div>
  );

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={orderNumberDisplay !== '-' ? orderNumberDisplay : 'Üretim Belgesi'}
      subtitle={`Reçete: ${order?.recipeName || '—'}`}
      icon={Utensils}
      placement="right"
      widthClass="max-w-3xl"
      footer={footer}
    >
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">{l('LoadingProductionDocument', 'Üretim belgesi yükleniyor...')}</p>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      ) : !order ? (
        <div className="p-8 text-center text-slate-500">{l('ProductionRecordNotFound', 'Üretim kaydı bulunamadı.')}</div>
      ) : (
        <div className="space-y-6">
          {/* 1. Header Information & Status */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <span className="text-slate-400 block text-[11px]">{l('ProductionNo', 'Üretim No:')}</span>
              <strong className="text-slate-900 font-bold font-mono block mt-0.5">
                {orderNumberDisplay}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">{l('Recipe', 'Reçete:')}</span>
              <strong className="text-slate-900 font-bold block truncate mt-0.5">
                {order.recipeName || '-'}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">{l('ProductionDate', 'Üretim Tarihi:')}</span>
              <strong className="text-slate-800 font-semibold block mt-0.5">
                {dateStr ? new Date(dateStr).toLocaleDateString('tr-TR') : '-'}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">{l('RecordStatus', 'Kayıt Durumu:')}</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mt-0.5">
                <CheckCircle2 size={11} />
                <span>{l('PostedToStock', 'Stoğa İşlendi')}</span>
              </span>
            </div>

            {order.notes && (
              <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200">
                <span className="text-slate-400 block text-[11px]">Notlar:</span>
                <p className="text-slate-700 italic mt-0.5">{order.notes}</p>
              </div>
            )}
          </div>

          {/* 2. Output & Yield Variance Summary Card */}
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-950 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                Üretilen Çıktı Mamulü
              </span>
              {variance === 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-xs">
                  <CheckCircle2 size={12} />
                  <span>%100 Hedefe Uygun</span>
                </span>
              ) : variance < 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-700 text-white shadow-xs">
                  <TrendingUp size={12} />
                  <span>+{-variance} {order.outputUnitCode} Hedef Üstü Üretim</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-600 text-white shadow-xs">
                  <TrendingDown size={12} />
                  <span>-{variance} {order.outputUnitCode} Fire / Eksik Üretim</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-1">
              <div>
                <span className="text-emerald-700 block text-[11px]">{l('OutputIngredient', 'Çıktı Malzemesi:')}</span>
                <strong className="text-emerald-950 font-bold block text-sm mt-0.5 truncate">
                  {order.outputIngredientName || '-'}
                </strong>
              </div>

              <div>
                <span className="text-emerald-700 block text-[11px]">Hedef Miktar:</span>
                <strong className="text-emerald-950 font-semibold block text-sm mt-0.5">
                  {targetQuantity} {order.outputUnitCode}
                </strong>
              </div>

              <div>
                <span className="text-emerald-700 block text-[11px]">{l('ActualProduction', 'Fiili Üretim:')}</span>
                <strong className="text-emerald-950 font-bold block text-sm mt-0.5">
                  {actualQuantity} {order.outputUnitCode}
                </strong>
              </div>

              <div>
                <span className="text-emerald-700 block text-[11px]">{l('ActualUnitCost', 'Gerçekleşen Birim Maliyet:')}</span>
                <strong className="text-emerald-950 font-black block text-sm mt-0.5 font-mono">
                  ₺{unitCost.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>

          {/* 3. Consumed Ingredients Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Tüketilen Bileşenler
              </span>
              <span className="text-xs font-bold text-slate-700">
                Toplam Maliyet: <span className="font-mono text-emerald-700">₺{totalCost.toFixed(2)}</span>
              </span>
            </div>

            {order.consumedIngredients && order.consumedIngredients.length > 0 ? (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">{l('ComponentIngredient', 'Bileşen (Hammadde)')}</th>
                      <th className="px-3 py-2.5 text-right">{l('ConsumedQuantity', 'Tüketilen Miktar')}</th>
                      <th className="px-3 py-2.5 text-right">Birim Maliyet</th>
                      <th className="px-3 py-2.5 text-right">Toplam Tutar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.consumedIngredients.map((item, idx) => (
                      <tr key={item.ingredientDefinitionId || idx} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="px-3 py-2">
                          <span className="font-bold text-slate-900 block">
                            {item.ingredientName}
                          </span>
                          {item.ingredientCode && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              {item.ingredientCode}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-800">
                          {item.quantity ?? item.grossQuantity ?? item.netQuantity} {item.unitCode}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                          ₺{(item.unitCost ?? 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                          ₺{(item.totalCost ?? 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                Bileşen tüketim detayları bulunmamaktadır.
              </p>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default ProductionOrderDetailDrawer;
