import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { setViewportWidth } from './touchTestUtils';
import OperationalHomeView from '../../views/home/OperationalHomeView';
import PosActionRail from '../../views/pos/components/PosActionRail';
import { QueryClient as TestQueryClient, QueryClientProvider as TestQueryClientProvider } from '@tanstack/react-query';

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <TestQueryClientProvider client={new TestQueryClient()}>{children}</TestQueryClientProvider>
);

// Navigation & Router
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

let activePermissions: string[] = [];

vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: (p: string) => activePermissions.includes(p),
    can: (p: string) => activePermissions.includes(p),
  }),
}));

vi.mock('../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    state: 'online',
  }),
}));

vi.mock('../../views/home/useOperationalLauncherMetrics', () => ({
  useOperationalLauncherMetrics: () => ({
    tableOccupancy: { occupiedCount: 4, totalCount: 15, hasError: false },
    deliveryPending: { count: 2, hasError: false },
    kitchenPending: { count: 3, hasError: false },
    openOrders: { count: 6, hasError: false },
    cashSession: { isOpen: true, sessionName: 'Kasa 1', hasError: false },
    businessDay: { isOpen: true, hasError: false, businessDate: '2026-10-10' },
  }),
}));

describe('Rol ve Yetki Matrisi Testleri (FED-195: Müdür, Kasiyer, Garson)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setViewportWidth(1280);
  });

  describe('1. Şube Müdürü (Manager) Rolü', () => {
    beforeEach(() => {
      // Müdür tüm operasyonel, POS ve yönetim yetkilerine sahiptir
      activePermissions = [
        'Order.Tables.View',
        'Order.Orders.Create',
        'Order.Orders.View',
        'Shared.CashSessions.View',
        'Shared.Workspaces.Management',
        'Order.Orders.ApplyDiscount',
        'Order.Orders.Comp',
        'Order.Orders.Waste',
        'Order.Orders.TransferOwnership',
        'Order.Orders.Split',
        'Order.Orders.Transfer',
        'Order.Orders.Refund',
        'Order.Orders.Print',
        'Order.Orders.Cancel',
      ];
    });

    it('Ana ekranda tüm kartlar ve yönetim paneli butonu eksiksiz görünmelidir', () => {
      setViewportWidth(800); // Tablet görünümü (yönetim paneli butonunu içerir)
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByText('Masalar')).toBeInTheDocument();
      expect(screen.getByText('Hızlı Satış')).toBeInTheDocument();
      expect(screen.getByText('Paket Sipariş')).toBeInTheDocument();
      expect(screen.getByText('Mutfak')).toBeInTheDocument();
      expect(screen.getByText('Siparişler')).toBeInTheDocument();
      expect(screen.getByText('Kasa')).toBeInTheDocument();
      expect(screen.getByText('Yönetim paneli')).toBeInTheDocument();
    });

    it('POS Aksiyon Rayında yönetici yetkili aksiyonlar (İkram, Zayi, İptal, İade, İskonto) eksiksiz görünmelidir', () => {
      render(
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

      expect(screen.getByTestId('pos-action-btn-new-order')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-comp')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-waste')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-discount')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-cancel')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-refund')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-print')).toBeInTheDocument();
    });
  });

  describe('2. Kasiyer (Cashier) Rolü', () => {
    beforeEach(() => {
      // Kasiyer: Satış, adisyon, masa ve kasa görebilir; İkram, Zayi, İptal, İskonto, Yönetim yetkisi YOKTUR
      activePermissions = [
        'Order.Tables.View',
        'Order.Orders.Create',
        'Order.Orders.View',
        'Shared.CashSessions.View',
        'Order.Orders.Print',
      ];
    });

    it('Ana ekranda satış ve kasa kartları görünmeli, Yönetim paneli butonu DOMda ASLA bulunmamalıdır', () => {
      setViewportWidth(800);
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByText('Masalar')).toBeInTheDocument();
      expect(screen.getByText('Hızlı Satış')).toBeInTheDocument();
      expect(screen.getByText('Kasa')).toBeInTheDocument();
      // Yönetim paneli butonu yetkisiz olduğu için DOM'da hiç yer almamalıdır (disabled değil, unmounted)
      expect(screen.queryByText('Yönetim paneli')).not.toBeInTheDocument();
    });

    it('POS Aksiyon Rayında yetkisiz aksiyonlar (İkram, Zayi, İptal, İskonto, İade) disabled olarak değil, DOMda HİÇ BULUNMAMALIDIR', () => {
      render(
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

      // İzinli aksiyonlar mevcut
      expect(screen.getByTestId('pos-action-btn-new-order')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-print')).toBeInTheDocument();

      // İZİNSİZ AKSİYONLAR: DOM'da kesinlikle yer almamalı
      expect(screen.queryByTestId('pos-action-btn-comp')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-waste')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-discount')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-cancel')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-refund')).not.toBeInTheDocument();
    });
  });

  describe('3. Garson (Waiter) Rolü', () => {
    beforeEach(() => {
      // Garson: Masalar, sipariş oluşturma/görme, garson devretme yetkisi vardır; Kasa ve yönetim yetkisi YOKTUR
      activePermissions = [
        'Order.Tables.View',
        'Order.Orders.Create',
        'Order.Orders.View',
        'Order.Orders.TransferOwnership',
      ];
    });

    it('Ana ekranda Kasa kartı ve Yönetim paneli butonu DOMda KESİNLİKLE bulunmamalıdır', () => {
      setViewportWidth(800);
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByText('Masalar')).toBeInTheDocument();
      expect(screen.getByText('Hızlı Satış')).toBeInTheDocument();
      expect(screen.getByText('Siparişler')).toBeInTheDocument();

      // Kasa ve Yönetim paneli yetkisi olmadığı için DOM'dan kaldırılmalıdır
      expect(screen.queryByText('Kasa')).not.toBeInTheDocument();
      expect(screen.queryByText('Yönetim paneli')).not.toBeInTheDocument();
    });

    it('POS Aksiyon Rayında yalnızca devretme ve yeni sipariş görünmeli; İkram, Zayi, İptal, İade bulunmamalıdır', () => {
      render(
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

      expect(screen.getByTestId('pos-action-btn-new-order')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-transfer-waiter')).toBeInTheDocument();

      // Yetkisiz aksiyonlar unmounted olmalıdır
      expect(screen.queryByTestId('pos-action-btn-comp')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-waste')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-cancel')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-refund')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-discount')).not.toBeInTheDocument();
    });
  });
});
