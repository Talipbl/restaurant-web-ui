import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePosOrder } from '../usePosOrder';
import {
  orderService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  SalesChannel,
} from '../../../../api/services';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

vi.mock('../../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    orderService: {
      getList: vi.fn(),
      addLine: vi.fn(),
      updateServiceContext: vi.fn(),
    },
  };
});

describe('usePosOrder Hook', () => {
  const mockShowNotification = vi.fn();
  const mockOnRequestVoidLine = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with default draft order in salon service type', () => {
    const { result } = renderHook(() =>
      usePosOrder({
        currentOuId: 'ou-1',
        products: [],
        tables: [],
        showNotification: mockShowNotification,
        onRequestVoidLine: mockOnRequestVoidLine,
      })
    );

    expect(result.current.activeOrders).toHaveLength(1);
    expect(result.current.currentOrder?.isDraft).toBe(true);
    expect(result.current.selectedServiceType).toBe(ServiceType.Table);
  });

  it('adds product to draft cart and updates total amount', async () => {
    const { result } = renderHook(() =>
      usePosOrder({
        currentOuId: 'ou-1',
        products: [],
        tables: [],
        showNotification: mockShowNotification,
        onRequestVoidLine: mockOnRequestVoidLine,
      })
    );

    const product = {
      id: 'var-1',
      productId: 'p-1',
      name: 'Köfte',
      price: 150,
    };

    await act(async () => {
      await result.current.handleAddProductToCart(product as any, [], [], 2);
    });

    expect(result.current.currentOrder?.items).toHaveLength(1);
    expect(result.current.currentOrder?.items[0].quantity).toBe(2);
    expect(result.current.currentOrder?.totalAmount).toBe(300);
  });

  it('creates new draft order when handleAddNewDraftOrder is called', () => {
    const { result } = renderHook(() =>
      usePosOrder({
        currentOuId: 'ou-1',
        products: [],
        tables: [],
        showNotification: mockShowNotification,
        onRequestVoidLine: mockOnRequestVoidLine,
      })
    );

    act(() => {
      result.current.handleAddNewDraftOrder();
    });

    expect(result.current.activeOrders).toHaveLength(2);
    expect(result.current.currentOrder?.orderNumber).toMatch(/#TASLAK-/);
  });

  it('updates quantity and removes item when quantity reaches zero', async () => {
    const { result } = renderHook(() =>
      usePosOrder({
        currentOuId: 'ou-1',
        products: [],
        tables: [],
        showNotification: mockShowNotification,
        onRequestVoidLine: mockOnRequestVoidLine,
      })
    );

    const product = {
      id: 'var-1',
      productId: 'p-1',
      name: 'Köfte',
      price: 150,
    };

    await act(async () => {
      await result.current.handleAddProductToCart(product as any, [], [], 1);
    });

    const item = result.current.currentOrder!.items[0];

    act(() => {
      result.current.handleQuantityChange(item, 0);
    });

    expect(result.current.currentOrder?.items).toHaveLength(0);
    expect(result.current.currentOrder?.totalAmount).toBe(0);
  });
});
