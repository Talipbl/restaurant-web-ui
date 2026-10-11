import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePosActions } from '../usePosActions';
import {
  orderService,
  OrderLineStatus,
  ProductStockMode,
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
      create: vi.fn(),
      addLine: vi.fn(),
      fireLines: vi.fn(),
      markLinesDelivered: vi.fn(),
      deliverLinesDirectly: vi.fn(),
      compLine: vi.fn(),
      wasteLine: vi.fn(),
      voidLine: vi.fn(),
      applyDiscount: vi.fn(),
    },
  };
});

describe('usePosActions Hook', () => {
  const mockFetchPosData = vi.fn().mockResolvedValue(undefined);
  const mockShowNotification = vi.fn();
  const mockSetSelectedOrderId = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates order from draft with salon table selection', async () => {
    vi.mocked(orderService.create).mockResolvedValue({
      id: 'ord-123',
      orderNumber: '#ORD-123',
    } as any);
    vi.mocked(orderService.addLine).mockResolvedValue({} as any);

    const currentOrder = {
      id: 'draft-1',
      isDraft: true,
      orderNumber: '#TASLAK-1',
      serviceType: ServiceType.Table,
      tableId: 'tbl-1',
      totalAmount: 100,
      payments: [],
      items: [
        {
          productVariantId: 'var-1',
          name: 'Pizza',
          unitPrice: 100,
          quantity: 1,
          status: OrderLineStatus.New,
        },
      ],
      status: 0,
    };

    const { result } = renderHook(() =>
      usePosActions({
        currentOrder: currentOrder as any,
        selectedServiceType: ServiceType.Table,
        selectedTableId: 'tbl-1',
        selectedSalesChannel: SalesChannel.InStore,
        fetchPosData: mockFetchPosData,
        showNotification: mockShowNotification,
        setSelectedOrderId: mockSetSelectedOrderId,
      })
    );

    await act(async () => {
      await result.current.handleCreateOrderFromDraft();
    });

    expect(orderService.create).toHaveBeenCalledWith({
      serviceType: ServiceType.Table,
      tableId: 'tbl-1',
      salesChannel: SalesChannel.InStore,
    });
    expect(orderService.addLine).toHaveBeenCalledWith('ord-123', expect.anything());
    expect(mockSetSelectedOrderId).toHaveBeenCalledWith('ord-123');
  });

  it('fires only new lines with recipe/composite stock mode to kitchen', async () => {
    vi.mocked(orderService.fireLines).mockResolvedValue({} as any);

    const currentOrder = {
      id: 'ord-live-1',
      isDraft: false,
      orderNumber: '#ORD-1',
      serviceType: ServiceType.Table,
      totalAmount: 200,
      payments: [],
      items: [
        {
          id: 101,
          productVariantId: 'var-1',
          name: 'Burger',
          unitPrice: 150,
          quantity: 1,
          status: OrderLineStatus.New,
          stockMode: ProductStockMode.Recipe, // Requires kitchen
        },
        {
          id: 102,
          productVariantId: 'var-2',
          name: 'Kola',
          unitPrice: 50,
          quantity: 1,
          status: OrderLineStatus.New,
          stockMode: ProductStockMode.DirectStockLink, // No kitchen
        },
      ],
      status: 0,
    };

    const { result } = renderHook(() =>
      usePosActions({
        currentOrder: currentOrder as any,
        selectedServiceType: ServiceType.Table,
        selectedTableId: 'tbl-1',
        selectedSalesChannel: SalesChannel.InStore,
        fetchPosData: mockFetchPosData,
        showNotification: mockShowNotification,
        setSelectedOrderId: mockSetSelectedOrderId,
      })
    );

    await act(async () => {
      await result.current.handleFireToKitchen();
    });

    expect(orderService.fireLines).toHaveBeenCalledWith('ord-live-1', {
      lineIds: [101],
    });
  });

  it('marks line as delivered for ready lines', async () => {
    vi.mocked(orderService.markLinesDelivered).mockResolvedValue({} as any);

    const currentOrder = {
      id: 'ord-live-1',
      isDraft: false,
      orderNumber: '#ORD-1',
      serviceType: ServiceType.Table,
      totalAmount: 150,
      payments: [],
      items: [],
      status: 0,
    };

    const { result } = renderHook(() =>
      usePosActions({
        currentOrder: currentOrder as any,
        selectedServiceType: ServiceType.Table,
        selectedTableId: 'tbl-1',
        selectedSalesChannel: SalesChannel.InStore,
        fetchPosData: mockFetchPosData,
        showNotification: mockShowNotification,
        setSelectedOrderId: mockSetSelectedOrderId,
      })
    );

    const readyItem = {
      id: 201,
      productVariantId: 'var-1',
      name: 'Burger',
      unitPrice: 150,
      quantity: 1,
      status: OrderLineStatus.Ready,
    };

    await act(async () => {
      await result.current.handleMarkLineDelivered(readyItem as any);
    });

    expect(orderService.markLinesDelivered).toHaveBeenCalledWith('ord-live-1', {
      lineIds: [201],
    });
  });

  const persistedOrder = {
    id: 'ord-1',
    isDraft: false,
    orderNumber: '#SIP-1',
    serviceType: ServiceType.Table,
    tableId: 'tbl-1',
    totalAmount: 200,
    payments: [],
    items: [],
    status: 1,
  };

  const renderActions = (currentOrder: any) =>
    renderHook(() =>
      usePosActions({
        currentOrder,
        selectedServiceType: ServiceType.Table,
        selectedTableId: 'tbl-1',
        selectedSalesChannel: SalesChannel.InStore,
        fetchPosData: mockFetchPosData,
        showNotification: mockShowNotification,
        setSelectedOrderId: mockSetSelectedOrderId,
      }),
    );

  it('applies an order discount through the discount endpoint and reloads the order', async () => {
    vi.mocked(orderService.applyDiscount).mockResolvedValue({} as any);
    const { result } = renderActions(persistedOrder);

    await act(async () => {
      await result.current.handleApplyDiscount(25);
    });

    expect(orderService.applyDiscount).toHaveBeenCalledWith('ord-1', { amount: 25 });
    expect(mockFetchPosData).toHaveBeenCalled();
  });

  it('rejects a zero discount without calling the API', async () => {
    const { result } = renderActions(persistedOrder);

    await act(async () => {
      await result.current.handleApplyDiscount(0);
    });

    expect(orderService.applyDiscount).not.toHaveBeenCalled();
    expect(mockShowNotification).toHaveBeenCalledWith(expect.any(String), 'error');
  });

  it('does not apply a discount to an unsaved draft', async () => {
    const { result } = renderActions({ ...persistedOrder, id: 'draft-1', isDraft: true });

    await act(async () => {
      await result.current.handleApplyDiscount(25);
    });

    expect(orderService.applyDiscount).not.toHaveBeenCalled();
  });
});
