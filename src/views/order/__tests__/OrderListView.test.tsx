import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrderListView from '../OrderListView';
import {
  orderService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  type OrderDto,
} from '../../../api/services';

const mockNavigate = vi.fn();

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock AbpContext & RestaurantContext
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, defaultVal: string) => defaultVal,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    isBranchSelected: true,
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
  }),
}));

// Mock orderService
vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services')>();
  return {
    ...actual,
    orderService: {
      getList: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
    },
  };
});

const mockSampleOrders: OrderDto[] = [
  {
    id: 'ord-101',
    orderNumber: '#ORD-101',
    organizationUnitId: 'ou-1',
    tableId: 'tbl-1',
    tableNumber: '1',
    serviceType: ServiceType.Table,
    status: OrderStatus.Open,
    totalAmount: 360,
    paidAmount: 180,
    remainingAmount: 180,
    lines: [
      {
        id: 1,
        productId: 'prod-1',
        productName: 'Burger Menü',
        quantity: 2,
        unitPrice: 180,
        lineTotal: 360,
        status: OrderLineStatus.InKitchen,
      },
    ],
    payments: [
      {
        id: 'pay-1',
        type: PaymentType.CreditCard,
        paymentType: PaymentType.CreditCard,
        amount: 180,
        paidAt: '2026-08-15T12:10:00Z',
      },
    ],
    creationTime: '2026-08-15T12:00:00Z',
  },
  {
    id: 'ord-102',
    orderNumber: '#ORD-102',
    organizationUnitId: 'ou-1',
    serviceType: ServiceType.Takeout,
    status: OrderStatus.Closed,
    totalAmount: 90,
    paidAmount: 90,
    remainingAmount: 0,
    lines: [
      {
        id: 2,
        productId: 'prod-2',
        productName: 'Kola 330ml',
        quantity: 2,
        unitPrice: 45,
        lineTotal: 90,
        status: OrderLineStatus.Delivered,
      },
    ],
    payments: [
      {
        id: 'pay-2',
        type: PaymentType.Cash,
        paymentType: PaymentType.Cash,
        amount: 90,
        paidAt: '2026-08-15T12:20:00Z',
      },
    ],
    creationTime: '2026-08-15T12:15:00Z',
  },
];

describe('OrderListView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: mockSampleOrders.length,
      items: [...mockSampleOrders],
    });
  });

  it('renders operational metric cards and orders table with correct details', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
      expect(screen.getByText('#ORD-102')).toBeInTheDocument();
    });

    // Metric cards check
    expect(screen.getByText('Toplam Sipariş')).toBeInTheDocument();
    expect(screen.getByText('Açık Siparişler')).toBeInTheDocument();
    expect(screen.getByText('Tamamlanan Siparişler')).toBeInTheDocument();
    expect(screen.getByText('Tahsil Edilen Ciro')).toBeInTheDocument();
    expect(screen.getByText('Kalan Tahsilat')).toBeInTheDocument();

    // Table row content check
    expect(screen.getByText('Salon (Masa 1)')).toBeInTheDocument();
    expect(screen.getAllByText('Gel-Al').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Açık').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Kapalı').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('360.00 ₺')).toBeInTheDocument();
    expect(screen.getAllByText('180.00 ₺').length).toBeGreaterThanOrEqual(1);
  });

  it('filters orders by status tabs (Açık, Kapalı, İptal)', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
    });

    // Click "Açık" status tab
    const openTab = screen.getByRole('button', { name: /^Açık$/i });
    fireEvent.click(openTab);

    await waitFor(() => {
      expect(orderService.getList).toHaveBeenCalledWith(
        expect.objectContaining({
          status: OrderStatus.Open,
        })
      );
    });

    // Click "Kapalı" status tab
    const closedTab = screen.getByRole('button', { name: /^Kapalı$/i });
    fireEvent.click(closedTab);

    await waitFor(() => {
      expect(orderService.getList).toHaveBeenCalledWith(
        expect.objectContaining({
          status: OrderStatus.Closed,
        })
      );
    });
  });

  it('filters orders by service type selector', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
    });

    // Select Takeout (Gel-Al = 2)
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: String(ServiceType.Takeout) } });

    await waitFor(() => {
      expect(orderService.getList).toHaveBeenCalledWith(
        expect.objectContaining({
          serviceType: ServiceType.Takeout,
        })
      );
    });
  });

  it('searches orders client-side by order number or product name', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
      expect(screen.getByText('#ORD-102')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Sipariş no veya masa ile ara...');
    fireEvent.change(searchInput, { target: { value: '101' } });

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
      expect(screen.queryByText('#ORD-102')).not.toBeInTheDocument();
    });
  });

  it('navigates to order detail when clicking "Detay" button', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByTestId('view-detail-ord-101')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('view-detail-ord-101'));

    expect(mockNavigate).toHaveBeenCalledWith({
      to: '/orders/ord-101',
    });
  });

  it('navigates to POS terminal with orderId search query when clicking "POS\'ta Aç" on open order', async () => {
    render(<OrderListView />);

    await waitFor(() => {
      expect(screen.getByTestId('continue-pos-ord-101')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('continue-pos-ord-101'));

    expect(mockNavigate).toHaveBeenCalledWith({
      to: '/pos',
      search: { orderId: 'ord-101' },
    });
  });
});
