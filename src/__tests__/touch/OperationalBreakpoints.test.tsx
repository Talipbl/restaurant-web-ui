import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { setViewportWidth } from './touchTestUtils';
import OperationalHomeView from '../../views/home/OperationalHomeView';
import PosTerminalView from '../../views/pos/PosTerminalView';
import { QueryClient as TestQueryClient, QueryClientProvider as TestQueryClientProvider } from '@tanstack/react-query';

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <TestQueryClientProvider client={new TestQueryClient()}>{children}</TestQueryClientProvider>
);

// TanStack Router Mock
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

// Context Mock'ları
vi.mock('../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  }),
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
    hasPermission: () => true,
  }),
  AbpProvider: ({ children }: { children: React.ReactNode }) => children,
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

// POS Servis Mock'ları
vi.mock('../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    categoryService: {
      getList: vi.fn().mockResolvedValue({
        items: [{ id: 'cat-1', name: 'İçecekler', displayOrder: 1, colorHex: '#ff0000' }],
      }),
    },
    productService: {
      getList: vi.fn().mockResolvedValue({
        items: [{ id: 'prod-1', name: 'Kola', price: 50, categoryId: 'cat-1' }],
      }),
      getAvailableProducts: vi.fn().mockResolvedValue([
        { id: 'prod-1', name: 'Kola', price: 50, categoryId: 'cat-1' },
      ]),
    },
    tableService: {
      getList: vi.fn().mockResolvedValue({
        items: [{ id: 'tbl-1', tableNumber: 'M-1', status: 'Available' }],
      }),
    },
    productBarcodeService: {
      lookup: vi.fn().mockResolvedValue(null),
      getByVariantId: vi.fn().mockResolvedValue([]),
    },
    modifierGroupService: {
      getProductGroupsForBranch: vi.fn().mockResolvedValue([]),
    },
    orderService: {
      getList: vi.fn().mockResolvedValue({ items: [] }),
      get: vi.fn(),
      create: vi.fn(),
      addLine: vi.fn(),
      removeLine: vi.fn(),
      fireLines: vi.fn(),
      markLinesDelivered: vi.fn(),
      compLine: vi.fn(),
      wasteLine: vi.fn(),
      cancel: vi.fn(),
    },
  };
});

describe('Operasyon Ekranları Kırılım Testleri (FED-195: 390px, 800px, 1280px)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('OperationalHomeView Kırılım Davranışları', () => {
    it('1280px Genişlik (Terminal): Yalnızca terminal düzeni render edilmeli, tablet ve telefon gizlenmelidir', () => {
      setViewportWidth(1280);
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByTestId('home-terminal-layout')).toBeInTheDocument();
      expect(screen.queryByTestId('home-tablet-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('home-phone-layout')).not.toBeInTheDocument();
    });

    it('800px Genişlik (Tablet): Yalnızca tablet düzeni render edilmeli, terminal ve telefon gizlenmelidir', () => {
      setViewportWidth(800);
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByTestId('home-tablet-layout')).toBeInTheDocument();
      expect(screen.queryByTestId('home-terminal-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('home-phone-layout')).not.toBeInTheDocument();
    });

    it('390px Genişlik (Telefon): Yalnızca telefon düzeni render edilmeli, tablet ve terminal gizlenmelidir', () => {
      setViewportWidth(390);
      render(<OperationalHomeView />, { wrapper: QueryWrapper });

      expect(screen.getByTestId('home-phone-layout')).toBeInTheDocument();
      expect(screen.queryByTestId('home-terminal-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('home-tablet-layout')).not.toBeInTheDocument();
    });
  });

  describe('PosTerminalView Kırılım Davranışları', () => {
    it('1280px Genişlik (Terminal): Sol dikey aksiyon rayı, 360px sepet ve dikey kategori rayı ile pos-terminal-layout aktif olmalıdır', async () => {
      setViewportWidth(1280);
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-terminal-layout')).toBeInTheDocument();
      });

      expect(screen.queryByTestId('pos-tablet-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-phone-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-mobile-cart-bar')).not.toBeInTheDocument();
    });

    it('800px Genişlik (Tablet): Üst yatay kategori çubuğu ve 330px sepet ile pos-tablet-layout aktif olmalıdır', async () => {
      setViewportWidth(800);
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-tablet-layout')).toBeInTheDocument();
      });

      expect(screen.queryByTestId('pos-terminal-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-phone-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-mobile-cart-bar')).not.toBeInTheDocument();
    });

    it('390px Genişlik (Telefon): pos-phone-layout ve 64px alt sepet çubuğu (pos-mobile-cart-bar) aktif olmalıdır', async () => {
      setViewportWidth(390);
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-phone-layout')).toBeInTheDocument();
      });

      expect(screen.getByTestId('pos-mobile-cart-bar')).toBeInTheDocument();
      expect(screen.queryByTestId('pos-terminal-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-tablet-layout')).not.toBeInTheDocument();
    });
  });
});
