import React from 'react';
import { ChevronUp } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';

export interface PosMobileCartBarProps {
  totalCount: number;
  totalAmount: number;
  onOpenTicket: () => void;
  className?: string;
}

export const PosMobileCartBar: React.FC<PosMobileCartBarProps> = ({
  totalCount,
  totalAmount,
  onOpenTicket,
  className = '',
}) => {
  const { l } = useLocalization();

  return (
    <div
      data-testid="pos-mobile-cart-bar"
      onClick={onOpenTicket}
      className={`pos-mobile-cart-bar fixed bottom-0 left-0 right-0 z-40 bg-slate-900 text-white shadow-2xl flex items-center justify-between px-4 cursor-pointer active:bg-slate-800 transition-colors ${className}`}
      style={{
        height: '64px',
        minHeight: '64px',
        touchAction: 'manipulation',
      }}
      role="button"
      tabIndex={0}
      aria-label={`${l('OpenTicket', 'Adisyonu aç')} - ${totalCount} ürün, ${totalAmount.toFixed(2)} ₺`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenTicket();
        }
      }}
    >
      {/* Sol: Adet Rozeti + "Adisyonu aç" */}
      <div className="flex items-center gap-3">
        <span
          data-testid="mobile-cart-badge"
          className="px-2.5 py-1 min-w-[28px] text-center text-xs font-black bg-emerald-500 text-slate-950 rounded-full shadow-sm"
        >
          {totalCount}
        </span>
        <span className="font-extrabold text-sm sm:text-base tracking-tight">
          {l('OpenTicket', 'Adisyonu aç')}
        </span>
      </div>

      {/* Sağ: Toplam + Yukarı Ok */}
      <div className="flex items-center gap-2">
        <span
          data-testid="mobile-cart-total"
          className="font-black tabular-nums text-base tracking-tight"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {totalAmount.toFixed(2)} ₺
        </span>
        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
          <ChevronUp size={20} className="animate-bounce" />
        </div>
      </div>
    </div>
  );
};

export default PosMobileCartBar;
