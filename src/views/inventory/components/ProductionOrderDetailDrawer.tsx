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
      title={order?.orderNumber || 'Üretim Belgesi'}
      subtitle={`Reçete: ${order?.recipeName || '—'}`}
      icon={Utensils}
      placement="right"
      widthClass="max-w-3xl"
      footer={footer}
    >
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium">Üretim belgesi yükleniyor...</p>
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      ) : !order ? (
        <div className="p-8 text-center text-slate-500">Üretim kaydı bulunamadı.</div>
      ) : (
        <div className="space-y-6">
          {/* 1. Header Information & Status */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <span className="text-slate-400 block text-[11px]">Üretim No:</span>
              <strong className="text-slate-900 font-bold font-mono block mt-0.5">
                {order.orderNumber}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">Reçete:</span>
              <strong className="text-slate-900 font-bold block truncate mt-0.5">
                {order.recipeName}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">Üretim Tarihi:</span>
              <strong className="text-slate-800 font-semibold block mt-0.5">
                {new Date(order.productionDate || order.creationTime).toLocaleDateString('tr-TR')}
              </strong>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">Kayıt Durumu:</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mt-0.5">
                <CheckCircle2 size={11} />
                <span>Stoğa İşlendi</span>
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
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              Üretim Çıktısı ve Verim Özeti
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-400 block">Üretilen Çıktı:</span>
                <strong className="text-xs font-bold text-slate-900 block truncate mt-0.5">
                  {order.outputIngredientName}
                </strong>
                <span className="text-[10px] text-slate-500 font-mono block">
                  Birim: {order.outputUnitCode}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-400 block">Hedef / Fiili Miktar:</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-slate-500 text-xs">{order.targetQuantity}</span>
                  <span className="text-slate-300">→</span>
                  <strong className="text-sm font-black text-emerald-700">
                    {order.actualQuantity} {order.outputUnitCode}
                  </strong>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-400 block">Verim Farkı:</span>
                <span
                  className={`inline-block font-mono font-bold px-2 py-0.5 rounded-md text-xs mt-0.5 ${
                    order.yieldVariance === 0
                      ? 'bg-slate-200 text-slate-800'
                      : order.yieldVariance < 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {order.yieldVariance > 0
                    ? `+${order.yieldVariance.toFixed(2)} (Eksik)`
                    : order.yieldVariance < 0
                    ? `${order.yieldVariance.toFixed(2)} (Ekstra)`
                    : '0.00 (Tam Verim)'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <span className="text-[11px] text-emerald-800 font-medium block">Birim Çıktı Maliyeti:</span>
                <strong className="text-sm font-black text-emerald-950 block mt-0.5">
                  ₺{order.unitCost.toFixed(2)} / {order.outputUnitCode}
                </strong>
                <span className="text-[10px] text-emerald-700 block">
                  Toplam: ₺{order.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Consumed Ingredients Table */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3.5">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
              Tüketilen Bileşenler ({order.consumedIngredients?.length || 0} Kalem)
            </span>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Bileşen (Hammadde)</th>
                    <th className="px-3 py-2.5 text-right">Tüketilen Miktar</th>
                    <th className="px-3 py-2.5 text-right">Birim Maliyet</th>
                    <th className="px-3 py-2.5 text-right font-bold text-slate-900">Toplam Tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.consumedIngredients?.map((item, idx) => (
                    <tr key={item.ingredientDefinitionId || idx} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-slate-900 block">{item.ingredientName}</span>
                        {item.ingredientCode && (
                          <span className="font-mono text-[10px] text-slate-400 block">
                            {item.ingredientCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-800">
                        {item.quantity.toFixed(3)} {item.unitCode}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600">
                        ₺{item.unitCost.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                        ₺{item.totalCost.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total Cost Summary */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">Toplam Üretim Maliyeti:</span>
              <strong className="text-sm font-black text-slate-900">
                ₺{order.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default ProductionOrderDetailDrawer;
