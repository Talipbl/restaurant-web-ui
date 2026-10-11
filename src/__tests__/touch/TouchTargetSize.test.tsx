import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { assertTouchTargetSizes, setViewportWidth } from './touchTestUtils';
import PosActionRail from '../../views/pos/components/PosActionRail';
import PosMobileCartBar from '../../views/pos/components/PosMobileCartBar';
import OperationalHomeView from '../../views/home/OperationalHomeView';
import { QueryClient as TestQueryClient, QueryClientProvider as TestQueryClientProvider } from '@tanstack/react-query';

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <TestQueryClientProvider client={new TestQueryClient()}>{children}</TestQueryClientProvider>
);

// Context & Router Mock'ları
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    state: 'online',
  }),
}));

vi.mock('../../views/home/useOperationalLauncherMetrics', () => ({
  useOperationalLauncherMetrics: () => ({
    tableOccupancy: { occupiedCount: 5, totalCount: 20, hasError: false },
    deliveryPending: { count: 3, hasError: false },
    kitchenPending: { count: 4, hasError: false },
    openOrders: { count: 8, hasError: false },
    cashSession: { isOpen: true, sessionName: 'Kasa 1', hasError: false },
    businessDay: { isOpen: true, hasError: false, businessDate: '2026-10-10' },
  }),
}));

describe('Dokunmatik Hedef Boyutu Kontrolü (FED-195: Minimum 48px Kuralı)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setViewportWidth(1280);
  });

  describe('Negatif Test Kontrolleri', () => {
    it('küçük dokunmatik butonlar (örn: 32px veya h-8) içerildiğinde assertTouchTargetSizes hata fırlatmalıdır', () => {
      const BadComponent = () => (
        <div>
          <button className="h-8 w-8 text-xs bg-red-500">Küçük Buton</button>
        </div>
      );

      const { container } = render(<BadComponent />);

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).toThrowError(/TouchTargetViolation/);
    });

    it('inline style ile 40px olarak boyutlandırılmış butonlar kuralı ihlal etmelidir', () => {
      const BadInlineComponent = () => (
        <div>
          <button style={{ height: '40px', width: '100px' }}>Hatalı Buton</button>
        </div>
      );

      const { container } = render(<BadInlineComponent />);

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).toThrowError(/TouchTargetViolation/);
    });
  });

  describe('Pozitif Test Kontrolleri - Dokunmatik Yardımcı Uyumlu Bileşenler', () => {
    it('doğru 48px inline ve min-h-[48px] butonlar kuralı başarıyla geçmelidir', () => {
      const GoodComponent = () => (
        <div>
          <button className="min-h-[48px] min-w-[48px] px-4 py-2">Standart Dokunmatik Buton</button>
          <button className="h-12 w-full">H-12 Dokunmatik Buton</button>
          <button style={{ minHeight: '48px', minWidth: '48px' }}>Inline 48px Buton</button>
        </div>
      );

      const { container } = render(<GoodComponent />);

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });
  });

  describe('POS Ekranı Bileşenleri 48px Uyumluluğu', () => {
    it('PosActionRail vertical rail modunda tüm butonlar en az 48px dokunma hedefine sahip olmalıdır (h-[92px])', () => {
      const { container } = render(
        <PosActionRail
          variant="rail"
          onNewDraftOrder={vi.fn()}
          onCompClick={vi.fn()}
          onWasteClick={vi.fn()}
          onCancelOrderClick={vi.fn()}
          onDiscountClick={vi.fn()}
          onTransferOwnershipClick={vi.fn()}
          onSplitOrderClick={vi.fn()}
          onMoveTableClick={vi.fn()}
          onRefundClick={vi.fn()}
          onPrintClick={vi.fn()}
        />
      );

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });

    it('PosActionRail tablet grid modunda tüm butonlar en az 48px dokunma hedefine sahip olmalıdır (h-[56px])', () => {
      const { container } = render(
        <PosActionRail
          variant="grid"
          onNewDraftOrder={vi.fn()}
          onCompClick={vi.fn()}
          onWasteClick={vi.fn()}
          onCancelOrderClick={vi.fn()}
          onDiscountClick={vi.fn()}
          onTransferOwnershipClick={vi.fn()}
          onSplitOrderClick={vi.fn()}
          onMoveTableClick={vi.fn()}
          onRefundClick={vi.fn()}
          onPrintClick={vi.fn()}
        />
      );

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });

    it('PosMobileCartBar sepet çubuğu ve butonları en az 48px (h-[64px]) dokunma hedefine sahip olmalıdır', () => {
      const { container } = render(
        <PosMobileCartBar
          totalCount={3}
          totalAmount={450}
          onOpenTicket={vi.fn()}
        />
      );

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });
  });

  describe('OperationalHomeView Dokunmatik Hedefleri', () => {
    it('Terminal görünümünde (≥1024px) tüm kart butonları dokunmatik standartlarını karşılamalıdır', () => {
      setViewportWidth(1280);
      const { container } = render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });

    it('Tablet görünümünde (800px) tüm interaktif butonlar ve alt bar elemanları en az 48px olmalıdır', () => {
      setViewportWidth(800);
      const { container } = render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });

    it('Telefon görünümünde (390px) tüm interaktif butonlar ve sarmalanan alt bar elemanları en az 48px olmalıdır', () => {
      setViewportWidth(390);
      const { container } = render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(() => {
        assertTouchTargetSizes(container, { minSize: 48 });
      }).not.toThrow();
    });
  });
});
