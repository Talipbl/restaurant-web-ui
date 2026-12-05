import React from 'react';
import { useLocalization } from '../../../context/AbpContext';
import PosActionRail from './PosActionRail';
import PosTicketPanel, { type PosTicketPanelProps } from './PosTicketPanel';
import PosProductGrid, { type PosProductGridProps } from './PosProductGrid';
import PosMobileCartBar from './PosMobileCartBar';
import { BottomSheet } from '../../../components/touch';

export interface PosLayoutGridProps {
  isTerminal: boolean;
  isTablet: boolean;
  isPhone: boolean;
  hasPersistedOrder: boolean;
  ticketPanelProps: PosTicketPanelProps;
  productGridProps: Omit<PosProductGridProps, 'layoutBreakpoint'>;
  totalMobileCount: number;
  totalMobileAmount: number;
  isMobileTicketOpen: boolean;
  onOpenMobileTicket: () => void;
  onCloseMobileTicket: () => void;
  onCancelOrderClick: () => void;
  onDiscountClick: () => void;
}

export const PosLayoutGrid: React.FC<PosLayoutGridProps> = ({
  isTerminal,
  isTablet,
  isPhone,
  hasPersistedOrder,
  ticketPanelProps,
  productGridProps,
  totalMobileCount,
  totalMobileAmount,
  isMobileTicketOpen,
  onOpenMobileTicket,
  onCloseMobileTicket,
  onCancelOrderClick,
  onDiscountClick,
}) => {
  const { l } = useLocalization();

  return (
    <>
      {/* 1. Terminal (>= 1024px) */}
      {isTerminal && (
        <div className="pos-terminal-layout flex flex-1 gap-3 overflow-hidden min-h-0" data-testid="pos-terminal-layout">
          <PosActionRail
            variant="rail"
            hasPersistedOrder={hasPersistedOrder}
            onCancelOrderClick={onCancelOrderClick}
            onDiscountClick={onDiscountClick}
          />
          <div style={{ width: '360px', minWidth: '360px' }} className="h-full">
            <PosTicketPanel {...ticketPanelProps} showActionGrid={false} />
          </div>
          <PosProductGrid {...productGridProps} layoutBreakpoint="terminal" />
        </div>
      )}

      {/* 2. Tablet (600px - 1023px) */}
      {isTablet && (
        <div className="pos-tablet-layout flex flex-1 gap-3 overflow-hidden min-h-0" data-testid="pos-tablet-layout">
          <div className="flex-1 h-full min-w-0">
            <PosProductGrid {...productGridProps} layoutBreakpoint="tablet" />
          </div>
          <div style={{ width: '330px', minWidth: '330px' }} className="h-full shrink-0">
            <PosTicketPanel {...ticketPanelProps} showActionGrid={true} />
          </div>
        </div>
      )}

      {/* 3. Telefon (< 600px) */}
      {isPhone && (
        <div className="pos-phone-layout flex flex-col flex-1 pb-16 overflow-hidden min-h-0 relative" data-testid="pos-phone-layout">
          <div className="flex-1 h-full overflow-hidden">
            <PosProductGrid {...productGridProps} layoutBreakpoint="phone" />
          </div>
          <PosMobileCartBar
            totalCount={totalMobileCount}
            totalAmount={totalMobileAmount}
            onOpenTicket={onOpenMobileTicket}
          />
          <BottomSheet
            isOpen={isMobileTicketOpen}
            onClose={onCloseMobileTicket}
            title={l('TicketDetails', 'Adisyon Detayı')}
            showCloseButton
            showHandle
            className="h-[85dvh] max-h-[90dvh]"
            fillContent
          >
            <PosTicketPanel {...ticketPanelProps} showActionGrid={true} />
          </BottomSheet>
        </div>
      )}
    </>
  );
};

export default PosLayoutGrid;
