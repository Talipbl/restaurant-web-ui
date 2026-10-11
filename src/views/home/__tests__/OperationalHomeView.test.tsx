import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OperationalHomeView from '../OperationalHomeView';
import type { OperationalMetrics } from '../useOperationalLauncherMetrics';
import { QueryClient as TestQueryClient, QueryClientProvider as TestQueryClientProvider } from '@tanstack/react-query';

const QueryWrapper = ({ children }: { children: React.ReactNode }) => (
  <TestQueryClientProvider client={new TestQueryClient()}>{children}</TestQueryClientProvider>
);

const mockNavigate = vi.fn();
let mockGrantedPermissions: Record<string, boolean> = {
  'Order.Tables.View': true,
  'Order.Orders.Create': true,
  'Order.Orders.View': true,
  'Shared.CashSessions.View': true,
  'Shared.Workspaces.Management': true,
};

let mockMetrics: OperationalMetrics = {
  businessDay: { isOpen: true, openedAtTime: '08:12', hasError: false },
  cashSession: { isOpen: true, sessionName: 'Kasa 1', hasError: false },
  openOrders: { count: 5, hasError: false },
  kitchenPending: { count: 3, hasError: false },
  deliveryPending: { count: 2, hasError: false },
  tableOccupancy: { occupiedCount: 8, totalCount: 18, hasError: false },
  isLoading: false,
};

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useRouterState: () => ({ location: { pathname: '/home' } }),
}));

vi.mock('../useOperationalLauncherMetrics', () => ({
  useOperationalLauncherMetrics: () => mockMetrics,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: (perm: string) => Boolean(mockGrantedPermissions[perm]),
    can: (perm: string) => Boolean(mockGrantedPermissions[perm]),
  }),
}));

vi.mock('../../../context/BranchConnectionContext', () => ({
  useBranchConnection: () => ({
    state: 'online',
    isCatalogStale: false,
  }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({ themeMode: 'light', setThemeMode: vi.fn() }),
}));

vi.mock('../../../config/env', () => ({
  isBoxEnvironment: () => false,
}));

describe('OperationalHomeView (FED-192 Kiosk Launcher)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGrantedPermissions = {
      'Order.Tables.View': true,
      'Order.Orders.Create': true,
      'Order.Orders.View': true,
      'Shared.CashSessions.View': true,
      'Shared.Workspaces.Management': true,
    };
    mockMetrics = {
      businessDay: { isOpen: true, openedAtTime: '08:12', hasError: false },
      cashSession: { isOpen: true, sessionName: 'Kasa 1', hasError: false },
      openOrders: { count: 5, hasError: false },
      kitchenPending: { count: 3, hasError: false },
      deliveryPending: { count: 2, hasError: false },
      tableOccupancy: { occupiedCount: 8, totalCount: 18, hasError: false },
      isLoading: false,
    };
  });

  it('renders all tiles when user has full operational permissions', () => {
    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    expect(screen.getAllByText('Masalar').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Hızlı Satış').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Paket Sipariş').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mutfak').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Siparişler').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kasa').length).toBeGreaterThan(0);
  });

  it('hides cash session tile when user lacks CashSessions permission (e.g. Waiter role)', () => {
    mockGrantedPermissions['Shared.CashSessions.View'] = false;
    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    expect(screen.queryByText('Kasa')).not.toBeInTheDocument();
    expect(screen.getAllByText('Masalar').length).toBeGreaterThan(0);
  });

  it('navigates to specific route with serviceType query params when clicking quick sale or delivery', () => {
    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    const quickSaleBtns = screen.getAllByRole('button', { name: /Hızlı Satış/i });
    fireEvent.click(quickSaleBtns[0]);
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/pos?serviceType=TakeAway' });

    const deliveryBtns = screen.getAllByRole('button', { name: /Paket Sipariş/i });
    fireEvent.click(deliveryBtns[0]);
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/pos?serviceType=Delivery' });
  });

  it('shows management panel button only when user has PERMISSION_WORKSPACE_MANAGEMENT', () => {
    mockGrantedPermissions['Shared.Workspaces.Management'] = true;
    const { rerender } = render(<OperationalHomeView />, { wrapper: QueryWrapper });
    expect(screen.getAllByTestId('management-panel-btn').length).toBeGreaterThan(0);

    mockGrantedPermissions['Shared.Workspaces.Management'] = false;
    rerender(<OperationalHomeView />);
    expect(screen.queryByTestId('management-panel-btn')).not.toBeInTheDocument();
  });

  it('renders "—" and avoids mock fallback values when metrics fail to load', () => {
    mockMetrics = {
      businessDay: { isOpen: false, openedAtTime: null, hasError: true },
      cashSession: { isOpen: false, sessionName: null, hasError: true },
      openOrders: { count: null, hasError: true },
      kitchenPending: { count: null, hasError: true },
      deliveryPending: { count: null, hasError: true },
      tableOccupancy: { occupiedCount: null, totalCount: null, hasError: true },
      isLoading: false,
    };

    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThan(0);
  });

  it('opens device settings inside the operational shell instead of the management settings page', () => {
    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    fireEvent.click(screen.getByTestId('device-settings-btn'));

    expect(screen.getByTestId('device-settings-sheet')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalledWith({ to: '/settings' });
  });

  it('does not show a support button without a real support source', () => {
    render(<OperationalHomeView />, { wrapper: QueryWrapper });

    expect(screen.queryByText('Destek')).not.toBeInTheDocument();
  });
});
