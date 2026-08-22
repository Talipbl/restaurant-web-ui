import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KdsOrderCard } from '../KdsOrderCard';
import { OrderStatus, ServiceType, type OrderDto } from '../../../api/services/order/orderService';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock('../../../api/services/product/recipeService', () => ({
  recipeService: {
    getList: vi.fn(),
  },
}));

const sampleOrder: OrderDto = {
  id: 'ord-101',
  orderNumber: '1243',
  organizationUnitId: 'ou-1',
  tableNumber: 'Masa 4',
  serviceType: ServiceType.Table,
  status: OrderStatus.Open,
  totalAmount: 250,
  lines: [
    {
      id: 1,
      productVariantId: 'var-pizza-1',
      productName: 'Pizza Margherita',
      quantity: 2,
      unitPrice: 125,
      lineTotal: 250,
      status: 2,
    },
  ],
  payments: [],
  creationTime: new Date(Date.now() - 5 * 60 * 1000).toISOString(), // 5 mins ago
};

function renderCard(props: Omit<React.ComponentProps<typeof KdsOrderCard>, 'isSubmitting' | 'onAction'> & {
  isSubmitting?: boolean;
  onAction?: React.ComponentProps<typeof KdsOrderCard>['onAction'];
}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <KdsOrderCard isSubmitting={false} onAction={vi.fn()} {...props} />
    </QueryClientProvider>
  );
}

describe('KdsOrderCard Component', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders order number, service type and line items', () => {
    const productNames = new Map([['var-pizza-1', 'Pizza Margherita']]);
    const componentsMap = {
      'var-pizza-1': [
        {
          id: 'comp-1',
          componentProductVariantId: 'var-cheese',
          componentProductVariantName: 'Mozzarella 150g',
          quantity: 1,
        },
      ],
    };
    const onActionMock = vi.fn();

    renderCard({ order: sampleOrder, lines: sampleOrder.lines, column: 'queue', productNames, componentsMap, onAction: onActionMock });

    expect(screen.getByText('#1243')).toBeInTheDocument();
    expect(screen.getByText('Pizza Margherita')).toBeInTheDocument();
    expect(screen.getByText('×2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /KdsStartCooking/i })).toBeInTheDocument();
  });

  it('triggers onAction callback when primary action button is clicked', () => {
    const productNames = new Map([['var-pizza-1', 'Pizza Margherita']]);
    const onActionMock = vi.fn();

    renderCard({ order: sampleOrder, lines: sampleOrder.lines, column: 'in_progress', productNames, componentsMap: {}, onAction: onActionMock });

    const actionBtn = screen.getByRole('button', { name: /KdsMarkReady/i });
    fireEvent.click(actionBtn);

    expect(onActionMock).toHaveBeenCalledWith('ord-101', [1], 'ready');
  });

  it('starts the KDS timer from the time sent to the kitchen, not the order creation time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const productNames = new Map([['var-pizza-1', 'Pizza Margherita']]);
    const order = {
      ...sampleOrder,
      creationTime: '2026-08-22T10:00:00.000Z',
      lines: [{ ...sampleOrder.lines[0], firedAt: '2026-08-22T11:55:00.000Z' }],
    };

    renderCard({ order, lines: order.lines, column: 'queue', productNames, componentsMap: {} });

    expect(screen.getByText('05:00')).toBeInTheDocument();
  });
});
