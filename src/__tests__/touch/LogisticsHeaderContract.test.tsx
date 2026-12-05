import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LogisticsHeader, { LOGISTICS_TABS } from '../../components/layout/LogisticsHeader';
import OperationalHomeView from '../../views/home/OperationalHomeView';
import {
  PERMISSION_WORKSPACE_MANAGEMENT,
  PERMISSION_LOGISTICS_ANY,
  OPERATIONAL_LAUNCHER_TILES,
} from '../../config/navigation';
import trLocale from '../../locales/tr.json';
import enLocale from '../../locales/en.json';
import fs from 'fs';
import path from 'path';

// TanStack Router Mock
const mockNavigate = vi.fn();
let currentPathname = '/goods-receipts';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useRouterState: ({ select }: { select?: (s: any) => any } = {}) =>
    select ? select({ location: { pathname: currentPathname } }) : { location: { pathname: currentPathname } },
  Link: ({ children, to, title, 'aria-label': ariaLabel, ...props }: any) => (
    <a href={to} title={title} aria-label={ariaLabel} {...props}>
      {children}
    </a>
  ),
}));

// Mock Box Environment
let isBoxEnvMock = false;
vi.mock('../../config/env', () => ({
  isBoxEnvironment: () => isBoxEnvMock,
}));

// Mock Abp Context & Permissions
let grantedPermissions: string[] = [];
vi.mock('../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => (trLocale as Record<string, string>)[key] || def || key,
    currentLanguage: 'tr',
    changeLanguage: vi.fn(),
  }),
  usePermission: () => ({
    isGranted: (p: string) => grantedPermissions.includes(p),
    can: (p: string) => grantedPermissions.includes(p),
  }),
}));

// Mock Branch Connection
vi.mock('../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    state: 'online',
    boxStatus: null,
    pendingCount: 0,
    oldestPendingAgeSeconds: null,
    isCatalogStale: false,
    isChecking: false,
    lastCheckedAt: new Date(),
    refresh: vi.fn(),
  }),
}));

// Mock Theme & Restaurant Contexts
vi.mock('../../context/ThemeContext', () => ({
  useTheme: () => ({
    themeMode: 'light',
    effectiveTheme: 'light',
    cycleThemeMode: vi.fn(),
  }),
}));

vi.mock('../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Merkez Depo' },
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
  }),
}));

vi.mock('../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: { id: 'user-1', name: 'Depo Sorumlusu', userName: 'depo' },
  }),
}));

vi.mock('../../views/home/useOperationalLauncherMetrics', () => ({
  useOperationalLauncherMetrics: () => ({
    tableOccupancy: { occupiedCount: 0, totalCount: 10, hasError: false },
    deliveryPending: { count: 0, hasError: false },
    kitchenPending: { count: 0, hasError: false },
    openOrders: { count: 0, hasError: false },
    cashSession: { isOpen: false, sessionName: '', hasError: false },
    businessDay: { isOpen: true, hasError: false },
    isLoading: false,
  }),
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

describe('FED-207: Logistics Header & Launcher Access Contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isBoxEnvMock = false;
    currentPathname = '/goods-receipts';
    // Varsayılan olarak tüm lojistik izinleri açık
    grantedPermissions = [...PERMISSION_LOGISTICS_ANY];
  });

  describe('1. Ana Ekran (/home) Lojistik Kartı Kabul Kriteri', () => {
    it('shows "Depo & Mal Kabul" launcher tile when user has any logistics permission', () => {
      // Yalnızca mal kabul izni olan kullanıcı
      grantedPermissions = ['Warehouse.GoodsReceipts.View'];
      renderWithProviders(<OperationalHomeView />);

      const logisticsTile = screen.getByText('Depo & Mal Kabul');
      expect(logisticsTile).toBeInTheDocument();
      expect(screen.getByText('Mal kabul ve stok hareketleri')).toBeInTheDocument();
    });

    it('navigates to /goods-receipts when logistics launcher tile is clicked', () => {
      grantedPermissions = ['Procurement.PurchaseOrders.View'];
      renderWithProviders(<OperationalHomeView />);

      const logisticsTile = screen.getByText('Depo & Mal Kabul');
      fireEvent.click(logisticsTile);

      expect(mockNavigate).toHaveBeenCalledWith({ to: '/goods-receipts' });
    });

    it('hides "Depo & Mal Kabul" launcher tile when user has NO logistics permissions', () => {
      // Yalnızca POS izni olan garson
      grantedPermissions = ['POS.Terminal.Access'];
      renderWithProviders(<OperationalHomeView />);

      expect(screen.queryByText('Depo & Mal Kabul')).not.toBeInTheDocument();
    });

    it('has valid localization keys in tr.json and en.json for logistics launcher tile', () => {
      expect(trLocale.LogisticsTileTitle).toBe('Depo & Mal Kabul');
      expect(trLocale.LogisticsTileSubtitle).toBe('Mal kabul ve stok hareketleri');
      expect(enLocale.LogisticsTileTitle).toBe('Warehouse & Logistics');
      expect(enLocale.LogisticsTileSubtitle).toBe('Goods receipts & stock transfers');
    });
  });

  describe('2. "Yönetim" Düğmesi Güvenlik Kısıtı (Shared.Workspaces.Management)', () => {
    it('renders management button when user has Shared.Workspaces.Management permission', () => {
      grantedPermissions = [...PERMISSION_LOGISTICS_ANY, PERMISSION_WORKSPACE_MANAGEMENT];
      renderWithProviders(<LogisticsHeader />);

      const mgmtBtn = screen.getByTestId('logistics-management-btn');
      expect(mgmtBtn).toBeInTheDocument();

      fireEvent.click(mgmtBtn);
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/dashboard' });
    });

    it('strictly hides management button when user lacks Shared.Workspaces.Management permission', () => {
      // Sadece depo personeli, yönetim yetkisi yok
      grantedPermissions = [...PERMISSION_LOGISTICS_ANY];
      renderWithProviders(<LogisticsHeader />);

      expect(screen.queryByTestId('logistics-management-btn')).not.toBeInTheDocument();
    });
  });

  describe('3. "POS / Ana Ekran" Düğmesi Rotası ve Erişilebilirliği', () => {
    it('navigates to /home when POS home button is clicked', () => {
      renderWithProviders(<LogisticsHeader />);

      const homeBtn = screen.getByTestId('logistics-home-btn');
      expect(homeBtn).toBeInTheDocument();
      expect(homeBtn).toHaveAttribute('aria-label');

      fireEvent.click(homeBtn);
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/home' });
    });
  });

  describe('4. Sekmelerin İzin ve Kutu (availableInBox) Filtrelemesi', () => {
    it('filters out tabs when user lacks required permission', () => {
      // Yalnızca Mal Kabul ve Satın Alma izinleri var, Üretim ve Tedarikçi İade yok
      grantedPermissions = ['Warehouse.GoodsReceipts.View', 'Procurement.PurchaseOrders.View'];
      renderWithProviders(<LogisticsHeader />);

      expect(screen.getByTestId('logistics-tab-goods-receipts')).toBeInTheDocument();
      expect(screen.getByTestId('logistics-tab-purchase-orders')).toBeInTheDocument();

      // İzni olmayanlar görünmemeli
      expect(screen.queryByTestId('logistics-tab-supplier-returns')).not.toBeInTheDocument();
      expect(screen.queryByTestId('logistics-tab-stock-counts')).not.toBeInTheDocument();
      expect(screen.queryByTestId('logistics-tab-stock-transfers')).not.toBeInTheDocument();
      expect(screen.queryByTestId('logistics-tab-production-orders')).not.toBeInTheDocument();
      expect(screen.queryByTestId('logistics-tab-suppliers')).not.toBeInTheDocument();
    });

    it('hides tabs not available in box environment (availableInBox: false)', () => {
      isBoxEnvMock = true; // Şube kutusu ortamı
      grantedPermissions = [...PERMISSION_LOGISTICS_ANY]; // Tüm izinler açık olsa bile

      renderWithProviders(<LogisticsHeader />);

      // Order suggestions availableInBox: false olduğu için kutuda gizlenmeli
      expect(screen.queryByTestId('logistics-tab-order-suggestions')).not.toBeInTheDocument();

      // Kutuya uygun diğer sekmeler görünmeli
      expect(screen.getByTestId('logistics-tab-goods-receipts')).toBeInTheDocument();
      expect(screen.getByTestId('logistics-tab-purchase-orders')).toBeInTheDocument();
    });

    it('shows cloud-only tabs when in cloud environment with proper permissions', () => {
      isBoxEnvMock = false; // Bulut ortamı
      grantedPermissions = [...PERMISSION_LOGISTICS_ANY, 'Procurement.OrderSuggestions.View'];

      renderWithProviders(<LogisticsHeader />);

      expect(screen.getByTestId('logistics-tab-order-suggestions')).toBeInTheDocument();
    });
  });

  describe('5. Erişilebilirlik ve CSS Düzeni Sözleşmesi', () => {
    it('provides aria-label for all interactive tab links and action buttons', () => {
      renderWithProviders(<LogisticsHeader />);

      const nav = screen.getByRole('navigation', { name: /Depo ve Lojistik Ekranları/i });
      expect(nav).toBeInTheDocument();

      const tabs = screen.getAllByRole('link');
      tabs.forEach((tab) => {
        expect(tab).toHaveAttribute('aria-label');
      });

      const buttons = screen.getAllByRole('button');
      buttons.forEach((btn) => {
        expect(btn).toHaveAttribute('aria-label');
      });
    });

    it('verifies index.css defines nowrap for header and max 64px on mobile', () => {
      const cssPath = path.resolve(__dirname, '../../index.css');
      const cssContent = fs.readFileSync(cssPath, 'utf8');

      // .logistics-top-header flex-wrap: nowrap kuralı
      expect(cssContent).toMatch(/\.logistics-top-header[\s\S]*?flex-wrap:\s*nowrap;/);

      // .logistics-tabs-nav flex: 1 ve min-width: 0 kuralı
      expect(cssContent).toMatch(/\.logistics-tabs-nav[\s\S]*?flex:\s*1;/);
      expect(cssContent).toMatch(/\.logistics-tabs-nav[\s\S]*?min-width:\s*0;/);

      // Mobilde max 64px kuralı
      expect(cssContent).toMatch(/@media\s*\(max-width:\s*640px\)[\s\S]*?\.logistics-top-header[\s\S]*?max-height:\s*64px;/);
    });
  });
});
