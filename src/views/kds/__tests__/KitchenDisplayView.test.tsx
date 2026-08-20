import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import KitchenDisplayView from '../KitchenDisplayView';
import { orderService, OrderLineStatus, OrderStatus, ServiceType } from '../../../api/services/order/orderService';
import { productService } from '../../../api/services/product/productService';
import { productVariantService } from '../../../api/services/product/productVariantService';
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
    },
  };
});

vi.mock('../../../api/services/product/productService', () => ({
  productService: {
    getAvailableProducts: vi.fn(),
    getLookup: vi.fn(),
  },
}));

vi.mock('../../../api/services/product/productVariantService', () => ({
  productVariantService: {
    getComponents: vi.fn(),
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
    vi.mocked(productService.getLookup).mockResolvedValue([]);
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({
      totalCount: 2,
      items: [
        {
          id: 'product-1',
          productId: 'product-root-1',
          name: 'Hamburger',
          code: 'HAMBURGER',
          price: 100,
          stockMode: ProductStockMode.Recipe,
        },
        {
          id: 'variant-combo-1',
          productId: 'product-root-2',
          name: 'Cheeseburger Menü - Efsane Cheeseburger Menü',
          code: 'CHEESEBURGER_MENU',
          price: 180,
          stockMode: ProductStockMode.Composite,
        },
      ],
    });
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
  });

  it('shows only kitchen and ready lines in their respective columns', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{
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
          { id: 11, productVariantId: 'product-1', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.Ready },
          { id: 12, productVariantId: 'product-1', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.New },
        ],
        payments: [],
        creationTime: '2026-08-15T12:00:00.000Z',
      }],
    });

    renderView();

    await waitFor(() => expect(screen.getAllByText('Hamburger')).toHaveLength(2));
    expect(screen.queryByText('KdsUnknownProduct')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Soğansız/)).toBeInTheDocument());
    expect(screen.queryByText(/Acı sos/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'KdsShowMoreModifiers' }));
    expect(screen.getByText(/Acı sos/)).toBeInTheDocument();
  });

  it('displays composite combo menu components in KDS order card', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{
        id: 'order-combo-1',
        orderNumber: 'OR-00001-20260820879F',
        organizationUnitId: 'ou-1',
        tableNumber: 'Salon',
        serviceType: ServiceType.Table,
        status: OrderStatus.Open,
        totalAmount: 180,
        lines: [
          {
            id: 20,
            productVariantId: 'variant-combo-1',
            quantity: 1,
            unitPrice: 180,
            lineTotal: 180,
            status: OrderLineStatus.InKitchen,
          },
        ],
        payments: [],
        creationTime: '2026-08-15T12:00:00.000Z',
      }],
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Cheeseburger Menü - Efsane Cheeseburger Menü')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Menü İçeriği')).toBeInTheDocument();
      expect(screen.getByText(/Double Cheeseburger \/ 150 gr/)).toBeInTheDocument();
      expect(screen.getByText(/Pepsi 330 ml/)).toBeInTheDocument();
    });
  });

  it('marks only InKitchen line ids as ready', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{
        id: 'order-1',
        orderNumber: '1001',
        organizationUnitId: 'ou-1',
        serviceType: ServiceType.Table,
        status: OrderStatus.Open,
        totalAmount: 200,
        lines: [
          { id: 10, productVariantId: 'product-1', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.InKitchen },
          { id: 11, productVariantId: 'product-1', quantity: 1, unitPrice: 100, lineTotal: 100, status: OrderLineStatus.Ready },
        ],
        payments: [],
        creationTime: '2026-08-15T12:00:00.000Z',
      }],
    });

    renderView();

    await waitFor(() => expect(screen.getAllByRole('button', { name: /Hazır İşaretle/i })).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: /Hazır İşaretle/i }));

    await waitFor(() => expect(orderService.markLinesReady).toHaveBeenCalledWith('order-1', { lineIds: [10] }));
  });

  it('does not render cached orders as current when refresh fails', async () => {
    vi.mocked(orderService.getList).mockRejectedValue(new Error('network error'));

    renderView();

    await waitFor(() => expect(screen.getByText('Mutfak kuyruğu güncellenemiyor')).toBeInTheDocument());
    expect(screen.queryByText('Hamburger')).not.toBeInTheDocument();
  });

  it('displays product name from line productVariantName/productName when not found in branch products', async () => {
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({ totalCount: 0, items: [] });
    vi.mocked(productService.getLookup).mockResolvedValue([]);

    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{
        id: 'order-1',
        orderNumber: 'OR-00001',
        organizationUnitId: 'ou-1',
        serviceType: ServiceType.Table,
        status: OrderStatus.Open,
        totalAmount: 165,
        lines: [
          {
            id: 101,
            productVariantId: 'unknown-var-guid',
            productVariantName: 'Cheeseburger - Double Cheeseburger / 150 gr',
            quantity: 1,
            unitPrice: 165,
            lineTotal: 165,
            status: OrderLineStatus.InKitchen,
          },
        ],
        payments: [],
        creationTime: '2026-08-20T12:00:00.000Z',
      }],
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Cheeseburger - Double Cheeseburger / 150 gr')).toBeInTheDocument();
    });
    expect(screen.queryByText('KdsUnknownProduct')).not.toBeInTheDocument();
  });

  it('displays product name from global getLookup when not found in getAvailableProducts', async () => {
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({ totalCount: 0, items: [] });
    vi.mocked(productService.getLookup).mockResolvedValue([
      {
        id: 'global-var-guid',
        productId: 'prod-1',
        name: 'Cheeseburger - Double Cheeseburger / 150 gr',
        code: 'CHZ_DBL',
        price: 165,
        stockMode: ProductStockMode.None,
      },
    ]);

    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [{
        id: 'order-1',
        orderNumber: 'OR-00001',
        organizationUnitId: 'ou-1',
        serviceType: ServiceType.Table,
        status: OrderStatus.Open,
        totalAmount: 165,
        lines: [
          {
            id: 102,
            productVariantId: 'global-var-guid',
            quantity: 1,
            unitPrice: 165,
            lineTotal: 165,
            status: OrderLineStatus.InKitchen,
          },
        ],
        payments: [],
        creationTime: '2026-08-20T12:00:00.000Z',
      }],
    });

    renderView();

    await waitFor(() => {
      expect(screen.getByText('Cheeseburger - Double Cheeseburger / 150 gr')).toBeInTheDocument();
    });
    expect(screen.queryByText('KdsUnknownProduct')).not.toBeInTheDocument();
  });
});
