import React from 'react';
import { Plus } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { ServiceType } from '../../../api/services';
import type { ActiveOrder } from '../types';

export interface PosOpenOrdersProps {
  activeOrders: ActiveOrder[];
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onNewDraftOrder: () => void;
}

export const PosOpenOrders: React.FC<PosOpenOrdersProps> = ({
  activeOrders,
  selectedOrderId,
  onSelectOrder,
  onNewDraftOrder,
}) => {
  const { l } = useLocalization();

  return (
    <div
      data-testid="open-orders-ribbon"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2 sm:p-2.5 flex items-center gap-2 sm:gap-2.5 overflow-x-auto shrink-0 shadow-xs"
    >
      {/* + Yeni Sipariş Butonu */}
      <button
        type="button"
        onClick={onNewDraftOrder}
        data-testid="new-order-draft-btn"
        className="min-h-[48px] px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shrink-0 shadow-sm active:scale-97 transition-all cursor-pointer"
      >
        <Plus size={16} />
        <span>{l('NewOrderDraft', '+ Yeni Sipariş')}</span>
      </button>

      <div className="w-px h-7 bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />

      {/* Açık Sipariş Kartları */}
      {activeOrders.map((ord) => {
        const isSelected = ord.id === selectedOrderId;
        return (
          <button
            key={ord.id}
            type="button"
            onClick={() => onSelectOrder(ord.id)}
            data-testid={`ribbon-order-${ord.id}`}
            className={`min-h-[48px] px-3 py-1.5 rounded-xl flex items-center gap-2.5 shrink-0 active:scale-97 transition-all cursor-pointer ${
              isSelected
                ? 'border-2 border-emerald-600 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100 shadow-2xs'
                : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <div className="flex flex-col items-flex-start text-left">
              <span className={`text-xs font-black ${isSelected ? 'text-emerald-950 dark:text-emerald-100' : 'text-slate-900 dark:text-white'}`}>
                {ord.orderNumber}
              </span>
              <span className={`text-[11px] font-bold ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                {ord.serviceType === ServiceType.Table
                  ? ord.tableNumber
                    ? `Masa ${ord.tableNumber}`
                    : 'Masa ?'
                  : ord.serviceType === ServiceType.Takeout
                  ? 'Gel-Al'
                  : 'Paket'}
              </span>
            </div>

            <span
              className={`text-xs font-black tabular-nums pl-2 border-l ${
                isSelected
                  ? 'border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
              }`}
            >
              {ord.totalAmount.toFixed(2)} ₺
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default PosOpenOrders;
