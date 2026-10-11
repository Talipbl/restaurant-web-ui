import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OperationalHomeView from '../../views/home/OperationalHomeView';
import { HomeStatusPanel } from '../../views/home/components/HomeStatusPanel';
import { TouchTile } from '../../components/touch/TouchTile';
import { OPERATIONAL_LAUNCHER_TILES } from '../../config/navigation';
import type { OperationalMetrics } from '../../views/home/useOperationalLauncherMetrics';
import trLocale from '../../locales/tr.json';
import enLocale from '../../locales/en.json';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const mockNavigate = vi.fn();
const mockMetrics: OperationalMetrics = {
  businessDay: { isOpen: true, openedAtTime: '08:00', hasError: false },
  cashSession: { isOpen: true, sessionName: 'Kasa 1', hasError: false },
  openOrders: { count: 3, hasError: false },
  kitchenPending: { count: 4, hasError: false },
  deliveryPending: { count: 1, hasError: false },
  tableOccupancy: { occupiedCount: 5, totalCount: 20, hasError: false },
  isLoading: false,
};

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: '/home' } }),
}));

vi.mock('../../views/home/useOperationalLauncherMetrics', () => ({
  useOperationalLauncherMetrics: () => mockMetrics,
}));

// Gerçek tr.json yerelleştirmesini kullanan mock
vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => (trLocale as Record<string, string>)[key] || def || key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({ state: 'online', isCatalogStale: false }),
}));

vi.mock('../../config/env', () => ({
  isBoxEnvironment: () => false,
}));

describe('FED-205: Operational Home Mockup Alignment & Design Contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Kart Başlıkları ve Yerelleştirme Sözleşmesi', () => {
    it('uses dedicated short title localization keys in tr.json and en.json', () => {
      // tr.json doğrulaması
      expect(trLocale.TablesTileTitle).toBe('Masalar');
      expect(trLocale.QuickSaleTileTitle).toBe('Hızlı Satış');
      expect(trLocale.DeliveryTileTitle).toBe('Paket Sipariş');
      expect(trLocale.KdsTileTitle).toBe('Mutfak');
      expect(trLocale.OrdersTileTitle).toBe('Siparişler');
      expect(trLocale.CashSessionsTileTitle).toBe('Kasa');

      // en.json doğrulaması
      expect(enLocale.TablesTileTitle).toBe('Tables');
      expect(enLocale.QuickSaleTileTitle).toBe('Quick Sale');
      expect(enLocale.DeliveryTileTitle).toBe('Delivery');
      expect(enLocale.KdsTileTitle).toBe('Kitchen');
      expect(enLocale.OrdersTileTitle).toBe('Orders');
      expect(enLocale.CashSessionsTileTitle).toBe('Cash');
    });

    it('does not render long multi-word menu names on launcher cards', () => {
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      // Menü adları kartlarda asla yer almamalı
      expect(screen.queryByText('Masa Düzeni & Salon')).not.toBeInTheDocument();
      expect(screen.queryByText('Mutfak Ekranı (KDS)')).not.toBeInTheDocument();
      expect(screen.queryByText('Siparişler & Geçmiş')).not.toBeInTheDocument();

      // Kısa mockup adları tek satır olarak görünmeli
      expect(screen.getByText('Masalar')).toBeInTheDocument();
      expect(screen.getByText('Hızlı Satış')).toBeInTheDocument();
      expect(screen.getByText('Paket Sipariş')).toBeInTheDocument();
      expect(screen.getByText('Mutfak')).toBeInTheDocument();
      expect(screen.getByText('Siparişler')).toBeInTheDocument();
      expect(screen.getByText('Kasa')).toBeInTheDocument();
    });

    it('applies truncate and text-ellipsis classes to TouchTile title ensuring single line fit', () => {
      render(
        <TouchTile
          title="Çok Uzun Deneme Başlığı Kart Hizalamasını Bozmayacak Şekilde Tek Satıra Sığmalıdır"
          subtitle="Açıklama"
        />,
      );

      const titleEl = screen.getByTestId('touch-tile-title');
      expect(titleEl.className).toContain('truncate');
      expect(titleEl.className).toContain('leading-tight');
      expect(titleEl.parentElement?.className).toContain('min-w-0');
    });
  });

  describe('2. İkonların Tek Ana Renk Tonu Sözleşmesi', () => {
    it('configures all launcher tiles with primary variant in navigation registry', () => {
      for (const tile of OPERATIONAL_LAUNCHER_TILES) {
        expect(tile.variant).toBe('primary');
      }
    });

    it('renders all launcher tiles with consistent primary color tone', () => {
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      const iconBoxes = screen.getAllByTestId('touch-tile-icon-box');
      expect(iconBoxes.length).toBe(OPERATIONAL_LAUNCHER_TILES.length);

      // Tüm ikon kutularının aynı birincil renkte (#0284C7) olduğunu doğrula
      for (const box of iconBoxes) {
        expect(box.style.color).toBe('rgb(2, 132, 199)');
        expect(box.style.backgroundColor).toBe('rgba(2, 132, 199, 0.13)');
      }
    });
  });

  describe('3. Saat Tipografisi Sözleşmesi (Mockup İnce Inter & Tabular-Nums)', () => {
    it('renders terminal clock with font-sans, font-extralight, tabular-nums and without font-mono', () => {
      render(
        <HomeStatusPanel metrics={mockMetrics} variant="terminal" />,
        { wrapper: QueryWrapper },
      );

      const clockEl = screen.getByTestId('status-panel-clock');
      expect(clockEl).toBeInTheDocument();

      // font-mono KESİNLİKLE bulunmamalı
      expect(clockEl.className).not.toContain('font-mono');

      // Inter (font-sans) ve ince ağırlık (font-extralight) ile tabular-nums bulunmalı
      expect(clockEl.className).toContain('font-sans');
      expect(clockEl.className).toContain('font-extralight');
      expect(clockEl.className).toContain('tabular-nums');
      expect(clockEl.className).toContain('tracking-tight');
    });

    it('renders tablet and phone clocks without font-mono and with tabular-nums font-sans', () => {
      const { rerender } = render(
        <HomeStatusPanel metrics={mockMetrics} variant="tablet" />,
        { wrapper: QueryWrapper },
      );

      let clockEl = screen.getByTestId('status-panel-clock');
      expect(clockEl.className).not.toContain('font-mono');
      expect(clockEl.className).toContain('font-sans');
      expect(clockEl.className).toContain('tabular-nums');

      rerender(<HomeStatusPanel metrics={mockMetrics} variant="phone" />);
      clockEl = screen.getByTestId('status-panel-clock');
      expect(clockEl.className).not.toContain('font-mono');
      expect(clockEl.className).toContain('font-sans');
      expect(clockEl.className).toContain('tabular-nums');
    });
  });
});
