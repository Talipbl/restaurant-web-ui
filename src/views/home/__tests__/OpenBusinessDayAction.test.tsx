import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OpenBusinessDayAction from '../components/OpenBusinessDayAction';
import { businessDayService } from '../../../api/services/shared/businessDayService';

let mockGranted: Record<string, boolean> = {};

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: (key: string, def?: string) => def || key }),
  usePermission: () => ({ isGranted: (p: string) => Boolean(mockGranted[p]) }),
}));

vi.mock('../../../api/services/shared/businessDayService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services/shared/businessDayService')>();
  return { ...actual, businessDayService: { open: vi.fn() } };
});

vi.mock('../../../components/common/ConfirmDialog', () => ({
  default: ({ isOpen, onConfirm, confirmText }: { isOpen: boolean; onConfirm: () => void; confirmText: string }) =>
    isOpen ? <button onClick={onConfirm}>{`confirm:${confirmText}`}</button> : null,
}));

const renderAction = (props: { isOpen: boolean; hasError?: boolean }) => {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <OpenBusinessDayAction isOpen={props.isOpen} hasError={props.hasError ?? false} />
    </QueryClientProvider>,
  );
};

describe('OpenBusinessDayAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGranted = { 'Shared.BusinessDay.Open': true };
  });

  it('shows the open-day button when the day is closed and the user may open it', () => {
    renderAction({ isOpen: false });
    expect(screen.getByTestId('home-open-business-day-btn')).toBeInTheDocument();
  });

  it('hides the button without the business day open permission', () => {
    mockGranted = {};
    renderAction({ isOpen: false });
    expect(screen.queryByTestId('home-open-business-day-btn')).not.toBeInTheDocument();
  });

  it('hides the button when the day is already open', () => {
    renderAction({ isOpen: true });
    expect(screen.queryByTestId('home-open-business-day-btn')).not.toBeInTheDocument();
  });

  it('hides the button when the business day status could not be loaded', () => {
    renderAction({ isOpen: false, hasError: true });
    expect(screen.queryByTestId('home-open-business-day-btn')).not.toBeInTheDocument();
  });

  it('opens the business day only after confirmation', async () => {
    vi.mocked(businessDayService.open).mockResolvedValue({} as any);
    renderAction({ isOpen: false });

    fireEvent.click(screen.getByTestId('home-open-business-day-btn'));
    expect(businessDayService.open).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm:Günü aç'));
    await waitFor(() => expect(businessDayService.open).toHaveBeenCalledTimes(1));
  });
});
