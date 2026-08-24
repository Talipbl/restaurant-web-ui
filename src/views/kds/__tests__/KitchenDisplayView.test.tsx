import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import KitchenDisplayView from '../KitchenDisplayView';
import { orderService, OrderLineStatus, OrderStatus, ServiceType } from '../../../api/services/order/orderService';
import { productVariantService } from '../../../api/services/product/productVariantService';
import { recipeService } from '../../../api/services/product/recipeService';
import { ProductStockMode } from '../../../api/models/commerce';

const restaurantContext = {
  currentOuId: 'ou-1',
  currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
  isBranchSelected: true,
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => restaurantContext,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, defaultValue?: string) => defaultValue ?? key,
  }),
}));

vi.mock('../../../api/services/order/orderService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services/order/orderService')>();
  return {
    ...actual,
    orderService: {
      getList: vi.fn(),
      markLinesReady: vi.fn(),
      markLinesDelivered: vi.fn(),
      startPreparingLines: vi.fn(),
      fireLines: vi.fn(),
    },
  };
});

vi.mock('../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getComponents: vi.fn(),
  },
}));

vi.mock('../../../api/services/product/recipeService', () => ({
  recipeService: {
    getList: vi.fn(),
  },
}));

function renderView(): void {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <KitchenDisplayView />
    </QueryClientProvider>
  );
}

describe('KitchenDisplayView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restaurantContext.isBranchSelected = true;
    vi.mocked(recipeService.getList).mockResolvedValue({ totalCount: 0, items: [] });
    vi.mocked(productVariantService.getComponents).mockResolvedValue([
      {
        id: 'comp-1',
        componentProductVariantId: 'sub-var-1',
        componentProductVariantName: 'Double Cheeseburger / 150 gr',
        quantity: 1,
      },
      {
        id: 'comp-2',
        componentProductVariantId: 'sub-var-2',
        componentProductVariantName: 'Pepsi 330 ml',
        quantity: 1,
      },
    ]);
    vi.mocked(orderService.markLinesReady).mockResolvedValue({
      id: 'order-1',
      orderNumber: '1001',
      organizationUnitId: 'ou-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 100,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00.000Z',
    });
    vi.mocked(orderService.markLinesDelivered).mockResolvedValue({
      id: 'order-1',
      orderNumber: '1001',
      organizationUnitId: 'ou-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 100,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00.000Z',
    });
    vi.mocked(orderService.startPreparingLines).mockResolvedValue({
      id: 'order-1',
      orderNumber: '1001',
      organizationUnitId: 'ou-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 100,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00.000Z',
    });
    vi.mocked(orderService.fireLines).mockResolvedValue({
      id: 'order-1',
      orderNumber: '1001',
      organizationUnitId: 'ou-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 100,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00.000Z',
    });
  });

  it('renders 3 columns for Sırada Bekleyenler, Hazırlananlar, and Hazır Bekleyenler', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'order-1',
          orderNumber: '1001',
          organizationUnitId: 'ou-1',
          tableNumber: '12',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 200,
          lines: [
            {
              id: 10,
              productVariantId: 'product-1',
              productVariantName: 'Hamburger',
              quantity: 1,
              unitPrice: 100,
              lineTotal: 100,
              status: OrderLineStatus.InKitchen,
              selectedModifiers: [
                { modifierGroupId: 'g-1', modifierOptionId: 'o-1', name: 'Soğansız', extraCharge: 0 },
                { modifierGroupId: 'g-2', modifierOptionId: 'o-2', name: 'Ekstra peynir', extraCharge: 0 },
                { modifierGroupId: 'g-3', modifierOptionId: 'o-3', name: 'Az tuzlu', extraCharge: 0 },
                { modifierGroupId: 'g-4', modifierOptionId: 'o-4', name: 'Acı sos', extraCharge: 0 },
              ],
            },
            { id: 11, productVariantId: 'product-1', productVariantName: 'Hamburger', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.Ready },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00.000Z',
        },
      ],
    });

    renderView();

    await waitFor(() => expect(screen.getAllByText('Hamburger')).toHaveLength(2));
    expect(screen.queryByText('KdsUnknownProduct')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Soğansız/)).toBeInTheDocument());
    expect(screen.queryByText(/Acı sos/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'KdsShowMoreModifiers' }));
    expect(screen.getByText(/Acı sos/)).toBeInTheDocument();
  });

  it('displays composite combo menu components in KDS order card recipe collapse', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'order-combo-1',
          orderNumber: 'OR-00001',
          organizationUnitId: 'ou-1',
          tableNumber: 'DiningRoom',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 180,
          lines: [
            {
              id: 20,
              productVariantId: 'variant-combo-1',
              productVariantName: 'Cheeseburger Menü - Efsane Cheeseburger Menü',
              stockMode: ProductStockMode.Composite,
              quantity: 1,
              unitPrice: 180,
              lineTotal: 180,
              status: OrderLineStatus.InKitchen,
            },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00.000Z',
        },
      ],
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Cheeseburger Menü - Efsane Cheeseburger Menü')).toBeInTheDocument();
    });
    expect(productVariantService.getComponents).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Reçete/i })).toBeInTheDocument();
    });
    const toggleButton = screen.getByRole('button', { name: /Reçete/i });

    fireEvent.click(toggleButton);

    await waitFor(() => expect(productVariantService.getComponents).toHaveBeenCalledWith('variant-combo-1', 'ou-1'));

    await waitFor(() => {
      expect(screen.getByText(/Double Cheeseburger \/ 150 gr/)).toBeInTheDocument();
      expect(screen.getByText(/Pepsi 330 ml/)).toBeInTheDocument();
    });
  });

  it('persists preparation start for an already-fired order line without firing it again', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'order-1',
          orderNumber: '1001',
          organizationUnitId: 'ou-1',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 100,
          lines: [
            { id: 10, productVariantId: 'product-1', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.InKitchen },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00.000Z',
        },
      ],
    });

    renderView();

    await waitFor(() => expect(screen.getByRole('button', { name: /Hazırlamaya Al/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Hazırlamaya Al/i }));

    await waitFor(() => expect(orderService.startPreparingLines).toHaveBeenCalledWith('order-1', { lineIds: [10] }));
    expect(orderService.fireLines).not.toHaveBeenCalled();
  });
});
