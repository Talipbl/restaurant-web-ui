import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import CutoverReadinessCard from '../components/CutoverReadinessCard';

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
});
