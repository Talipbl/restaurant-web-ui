import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { CategoryRail } from '../../components/touch/CategoryRail';
import { PosOpenOrders } from '../../views/pos/components/PosOpenOrders';
import { PosActionRail } from '../../views/pos/components/PosActionRail';
import { HomeStatusPanel } from '../../views/home/components/HomeStatusPanel';
import { OperationalConnectionBadge } from '../../components/layout/OperationalConnectionBadge';
import { ServiceType, OrderStatus } from '../../api/services';
import { QueryClient as TestQueryClient, QueryClientProvider as TestQueryClientProvider } from '@tanstack/react-query';

const createTestQueryClient = () =>
  new TestQueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <TestQueryClientProvider client={createTestQueryClient()}>{children}</TestQueryClientProvider>
);

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
  }),
}));

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>();
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, def?: string) => def || key,
    }),
  };
});

vi.mock('../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    state: 'online',
    boxStatus: { isOnline: true },
    pendingCount: 0,
    isCatalogStale: false,
    isChecking: false,
    lastCheckedAt: new Date().toISOString(),
    refresh: vi.fn(),
  }),
}));

describe('FED-204 Touch Design Tokens & Dark Mode Contract Tests', () => {
  describe('Kriter 1: POS ve Ana Ekran bileşenlerinde sabit renk kodu kalmaz', () => {
    it('PosModals.tsx dosyasında sabit hex renk kodu bulunmaz', () => {
      const filePath = path.resolve(__dirname, '../../views/pos/components/PosModals.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      const hexMatches = content.match(/#[0-9a-fA-F]{3,8}/g);
      expect(hexMatches).toBeNull();
    });

    it('PosOpenOrders.tsx dosyasında sabit hex renk kodu bulunmaz', () => {
      const filePath = path.resolve(__dirname, '../../views/pos/components/PosOpenOrders.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      const hexMatches = content.match(/#[0-9a-fA-F]{3,8}/g);
      expect(hexMatches).toBeNull();
    });

    it('PosTicketPanel.tsx dosyasında sabit hex renk kodu bulunmaz', () => {
      const filePath = path.resolve(__dirname, '../../views/pos/components/PosTicketPanel.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      const hexMatches = content.match(/#[0-9a-fA-F]{3,8}/g);
      expect(hexMatches).toBeNull();
    });

    it('PosActionRail.tsx dosyasında sabit hex renk kodu bulunmaz', () => {
      const filePath = path.resolve(__dirname, '../../views/pos/components/PosActionRail.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');
      const hexMatches = content.match(/#[0-9a-fA-F]{3,8}/g);
      expect(hexMatches).toBeNull();
    });
  });

  describe('Kriter 2: Seçili Durum (Selected State) açık ve koyu temada net ayırt edilir', () => {
    it('CategoryRail "Tümü" seçeneği tema token rengi kullanır ve seçiliyken active sınıfı taşır', () => {
      render(
        <CategoryRail
          categories={[
            { id: 'cat-1', name: 'İçecekler' },
            { id: 'cat-2', name: 'Tatlılar' },
          ]}
          selectedId={null}
          onSelect={vi.fn()}
          showAllOption
          allOptionLabel="Tümü"
          orientation="vertical"
        />
      );

      const allBtn = screen.getByTestId('category-rail-item-ALL');
      expect(allBtn).toHaveClass('active');
      expect(allBtn).toHaveAttribute('aria-current', 'true');

      // Renk noktası tema token'ı içermelidir
      const dot = allBtn.querySelector('[data-testid="category-color-dot"]');
      expect(dot).toBeInTheDocument();
      expect(dot?.getAttribute('style')).toContain('var(--cat-1');
    });

    it('index.css koyu temada dikey seçili kategori için yüksek kontrastlı token tanımlar ve override edilmez', () => {
      const cssPath = path.resolve(__dirname, '../../../src/index.css');
      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      // .dark .category-rail-item-vertical.active kuralı birincil token (#0284C7) kullanmalıdır
      expect(cssContent).toMatch(/\.dark\s+\.category-rail-item-vertical\.active[\s\S]*?background:\s*#0284C7/);

      // html.dark [data-testid^="category-btn-"] seçicisi :not(.active) içermeli, aktif olanı ezmemelidir
      expect(cssContent).toMatch(/category-btn-"\]:not\(\.active\)/);
    });

    it('PosOpenOrders seçili sipariş kartı açık ve koyu temada belirgin border-2 ve emerald vurgusu taşır', () => {
      const orders = [
        {
          id: 'ord-1',
          orderNumber: 'ORD-001',
          serviceType: ServiceType.Table,
          tableNumber: '4',
          totalAmount: 185.5,
          isDraft: false,
          items: [],
          payments: [],
          status: OrderStatus.Open,
        },
        {
          id: 'ord-2',
          orderNumber: 'ORD-002',
          serviceType: ServiceType.Takeout,
          totalAmount: 90.0,
          isDraft: false,
          items: [],
          payments: [],
          status: OrderStatus.Open,
        },
      ];

      render(
        <PosOpenOrders
          activeOrders={orders}
          selectedOrderId="ord-1"
          onSelectOrder={vi.fn()}
          onNewDraftOrder={vi.fn()}
        />
      );

      const selectedBtn = screen.getByTestId('ribbon-order-ord-1');
      const unselectedBtn = screen.getByTestId('ribbon-order-ord-2');

      // Seçili kart belirgin border-2 ve emerald tonlarına sahip olmalı
      expect(selectedBtn.className).toContain('border-2');
      expect(selectedBtn.className).toContain('border-emerald-600');
      expect(selectedBtn.className).toContain('dark:border-emerald-500');
      expect(selectedBtn.className).toContain('bg-emerald-50');
      expect(selectedBtn.className).toContain('dark:bg-emerald-950/50');

      // Seçili olmayan kart nötr tonlarda olmalı
      expect(unselectedBtn.className).toContain('border-slate-200');
      expect(unselectedBtn.className).toContain('dark:border-slate-700');
      expect(unselectedBtn.className).toContain('bg-slate-50');
    });
  });

  describe('Kriter 3: Pasif ve Tehlikeli (Danger) Durumlar ayırt edilir', () => {
    it('PosActionRail taslak siparişte İptal butonunu disabled yapar ve nötr pasif sınıfları uygular', () => {
      render(
        <PosActionRail
          hasPersistedOrder={false}
          onDiscountClick={vi.fn()}
          onCancelOrderClick={vi.fn()}
        />
      );

      const cancelBtn = screen.getByTestId('pos-action-btn-cancel');
      expect(cancelBtn).toBeDisabled();

      // Pasifken pembe kalıntı kalmaması için nötr disabled sınıfları taşımalıdır
      expect(cancelBtn.className).toContain('disabled:bg-slate-100');
      expect(cancelBtn.className).toContain('dark:disabled:bg-slate-800/40');
      expect(cancelBtn.className).toContain('disabled:text-slate-400');
      expect(cancelBtn.className).toContain('dark:disabled:text-slate-600');
    });

    it('PosActionRail kaydedilmiş siparişte İptal butonunu etkinleştirir ve canlı tehlike renkleri uygular', () => {
      render(
        <PosActionRail
          hasPersistedOrder={true}
          onDiscountClick={vi.fn()}
          onCancelOrderClick={vi.fn()}
        />
      );

      const cancelBtn = screen.getByTestId('pos-action-btn-cancel');
      expect(cancelBtn).not.toBeDisabled();

      // Açık ve koyu temada tehlike durumunu belirten rose tonları taşımalıdır
      expect(cancelBtn.className).toContain('bg-rose-50');
      expect(cancelBtn.className).toContain('dark:bg-rose-950/70');
      expect(cancelBtn.className).toContain('text-rose-700');
      expect(cancelBtn.className).toContain('dark:text-rose-300');
      expect(cancelBtn.className).toContain('dark:border-rose-800');
    });
  });

  describe('Kriter 4: Ana ekran Yönetim Paneli butonu dolgulu ve yüksek kontrastlıdır', () => {
    it('HomeStatusPanel Yönetim Paneli butonu açık ve koyu temada dolgulu render edilir', () => {
      const mockMetrics = {
        businessDay: { isOpen: false, openedAtTime: null, hasError: false },
        cashSession: { isOpen: false, sessionName: null, hasError: false },
        openOrders: { count: 0, hasError: false },
        kitchenPending: { count: 0, hasError: false },
        deliveryPending: { count: 0, hasError: false },
        tableOccupancy: { occupiedCount: 0, totalCount: 0, hasError: false },
        isLoading: false,
        error: null,
      };

      render(<HomeStatusPanel metrics={mockMetrics} variant="terminal" />, { wrapper: QueryWrapper });

      const mgmtBtn = screen.getByTestId('management-panel-btn');
      expect(mgmtBtn).toBeInTheDocument();

      // Buton sıradan metin gibi kalmamalı; dolgulu sınıflar taşımalıdır
      expect(mgmtBtn.className).toContain('bg-slate-900');
      expect(mgmtBtn.className).toContain('dark:bg-emerald-600');
      expect(mgmtBtn.className).toContain('text-white');
      expect(mgmtBtn.className).toContain('min-h-[48px]');
    });

    it('index.css içindeki genel koyu tema sınıfları Yönetim Paneli buton dolgusunu ezmez', () => {
      const cssPath = path.resolve(__dirname, '../../../src/index.css');
      const cssContent = fs.readFileSync(cssPath, 'utf-8');

      // html.dark [class*="bg-slate-100"] kuralı :not([class*="dark:"]) ile sınırlandırılmış olmalıdır
      expect(cssContent).toMatch(/\[class\*="bg-slate-100"\]:not\(\[class\*="dark:"\]\)/);
    });
  });

  describe('Kriter 5: Bağlantı noktaları ve durum etiketleri (Kapanmış) görünürdür', () => {
    it('HomeStatusPanel "Kapanmış" durumu açık ve koyu temada belirgin sınır ve kontrast taşır', () => {
      const mockMetrics = {
        businessDay: { isOpen: false, openedAtTime: null, hasError: false },
        cashSession: { isOpen: false, sessionName: null, hasError: false },
        openOrders: { count: 0, hasError: false },
        kitchenPending: { count: 0, hasError: false },
        deliveryPending: { count: 0, hasError: false },
        tableOccupancy: { occupiedCount: 0, totalCount: 0, hasError: false },
        isLoading: false,
        error: null,
      };

      render(<HomeStatusPanel metrics={mockMetrics} variant="terminal" />, { wrapper: QueryWrapper });

      const closedBadges = screen.getAllByText('Kapalı');
      expect(closedBadges.length).toBeGreaterThanOrEqual(2);

      closedBadges.forEach((badge) => {
        expect(badge.className).toContain('border');
        expect(badge.className).toContain('border-slate-300');
        expect(badge.className).toContain('dark:border-slate-600');
        expect(badge.className).toContain('bg-slate-200/90');
        expect(badge.className).toContain('dark:bg-slate-800');
      });
    });

    it('OperationalConnectionBadge yalnızca ikon gösterir ve 48px dokunma alanına sahiptir', () => {
      render(<OperationalConnectionBadge />);

      const btn = screen.getByTestId('operational-connection-badge');
      expect(btn.className).toContain('min-h-[48px]');

      // Yalnızca ikon: metin etiketi yok, internet ve şube kutusu ikonları durum taşır
      expect(btn.textContent?.trim()).toBe('');
      expect(screen.getByTestId('connection-internet-icon')).toHaveAttribute('data-online', 'true');
      expect(screen.getByTestId('connection-box-icon')).toBeInTheDocument();
      expect(btn.querySelectorAll('svg').length).toBe(2);
    });
  });
});
