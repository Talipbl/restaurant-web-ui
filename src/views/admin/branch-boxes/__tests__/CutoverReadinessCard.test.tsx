import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import CutoverReadinessCard from '../components/CutoverReadinessCard';
import type { CutoverReadinessBlocker } from '../../../../api/services/sync/cutoverAuthorizationService';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, fallback: string) => fallback,
  }),
}));

describe('CutoverReadinessCard', () => {
  it('renders blocking state when open orders or cash sessions exist', () => {
    const readiness = {
      openOrderCount: 3,
      openCashSessionCount: 1,
      isBusinessDayOpen: true,
      boxStatus: 'Enrolled',
      saleEnabledProductCount: 10,
      insufficientStockProductCount: 0,
      blockers: ['OpenOrders', 'OpenCashSessions', 'BusinessDayOpen'] as CutoverReadinessBlocker[],
      isSatisfied: false,
    };

    render(
      <CutoverReadinessCard
        readiness={readiness}
        canApprove={true}
        hasOpenApproval={false}
      />
    );

    expect(screen.getByText('Geçiş Önkoşul Hazırlığı')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('İş Günü Açık')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Geçişe engel açık işlemler bulunmaktadır. Lütfen şubenizdeki açık siparişleri tamamlayıp kasa ve iş gününü kapatın.'
      )
    ).toBeInTheDocument();
    // Approve button should NOT be rendered when not satisfied
    expect(screen.queryByText('Geçişi Onayla')).not.toBeInTheDocument();
  });

  it('renders satisfied state and enables approve button when all conditions are closed', () => {
    const readiness = {
      openOrderCount: 0,
      openCashSessionCount: 0,
      isBusinessDayOpen: false,
      boxStatus: 'Enrolled',
      saleEnabledProductCount: 10,
      insufficientStockProductCount: 0,
      blockers: [],
      isSatisfied: true,
    };

    const handleApprove = vi.fn();

    render(
      <CutoverReadinessCard
        readiness={readiness}
        canApprove={true}
        hasOpenApproval={false}
        onApproveClick={handleApprove}
      />
    );

    expect(screen.getByText('Tüm önkoşullar sağlandı. Geçiş onaylanabilir.')).toBeInTheDocument();
    const approveBtn = screen.getByText('Geçişi Onayla');
    expect(approveBtn).toBeInTheDocument();

    fireEvent.click(approveBtn);
    expect(handleApprove).toHaveBeenCalledTimes(1);
  });

  it('kayıtsız kutu ve satışa açık ürün yokluğu engel, yetersiz stok uyarı olarak görünür', () => {
    render(
      <CutoverReadinessCard
        readiness={{
          openOrderCount: 0,
          openCashSessionCount: 0,
          isBusinessDayOpen: false,
          boxStatus: 'Pending',
          saleEnabledProductCount: 0,
          insufficientStockProductCount: 4,
          blockers: ['BoxNotEnrolled', 'NoSaleEnabledProducts'],
          isSatisfied: false,
        }}
      />
    );

    expect(screen.getByTestId('readiness-box')).toHaveAttribute('data-state', 'rose');
    expect(screen.getByTestId('readiness-products')).toHaveAttribute('data-state', 'rose');
    expect(screen.getByTestId('readiness-stock')).toHaveAttribute('data-state', 'amber');
    expect(screen.getByTestId('readiness-stock')).toHaveTextContent('4');
  });

  it('eksi stok açıkken (sayı gelmezse) stok uyarısı gösterilmez', () => {
    render(
      <CutoverReadinessCard
        readiness={{
          openOrderCount: 0,
          openCashSessionCount: 0,
          isBusinessDayOpen: false,
          boxStatus: 'Enrolled',
          saleEnabledProductCount: 3,
          insufficientStockProductCount: null,
          blockers: [],
          isSatisfied: true,
        }}
      />
    );

    expect(screen.queryByTestId('readiness-stock')).not.toBeInTheDocument();
  });
});
