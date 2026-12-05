import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useOperationalLauncherMetrics } from '../useOperationalLauncherMetrics';
import { tableService } from '../../../api/services/order/tableService';
import { orderService } from '../../../api/services/order/orderService';
import { businessDayService } from '../../../api/services/shared/businessDayService';
import { cashSessionService } from '../../../api/services/shared/cashSessionService';

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({ currentOuId: 'ou-1', isBranchSelected: true }),
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: (key: string, def?: string) => def || key }),
}));

vi.mock('../../../api/services/order/tableService', () => ({
  tableService: { getList: vi.fn() },
}));

vi.mock('../../../api/services/shared/businessDayService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services/shared/businessDayService')>();
  return { ...actual, businessDayService: { getCurrent: vi.fn() } };
});

vi.mock('../../../api/services/shared/cashSessionService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services/shared/cashSessionService')>();
  return { ...actual, cashSessionService: { getCurrent: vi.fn() } };
});

vi.mock('../../../api/services/order/orderService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services/order/orderService')>();
  return { ...actual, orderService: { getList: vi.fn() } };
});

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe('useOperationalLauncherMetrics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(businessDayService.getCurrent).mockResolvedValue(null as any);
    vi.mocked(cashSessionService.getCurrent).mockResolvedValue(null as any);
    vi.mocked(orderService.getList).mockResolvedValue({ items: [], totalCount: 0 } as any);
  });

  // tableService.getList sayfalı yanıtı açıp masa dizisi döndürür; hook bu diziyi doğrudan saymalı.
  it('counts occupied and total tables from the unwrapped table list', async () => {
    vi.mocked(tableService.getList).mockResolvedValue([
      { id: 't1', number: '1', isOccupied: true },
      { id: 't2', number: '2', isOccupied: false },
    ] as any);

    const { result } = renderHook(() => useOperationalLauncherMetrics(), { wrapper });

    await waitFor(() => {
      expect(result.current.tableOccupancy.totalCount).toBe(2);
    });
    expect(result.current.tableOccupancy.occupiedCount).toBe(1);
  });
  it('counts only lines already sent to the kitchen as kitchen-pending', async () => {
    vi.mocked(tableService.getList).mockResolvedValue([] as any);
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'o1',
          serviceType: 1,
          lines: [
            { id: 1, quantity: 2, status: 2 }, // InKitchen
            { id: 2, quantity: 3, status: 1 }, // New: henüz mutfakta değil
            { id: 3, quantity: 1, status: 3 }, // Ready
          ],
        },
      ],
    } as any);

    const { result } = renderHook(() => useOperationalLauncherMetrics(), { wrapper });

    await waitFor(() => {
      expect(result.current.kitchenPending.count).toBe(2);
    });
  });

  it('does not invent a cash register name when the session has no cashier name', async () => {
    vi.mocked(tableService.getList).mockResolvedValue([] as any);
    vi.mocked(cashSessionService.getCurrent).mockResolvedValue({ status: 1 } as any);

    const { result } = renderHook(() => useOperationalLauncherMetrics(), { wrapper });

    await waitFor(() => {
      expect(result.current.cashSession.isOpen).toBe(true);
    });
    expect(result.current.cashSession.sessionName).toBeNull();
  });
});
