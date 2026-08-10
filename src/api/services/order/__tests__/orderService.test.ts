import { describe, it, expect } from 'vitest';
import { orderService, getOrderPaidAmount, getOrderRemainingAmount, OrderStatus, ServiceType, PaymentType } from '../orderService';

describe('orderService & helpers', () => {
  it('calculates paid amount from payments array when paidAmount is missing', () => {
    const mockOrder: any = {
      id: 'order-1',
      totalAmount: 150,
      payments: [
        { id: 1, amount: 50, type: PaymentType.Cash },
        { id: 2, amount: 30, type: PaymentType.CreditCard },
      ],
    };

    expect(getOrderPaidAmount(mockOrder)).toBe(80);
    expect(getOrderRemainingAmount(mockOrder)).toBe(70);
  });

  it('uses direct paidAmount when backend returns it', () => {
    const mockOrder: any = {
      id: 'order-2',
      totalAmount: 200,
      paidAmount: 120,
      remainingAmount: 80,
      payments: [],
    };

    expect(getOrderPaidAmount(mockOrder)).toBe(120);
    expect(getOrderRemainingAmount(mockOrder)).toBe(80);
  });
});
