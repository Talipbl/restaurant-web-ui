import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DashboardView from '../DashboardView';
import { dashboardService, OrderStatus, ServiceType } from '../../../api/services';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

let mockBranchSelected = true;
let mockCurrentOu: { id: string; displayName: string } | null = { id: 'ou-1', displayName: 'Nişantaşı Şubesi' };

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
    hasPermission: () => false,
  }),
  useAbp: () => ({
    config: {
      currentUser: { id: 'test-user-id', userName: 'admin', roles: ['admin'] },
    },
  }),
  AbpProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: mockCurrentOu,
    currentOuId: mockCurrentOu?.id ?? null,
    isBranchSelected: mockBranchSelected,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  }),
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'light',
    greeting: 'İyi Günler',
    setTheme: vi.fn(),
  }),
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../api/services/shared/dashboardService', () => ({
  dashboardService: {
    getSnapshot: vi.fn(),
    buildFallbackSnapshot: vi.fn(),
  },
}));

const mockSnapshot = {
  businessDay: {
    businessDate: '2026-08-24',
    isOpen: true,
    openedAt: '2026-08-24T08:00:00Z',
    openedByUserName: 'admin',
  },
  kpis: {
    openOrderCount: 14,
    closedOrderCount: 45,
    grossRevenue: 38450,
    netRevenue: 32000,
    averageTicketAmount: 854.44,
    avgFiredToReadyMinutes: 12.5,
    avgReadyToDeliveredMinutes: 3.2,
    criticalStockCount: 2,
    activeCashSessionCount: 1,
    isCashSessionOpen: true,
    comparison: null,
  },
  hourlySales: [
    { hour: 9, label: '09:00', revenue: 1200, orderCount: 2 },
    { hour: 12, label: '12:00', revenue: 9500, orderCount: 12 },
    { hour: 15, label: '15:00', revenue: 4200, orderCount: 5 },
  ],
  recentOrders: [
    {
      id: 'ord-1',
      orderNumber: '#TR-9001',
      tableNumber: 'Masa 5',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 750,
      creationTime: new Date().toISOString(),
    },
    {
      id: 'ord-2',
      orderNumber: '#TR-9002',
      tableNumber: 'Paket Servis',
      serviceType: ServiceType.Delivery,
      status: OrderStatus.Closed,
      totalAmount: 320,
      creationTime: new Date(Date.now() - 15 * 60000).toISOString(),
    },
  ],
  criticalStocks: [
    {
      ingredientId: 'ing-1',
      ingredientName: 'Taze Somon',
      currentStock: 1.5,
      minThreshold: 5,
      unitName: 'kg',
      isDepleted: false,
    },
  ],
  alerts: [
    {
      id: 'alert-1',
      type: 'system_alert' as const,
      message: '1 hammadde kritik stok eşiğinin altında.',
      severity: 'warning' as const,
      targetRoute: '/ingredients',
    },
  ],
};

describe('DashboardView Component', () => {
  const onNavigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockBranchSelected = true;
    mockCurrentOu = { id: 'ou-1', displayName: 'Nişantaşı Şubesi' };
    vi.mocked(dashboardService.getSnapshot).mockResolvedValue(mockSnapshot);
  });

  it('renders BranchRequiredNotice when no branch is selected', () => {
    mockBranchSelected = false;
    mockCurrentOu = null;

    render(<DashboardView onNavigate={onNavigate} />);

    expect(screen.getByText(/Operasyon Yapabilmek İçin Aktif Şube Seçilmelidir/i)).toBeInTheDocument();
  });

  it('fetches and renders live snapshot KPIs and orders accurately', async () => {
    render(<DashboardView onNavigate={onNavigate} />);

    // Verify loading resolution
    await waitFor(() => {
      expect(screen.getByText(/Operasyonel Durum: Aktif İş Günü/i)).toBeInTheDocument();
    });

    // Check branch subtitle
    expect(screen.getByText(/Nişantaşı Şubesi için anlık canlı operasyon/i)).toBeInTheDocument();

    // Check KPIs
    expect(screen.getByText('14')).toBeInTheDocument(); // Open orders
    expect(screen.getByText(/12.5 dk/i)).toBeInTheDocument(); // Kitchen prep time
    expect(screen.getByText(/Kasa Açık \(1\)/i)).toBeInTheDocument(); // Cash status

    // Check critical stocks
    expect(screen.getByText('Taze Somon')).toBeInTheDocument();
    expect(screen.getByText(/Kalan:/i)).toBeInTheDocument();

    // Check recent orders
    expect(screen.getByText('#TR-9001')).toBeInTheDocument();
    expect(screen.getByText('#TR-9002')).toBeInTheDocument();
    expect(screen.getByText(/Açık \(İşlemde\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Tamamlandı/i)).toBeInTheDocument();
  });

  it('filters recent orders by search query', async () => {
    render(<DashboardView onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText('#TR-9001')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Sipariş no veya masa ara/i);
    fireEvent.change(searchInput, { target: { value: '9002' } });

    expect(screen.queryByText('#TR-9001')).not.toBeInTheDocument();
    expect(screen.getByText('#TR-9002')).toBeInTheDocument();
  });

  it('handles navigation triggers properly', async () => {
    render(<DashboardView onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText(/POS Ekranına Git/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/POS Ekranına Git/i));
    expect(onNavigate).toHaveBeenCalledWith('pos');

    const viewAllOrdersBtn = screen.getByText(/Tüm Siparişleri Görüntüle/i);
    fireEvent.click(viewAllOrdersBtn);
    expect(onNavigate).toHaveBeenCalledWith('orders');
  });

  it('toggles metric view between revenue and orders in hourly chart', async () => {
    render(<DashboardView onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText(/Saatlik Satış Trendi/i)).toBeInTheDocument();
    });

    const orderVolumeBtn = screen.getByRole('button', { name: /Sipariş Adedi/i });
    fireEvent.click(orderVolumeBtn);

    expect(screen.getByText(/Sipariş Hacmi \(Adet\)/i)).toBeInTheDocument();
  });
});
