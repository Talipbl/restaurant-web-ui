import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrderDetailView from '../OrderDetailView';
import {
  orderService,
  tableService,
  productService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  PaymentType,
  WasteReason,
  type OrderDto,
} from '../../../api/services';

// Mock TanStack Router
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: 'ord-101' }),
}));

// Mock AbpContext & RestaurantContext
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, defaultVal: string) => defaultVal,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    isBranchSelected: true,
    currentOuId: 'ou-1',
    currentOu: { id: 'ou-1', displayName: 'Merkez Şube' },
  }),
}));

// Mock API Services
vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/services')>();
  return {
    ...actual,
    orderService: {
      get: vi.fn(),
      getList: vi.fn(),
      create: vi.fn(),
      updateServiceContext: vi.fn(),
      addLine: vi.fn(),
      removeLine: vi.fn(),
      fireLines: vi.fn(),
      markLinesReady: vi.fn(),
      markLinesDelivered: vi.fn(),
      deliverLinesDirectly: vi.fn(),
      compLine: vi.fn(),
      voidLine: vi.fn(),
      wasteLine: vi.fn(),
      addPayment: vi.fn(),
      close: vi.fn(),
      cancel: vi.fn(),
    },
    tableService: {
      getList: vi.fn(),
    },
    productService: {
      getAvailableProducts: vi.fn(),
      getList: vi.fn(),
    },
  };
});

const mockTables = [
  { id: 'tbl-1', number: '1', capacity: 4, isOccupied: true, branchId: 'ou-1' },
  { id: 'tbl-2', number: '2', capacity: 2, isOccupied: false, branchId: 'ou-1' },
];

const mockProducts = [
  {
    id: 'variant-1',
    productId: 'prod-1',
    code: 'BURGER',
    stockMode: 0,
    name: 'Burger Menü',
    price: 180,
    currency: 'TRY',
    categoryId: 'cat-1',
    categoryName: 'Ana Yemekler',
    isActive: true,
    isAvailableInMenu: true,
  },
  {
    id: 'variant-2',
    productId: 'prod-2',
    code: 'COLA',
    stockMode: 1,
    name: 'Kola 330ml',
    price: 45,
    currency: 'TRY',
    categoryId: 'cat-2',
    categoryName: 'İçecekler',
    isActive: true,
    isAvailableInMenu: true,
  },
];

const mockSampleOrder: OrderDto = {
  id: 'ord-101',
  orderNumber: '#ORD-101',
  organizationUnitId: 'ou-1',
  tableId: 'tbl-1',
  tableNumber: '1',
  serviceType: ServiceType.Table,
  status: OrderStatus.Open,
  totalAmount: 370,
  paidAmount: 180,
  remainingAmount: 190,
  lines: [
    {
      id: 1,
      productVariantId: 'variant-1',
      quantity: 1,
      unitPrice: 180,
      lineTotal: 180,
      status: OrderLineStatus.New,
    },
    {
      id: 2,
      productVariantId: 'variant-1',
      quantity: 1,
      unitPrice: 180,
      lineTotal: 180,
      status: OrderLineStatus.InKitchen,
      firedAt: '2026-08-15T12:05:00Z',
    },
    {
      id: 3,
      productVariantId: 'variant-2',
      quantity: 1,
      unitPrice: 45,
      lineTotal: 45,
      status: OrderLineStatus.Ready,
    },
    {
      id: 4,
      productVariantId: 'variant-2',
      quantity: 1,
      unitPrice: 45,
      lineTotal: 45,
      status: OrderLineStatus.Delivered,
    },
    {
      id: 5,
      productVariantId: 'variant-2',
      quantity: 1,
      unitPrice: 45,
      lineTotal: 0,
      status: OrderLineStatus.Comp,
    },
    {
      id: 6,
      productVariantId: 'variant-1',
      quantity: 1,
      unitPrice: 180,
      lineTotal: 0,
      status: OrderLineStatus.Waste,
      wasteReason: WasteReason.Dropped,
    },
  ],
  payments: [
    {
      id: 'pay-1',
      type: PaymentType.CreditCard,
      paymentType: PaymentType.CreditCard,
      amount: 180,
      paidAt: '2026-08-15T12:12:00Z',
    },
  ],
  creationTime: '2026-08-15T12:00:00Z',
};

describe('OrderDetailView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('confirm', () => true);

    vi.mocked(tableService.getList).mockResolvedValue([...mockTables] as any);
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [mockSampleOrder],
    });
    vi.mocked(orderService.get).mockResolvedValue({ ...mockSampleOrder });
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({
      totalCount: mockProducts.length,
      items: [...mockProducts] as any,
    });
    vi.mocked(productService.getList).mockResolvedValue({
      totalCount: mockProducts.length,
      items: [...mockProducts] as any,
    });
  });

  it('renders order header with order number, status badge, service type, and table number', async () => {
    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
      expect(screen.getByText('Açık')).toBeInTheDocument();
      expect(screen.getByText(/(DiningRoom|Salon) \(Masa 1\)/)).toBeInTheDocument();
      expect(screen.getByText(/Açık Kalma/)).toBeInTheDocument();
    });
  });

  it('groups lines correctly into New, InKitchen, Ready, Delivered, and Comp/Waste/Voided', async () => {
    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText(/Yeni \(Mutfağa Gönderilmedi\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Mutfakta Hazırlanıyor/i)).toBeInTheDocument();
      expect(screen.getByText(/Hazır \(Servis Bekliyor\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Teslim Edildi/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/İkram \/ Zayi \/ İptal Geçmişi/i)).toBeInTheDocument();
    });
  });

  it('allows updating service context to Takeout via modal and calls updateServiceContext API', async () => {
    vi.mocked(orderService.updateServiceContext).mockResolvedValue({
      ...mockSampleOrder,
      serviceType: ServiceType.Takeout,
      tableId: undefined,
      tableNumber: undefined,
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
    });

    // Click "Servis Bağlamını Değiştir"
    const changeBtn = screen.getByRole('button', { name: /Servis Bağlamını Değiştir/i });
    fireEvent.click(changeBtn);

    // Modal opens, select Takeout (Gel-Al)
    const takeoutBtn = screen.getByRole('button', { name: /Gel-Al/i });
    fireEvent.click(takeoutBtn);

    // Save
    const saveBtn = screen.getByTestId('save-service-context-btn');
    fireEvent.click(saveBtn);

    // Servis bağlamı değişimi, masa doluluk durumunu etkileyebileceği için
    // ikinci bir onay olmadan API'ye gönderilmemelidir.
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Onayla' }));

    await waitFor(() => {
      expect(orderService.updateServiceContext).toHaveBeenCalledWith('ord-101', {
        serviceType: ServiceType.Takeout,
        tableId: undefined,
      });
    });
  });

  it('allows adding a new product line to open order', async () => {
    vi.mocked(orderService.addLine).mockResolvedValue({
      ...mockSampleOrder,
      lines: [
        ...mockSampleOrder.lines,
        {
          id: 10,
          productVariantId: 'variant-2',
          quantity: 2,
          unitPrice: 45,
          lineTotal: 90,
          status: OrderLineStatus.New,
        },
      ],
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
    });

    // Click "Ürün Ekle"
    const addLineBtn = screen.getByTestId('open-add-line-modal-btn');
    fireEvent.click(addLineBtn);

    // Modal appears, select Kola 330ml
    await waitFor(() => {
      expect(screen.getByTestId('product-option-variant-2')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('product-option-variant-2'));

    // Click Ekle button
    const submitBtn = screen.getByTestId('submit-add-line-btn');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(orderService.addLine).toHaveBeenCalledWith('ord-101', {
        productVariantId: 'variant-2',
        quantity: 1,
        selectedModifierOptionIds: [],
      });
    });
  });

  it('allows removing/voiding only New status line with confirmation', async () => {
    vi.mocked(orderService.voidLine).mockResolvedValue({
      ...mockSampleOrder,
      lines: mockSampleOrder.lines.filter((line) => line.id !== 1),
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByTestId('void-line-1')).toBeInTheDocument();
    });

    // Click "İptal" on the New line (line id 1)
    const voidBtn = screen.getByTestId('void-line-1');
    fireEvent.click(voidBtn);

    await waitFor(() => {
      expect(orderService.voidLine).toHaveBeenCalledWith('ord-101', 1);
    });
  });

  it('fires New lines to kitchen when clicking "Tümünü Mutfağa Gönder"', async () => {
    vi.mocked(orderService.fireLines).mockResolvedValue({
      ...mockSampleOrder,
      lines: mockSampleOrder.lines.map(line =>
        line.status === OrderLineStatus.New ? { ...line, status: OrderLineStatus.InKitchen } : line
      ),
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByTestId('fire-all-lines-btn')).toBeInTheDocument();
    });

    const fireBtn = screen.getByTestId('fire-all-lines-btn');
    fireEvent.click(fireBtn);

    await waitFor(() => {
      expect(orderService.fireLines).toHaveBeenCalledWith('ord-101', { lineIds: [1] });
    });
  });

  it('directly delivers only a New non-recipe variant after confirmation', async () => {
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({
      totalCount: mockProducts.length,
      items: mockProducts.map((product) => product.id === 'variant-1' ? { ...product, stockMode: 1 } : product) as any,
    });
    vi.mocked(orderService.deliverLinesDirectly).mockResolvedValue({
      ...mockSampleOrder,
      lines: mockSampleOrder.lines.map((line) => line.id === 1 ? { ...line, status: OrderLineStatus.Delivered } : line),
    });

    render(<OrderDetailView orderId="ord-101" />);
    await waitFor(() => expect(screen.getByTestId('deliver-directly-line-1')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('deliver-directly-line-1'));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Doğrudan Teslim' }));

    await waitFor(() => expect(orderService.deliverLinesDirectly).toHaveBeenCalledWith('ord-101', { lineIds: [1] }));
  });

  it('marks InKitchen line as Ready and Ready line as Delivered', async () => {
    vi.mocked(orderService.markLinesReady).mockResolvedValue({
      ...mockSampleOrder,
      lines: mockSampleOrder.lines.map(item => (item.id === 2 ? { ...item, status: OrderLineStatus.Ready } : item)),
    });
    vi.mocked(orderService.markLinesDelivered).mockResolvedValue({
      ...mockSampleOrder,
      lines: mockSampleOrder.lines.map(item => (item.id === 3 ? { ...item, status: OrderLineStatus.Delivered } : item)),
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByTestId('mark-ready-2')).toBeInTheDocument();
      expect(screen.getByTestId('mark-delivered-3')).toBeInTheDocument();
    });

    // Mark ready
    fireEvent.click(screen.getByTestId('mark-ready-2'));
    await waitFor(() => {
      expect(orderService.markLinesReady).toHaveBeenCalledWith('ord-101', { lineIds: [2] });
    });

    // Mark delivered
    fireEvent.click(screen.getByTestId('mark-delivered-3'));
    await waitFor(() => {
      expect(orderService.markLinesDelivered).toHaveBeenCalledWith('ord-101', { lineIds: [3] });
    });
  });

  it('allows closing order when remaining balance is zero', async () => {
    const fullyPaidOrder: OrderDto = {
      ...mockSampleOrder,
      totalAmount: 180,
      paidAmount: 180,
      remainingAmount: 0,
      lines: [
        {
          id: 1,
          productVariantId: 'variant-1',
          quantity: 1,
          unitPrice: 180,
          lineTotal: 180,
          status: OrderLineStatus.Delivered,
        },
      ],
      payments: [
        {
          id: 'pay-1',
          type: PaymentType.Cash,
          paymentType: PaymentType.Cash,
          amount: 180,
          paidAt: '2026-08-15T12:15:00Z',
        },
      ],
    };

    vi.mocked(orderService.get).mockResolvedValue(fullyPaidOrder);
    vi.mocked(orderService.close).mockResolvedValue({
      ...fullyPaidOrder,
      status: OrderStatus.Closed,
    });

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText('Kapatmaya Hazır (Bakiye 0)')).toBeInTheDocument();
      expect(screen.getByTestId('close-order-btn')).toBeEnabled();
    });

    fireEvent.click(screen.getByTestId('close-order-btn'));

    await waitFor(() => {
      expect(orderService.close).toHaveBeenCalledWith('ord-101');
    });
  });

  it('renders read-only notice and disables operational actions for closed or cancelled order', async () => {
    const closedOrder: OrderDto = {
      ...mockSampleOrder,
      status: OrderStatus.Closed,
      remainingAmount: 0,
    };

    vi.mocked(orderService.get).mockResolvedValue(closedOrder);

    render(<OrderDetailView orderId="ord-101" />);

    await waitFor(() => {
      expect(screen.getByText('Kapalı')).toBeInTheDocument();
      expect(screen.getByText(/Tüm operasyon aksiyonları salt-okunur moddadır/i)).toBeInTheDocument();
    });

    // Change service context, add line, and fire buttons should not be present
    expect(screen.queryByRole('button', { name: /Servis Bağlamını Değiştir/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-add-line-modal-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('fire-all-lines-btn')).not.toBeInTheDocument();
  });
});
