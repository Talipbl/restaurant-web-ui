import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PaymentDrawer from '../PaymentDrawer';
import {
  orderService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  type OrderDto,
} from '../../../api/services';

// Mock AbpContext
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, defaultVal: string) => defaultVal,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({ isGranted: () => false }),
}));

// Mock orderService
vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services')>();
  return {
    ...actual,
    orderService: {
      addPayment: vi.fn(),
      applyDiscount: vi.fn(),
      close: vi.fn(),
    },
  };
});

const mockOrderUnpaid: OrderDto = {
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
      productVariantId: 'variant-1',
      quantity: 2,
      unitPrice: 180,
      lineTotal: 360,
      status: OrderLineStatus.Delivered,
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
};

const mockOrderPaidWithDeliveredLines: OrderDto = {
  id: 'ord-102',
  orderNumber: '#ORD-102',
  organizationUnitId: 'ou-1',
  tableId: 'tbl-2',
  tableNumber: '2',
  serviceType: ServiceType.Table,
  status: OrderStatus.Open,
  totalAmount: 180,
  paidAmount: 180,
  remainingAmount: 0,
  lines: [
    {
      id: 2,
      productVariantId: 'variant-1',
      quantity: 1,
      unitPrice: 180,
      lineTotal: 180,
      status: OrderLineStatus.Delivered,
    },
  ],
  payments: [
    {
      id: 'pay-2',
      type: PaymentType.Cash,
      paymentType: PaymentType.Cash,
      amount: 180,
      paidAt: '2026-08-15T12:15:00Z',
    },
  ],
  creationTime: '2026-08-15T12:00:00Z',
};

const mockOrderPaidWithKitchenLines: OrderDto = {
  id: 'ord-103',
  orderNumber: '#ORD-103',
  organizationUnitId: 'ou-1',
  tableId: 'tbl-3',
  tableNumber: '3',
  serviceType: ServiceType.Table,
  status: OrderStatus.Open,
  totalAmount: 180,
  paidAmount: 180,
  remainingAmount: 0,
  lines: [
    {
      id: 3,
      productVariantId: 'variant-1',
      quantity: 1,
      unitPrice: 180,
      lineTotal: 180,
      status: OrderLineStatus.InKitchen, // Non-terminal line!
    },
  ],
  payments: [
    {
      id: 'pay-3',
      type: PaymentType.Cash,
      paymentType: PaymentType.Cash,
      amount: 180,
      paidAt: '2026-08-15T12:15:00Z',
    },
  ],
  creationTime: '2026-08-15T12:00:00Z',
};

describe('PaymentDrawer Component', () => {
  const mockOnClose = vi.fn();
  const mockOnPaymentAdded = vi.fn();
  const mockOnOrderClosed = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders financial summary with total amount, paid amount, and remaining balance', () => {
    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    expect(screen.getByText('Ödeme & Tahsilat')).toBeInTheDocument();
    expect(screen.getAllByText('360.00 ₺').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('180.00 ₺').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('payment-amount-input')).toHaveValue(180);
  });

  it('supports quick split buttons (1/2, 1/3, 1/4) and resets to full', () => {
    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    const input = screen.getByTestId('payment-amount-input');

    // Click 1/2
    fireEvent.click(screen.getByRole('button', { name: '1/2' }));
    expect(input).toHaveValue(90);

    // Click 1/3
    fireEvent.click(screen.getByRole('button', { name: '1/3' }));
    expect(input).toHaveValue(60);

    // Click 1/1 (Tam)
    fireEvent.click(screen.getByRole('button', { name: '1/1 (Tam)' }));
    expect(input).toHaveValue(180);
  });

  it('supports quick banknote button (+100 ₺)', () => {
    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    const input = screen.getByTestId('payment-amount-input');
    fireEvent.click(screen.getByRole('button', { name: '+100 ₺' }));
    expect(input).toHaveValue(100);
  });

  it('validates that entered payment amount cannot exceed remaining balance', () => {
    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    const input = screen.getByTestId('payment-amount-input');
    fireEvent.change(input, { target: { value: '250' } });

    expect(screen.getByText('Ödeme tutarı kalan bakiyeyi aşamaz.')).toBeInTheDocument();
    expect(screen.getByTestId('submit-payment-btn')).toBeDisabled();
  });

  it('submits payment with optional tip via orderService.addPayment', async () => {
    const updatedOrder: OrderDto = {
      ...mockOrderUnpaid,
      paidAmount: 360,
      remainingAmount: 0,
      payments: [
        ...mockOrderUnpaid.payments,
        {
          id: 'pay-new',
          type: PaymentType.Cash,
          paymentType: PaymentType.Cash,
          amount: 180,
          tip: 18,
          paidAt: '2026-08-15T12:25:00Z',
        },
      ],
    };

    vi.mocked(orderService.addPayment).mockResolvedValue(updatedOrder);

    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    // Select Cash (Nakit)
    fireEvent.click(screen.getByTestId(`payment-type-btn-${PaymentType.Cash}`));

    // Select %10 Tip
    fireEvent.click(screen.getByTestId('tip-btn-10'));

    // Click submit
    const submitBtn = screen.getByTestId('submit-payment-btn');
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(orderService.addPayment).toHaveBeenCalledWith('ord-101', {
        paymentType: PaymentType.Cash,
        amount: 180,
        tip: 18,
      });
      expect(mockOnPaymentAdded).toHaveBeenCalledWith(updatedOrder);
    });
  });

  it('explains when cash payment is rejected because the cashier session is closed', async () => {
    vi.mocked(orderService.addPayment).mockRejectedValue({
      response: { data: { error: { code: 'Shared:CashSession:NotOpen' } } },
    });

    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderUnpaid}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    fireEvent.click(screen.getByTestId(`payment-type-btn-${PaymentType.Cash}`));
    fireEvent.click(screen.getByTestId('submit-payment-btn'));

    expect(await screen.findByText('Nakit tahsilat için kendi kasa oturumunuzu açmanız gerekir.')).toBeInTheDocument();
  });

  it('enables "Siparişi Kapat" when remaining balance is 0 and all lines are delivered', async () => {
    vi.mocked(orderService.close).mockResolvedValue({
      ...mockOrderPaidWithDeliveredLines,
      status: OrderStatus.Closed,
    });

    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderPaidWithDeliveredLines}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    expect(screen.getByText('Tüm ödemeler alındı ve satırlar teslim edildi. Sipariş kapatmaya hazır.')).toBeInTheDocument();

    const closeBtn = screen.getByTestId('drawer-close-order-btn');
    expect(closeBtn).toBeEnabled();

    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(orderService.close).toHaveBeenCalledWith('ord-102');
      expect(mockOnOrderClosed).toHaveBeenCalled();
    });
  });

  it('blocks "Siparişi Kapat" and shows non-terminal lines warning when kitchen lines remain', () => {
    render(
      <PaymentDrawer
        isOpen={true}
        order={mockOrderPaidWithKitchenLines}
        onClose={mockOnClose}
        onPaymentAdded={mockOnPaymentAdded}
        onOrderClosed={mockOnOrderClosed}
      />
    );

    expect(screen.getByText(/Kapatmak için mutfaktaki\/hazır bekleyen 1 satırın teslim edilmesi gerekir/i)).toBeInTheDocument();

    const closeBtn = screen.getByTestId('drawer-close-order-btn');
    expect(closeBtn).toBeDisabled();
  });
});
