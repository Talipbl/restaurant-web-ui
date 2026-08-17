import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { QuickPaymentModal } from '../QuickPaymentModal';

const permissionState = vi.hoisted(() => ({ canApplyDiscount: false }));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: (_key: string, fallback?: string) => fallback ?? _key }),
  usePermission: () => ({
    isGranted: (permission: string) => permission === 'Order.Orders.ApplyDiscount' && permissionState.canApplyDiscount,
  }),
}));

describe('QuickPaymentModal permission behavior', () => {
  it('hides the manual discount action and submits zero discount without ApplyDiscount permission', () => {
    permissionState.canApplyDiscount = false;
    const onConfirmPayment = vi.fn();

    render(
      <QuickPaymentModal
        isOpen
        orderName="Masa 1"
        totalAmount={100}
        onClose={vi.fn()}
        onConfirmPayment={onConfirmPayment}
      />,
    );

    expect(screen.queryByText('Hızlı İndirim Uygula')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ödemeyi Tamamla ve Kapat' }));

    expect(onConfirmPayment).toHaveBeenCalledWith(expect.any(Number), 0, true);
  });
});
