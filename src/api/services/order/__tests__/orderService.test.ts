import { beforeEach, describe, it, expect, vi } from 'vitest';
import { getOrderPaidAmount, getOrderRemainingAmount, orderService, PaymentType } from '../orderService';
import apiClient from '../../../apiClient';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

describe('orderService & helpers', () => {
  beforeEach(() => vi.clearAllMocks());

  it('adds a variant line without sending a client-side price', async () => {
    const input = {
      productVariantId: 'variant-1',
      quantity: 2,
      selectedModifierOptionIds: ['option-1'],
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { id: 'order-1' } });

    await orderService.addLine('order-1', input);

    expect(apiClient.post).toHaveBeenCalledWith('/order/orders/order-1/lines', input);
    expect(apiClient.post).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ unitPrice: expect.anything() })
    );
  });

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
