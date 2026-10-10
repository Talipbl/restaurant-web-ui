import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PosTerminalView from '../PosTerminalView';
import {
  categoryService,
  productService,
  productBarcodeService,
  tableService,
  orderService,
  modifierGroupService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  SalesChannel,
  ModifierSelectionType,
  WasteReason,
} from '../../../api/services';

const mockRestaurantContextValue = {
  currentOuId: 'ou-1',
  currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
  isBranchSelected: true,
  selectBranch: vi.fn(),
  clearBranch: vi.fn(),
  refreshBranchContext: vi.fn(),
};

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => mockRestaurantContextValue,
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
    hasPermission: () => true,
  }),
  AbpProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    categoryService: {
      getList: vi.fn(),
    },
    productService: {
      getList: vi.fn(),
      getAvailableProducts: vi.fn(),
    },
    tableService: {
      getList: vi.fn(),
    },
    productBarcodeService: {
      lookup: vi.fn(),
      getByVariantId: vi.fn(),
    },
    modifierGroupService: {
      getProductGroupsForBranch: vi.fn(),
    },
    orderService: {
      getList: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      addLine: vi.fn(),
      removeLine: vi.fn(),
      fireLines: vi.fn(),
      markLinesDelivered: vi.fn(),
      compLine: vi.fn(),
      wasteLine: vi.fn(),
      voidLine: vi.fn(),
      updateServiceContext: vi.fn(),
      cancel: vi.fn(),
      addPayment: vi.fn(),
      close: vi.fn(),
    },
  };
});

const mockCategories = [
  { id: 'cat-1', name: 'Ana Yemekler' },
  { id: 'cat-2', name: 'İçecekler' },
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

const mockTables = [
  { id: 'tbl-1', number: '1', isOccupied: false },
  { id: 'tbl-2', number: '2', isOccupied: true },
];

describe('PosTerminalView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRestaurantContextValue.isBranchSelected = true;
    window.innerWidth = 1440; // Desktop mode default

    vi.mocked(categoryService.getList).mockResolvedValue([...mockCategories] as any);
    vi.mocked(productService.getAvailableProducts).mockResolvedValue({
      totalCount: mockProducts.length,
      items: [...mockProducts] as any,
    });
    vi.mocked(productService.getList).mockResolvedValue({
      totalCount: mockProducts.length,
      items: [...mockProducts] as any,
    });
    vi.mocked(tableService.getList).mockResolvedValue([...mockTables] as any);
    vi.mocked(modifierGroupService.getProductGroupsForBranch).mockResolvedValue([]);
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 0,
      items: [],
    });
  });

  it('renders POS terminal layout with open orders ribbon, expanded cart panel, product grid, and category drawer on desktop', async () => {
    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü')).toBeInTheDocument();
      expect(screen.getByText('Kola 330ml')).toBeInTheDocument();
    });

    // Top ribbon
    expect(screen.getByTestId('open-orders-ribbon')).toBeInTheDocument();
    expect(screen.getByTestId('new-order-draft-btn')).toBeInTheDocument();

    // Left expanded cart panel
    expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salon/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gel-Al/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paket/i })).toBeInTheDocument();

    // Center product grid & search
    expect(screen.getByTestId('product-grid-panel')).toBeInTheDocument();
    expect(screen.getByTestId('pos-product-search-input')).toBeInTheDocument();

    // Right category drawer (desktop >= 1280 starts open)
    expect(screen.getByTestId('category-drawer-panel')).toBeInTheDocument();
    expect(screen.getByTestId('category-btn-all')).toBeInTheDocument();
  });

  it('controls right category drawer: starts closed on narrow screens (<1280px), opens via toggle, and closes on category click', async () => {
    window.innerWidth = 900; // Narrow screen < 1024px (Tablet)

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü')).toBeInTheDocument();
    });

    // Starts closed on narrow screens
    expect(screen.queryByTestId('category-drawer-panel')).not.toBeInTheDocument();

    // Click Kategoriler button to open drawer
    fireEvent.click(screen.getByTestId('toggle-category-drawer-btn'));
    expect(screen.getByTestId('category-drawer-panel')).toBeInTheDocument();

    // Click category -> automatically closes on narrow screen
    fireEvent.click(screen.getByTestId('category-btn-cat-1'));
    expect(screen.queryByTestId('category-drawer-panel')).not.toBeInTheDocument();
  });

  it('enforces table selection rules when switching between service types in draft mode', async () => {
    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü')).toBeInTheDocument();
    });

    // Default is Salon -> table select is present
    expect(screen.getByTestId('pos-table-select')).toBeInTheDocument();

    // Switch to Gel-Al (Takeout) -> table select is hidden
    fireEvent.click(screen.getByRole('button', { name: /Gel-Al/i }));
    expect(screen.queryByTestId('pos-table-select')).not.toBeInTheDocument();

    // Switch to Paket (Delivery) -> table select is hidden
    fireEvent.click(screen.getByRole('button', { name: /Paket/i }));
    expect(screen.queryByTestId('pos-table-select')).not.toBeInTheDocument();

    // Switch back to Salon -> table select reappears
    fireEvent.click(screen.getByRole('button', { name: /Salon/i }));
    expect(screen.getByTestId('pos-table-select')).toBeInTheDocument();
  });

  it('prompts confirmation dialog when changing service context on an active order', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'ord-active-1',
          orderNumber: '#ORD-101',
          organizationUnitId: 'ou-1',
          tableId: 'tbl-1',
          tableNumber: '1',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 180,
          lines: [
            {
              id: 1,
              productVariantId: 'variant-1',
              quantity: 1,
              unitPrice: 180,
              lineTotal: 180,
              status: OrderLineStatus.New,
            },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00Z',
        },
      ],
    });

    vi.mocked(orderService.updateServiceContext).mockResolvedValue({
      id: 'ord-active-1',
      orderNumber: '#ORD-101',
      organizationUnitId: 'ou-1',
      serviceType: ServiceType.Takeout,
      status: OrderStatus.Open,
      totalAmount: 180,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00Z',
    });

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-101')).toBeInTheDocument();
    });

    // Request service type change to Gel-Al
    fireEvent.click(screen.getByRole('button', { name: /Gel-Al/i }));

    // Confirm dialog should open
    await waitFor(() => {
      expect(screen.getByText('Servis Bağlamı Değişikliği')).toBeInTheDocument();
    });

    // Confirm change
    fireEvent.click(screen.getByRole('button', { name: /Onayla/i }));

    await waitFor(() => {
      expect(orderService.updateServiceContext).toHaveBeenCalledWith('ord-active-1', {
        serviceType: ServiceType.Takeout,
        tableId: undefined,
      });
    });
  });

  it('adds available product to cart and updates line total', async () => {
    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü')).toBeInTheDocument();
    });

    // Click Burger Menü
    fireEvent.click(screen.getByTestId('product-card-variant-1'));

    await waitFor(() => {
      expect(screen.getAllByText('Burger Menü').length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText('180.00 ₺').length).toBeGreaterThanOrEqual(1);
    });

    // Click Kola 330ml
    fireEvent.click(screen.getByTestId('product-card-variant-2'));

    await waitFor(() => {
      expect(screen.getAllByText('Kola 330ml').length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText('225.00 ₺').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('reloads product card prices for the selected sales channel', async () => {
    vi.mocked(productService.getAvailableProducts).mockImplementation(async (_organizationUnitId, input) => ({
      totalCount: mockProducts.length,
      items: mockProducts.map((product) => ({
        ...product,
        price: input?.salesChannel === SalesChannel.Phone && product.id === 'variant-1' ? 210 : product.price,
      })) as any,
    }));

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Liste fiyatı 180.00 ₺')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('pos-sales-channel-select'));
    fireEvent.click(screen.getByText('Telefon'));

    await waitFor(() => {
      expect(productService.getAvailableProducts).toHaveBeenLastCalledWith(
        'ou-1',
        expect.objectContaining({ salesChannel: SalesChannel.Phone })
      );
      expect(screen.getByText('Liste fiyatı 210.00 ₺')).toBeInTheDocument();
    });
  });

  it('requires a modifier selection before adding a variant to the draft cart', async () => {
    vi.mocked(modifierGroupService.getProductGroupsForBranch).mockResolvedValue([
      {
        id: 'grp-size',
        name: 'Pişirme tercihi',
        code: 'cook',
        isRequired: true,
        isActive: true,
        selectionType: ModifierSelectionType.Single,
        displayOrder: 1,
        options: [{ id: 'opt-well', name: 'İyi pişmiş', displayOrder: 1, extraCharge: 0, ingredientDeltas: [] }],
      },
    ] as any);

    render(<PosTerminalView />);
    await waitFor(() => expect(screen.getByText('Burger Menü')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('product-card-variant-1'));
    await waitFor(() => expect(screen.getByText('Pişirme tercihi *')).toBeInTheDocument());
    expect(screen.getByTestId('confirm-modifiers-btn')).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /İyi pişmiş/i }));
    expect(screen.getByTestId('confirm-modifiers-btn')).toBeEnabled();
    fireEvent.click(screen.getByTestId('confirm-modifiers-btn'));

    await waitFor(() => expect(screen.queryByText('Pişirme tercihi *')).not.toBeInTheDocument());
    expect(screen.getByText('İyi pişmiş')).toBeInTheDocument();
  });

  it('allows marking ready lines as delivered', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'ord-active-2',
          orderNumber: '#ORD-202',
          organizationUnitId: 'ou-1',
          tableId: 'tbl-1',
          tableNumber: '1',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 180,
          lines: [
            {
              id: 11,
              productVariantId: 'variant-1',
              quantity: 1,
              unitPrice: 180,
              lineTotal: 180,
              status: OrderLineStatus.Ready,
            },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00Z',
        },
      ],
    });

    vi.mocked(orderService.markLinesDelivered).mockResolvedValue({} as any);

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-202')).toBeInTheDocument();
    });

    const deliverBtn = screen.getByTestId('mark-delivered-11');
    expect(deliverBtn).toBeInTheDocument();
    fireEvent.click(deliverBtn);

    await waitFor(() => {
      expect(orderService.markLinesDelivered).toHaveBeenCalledWith('ord-active-2', { lineIds: [11] });
    });
  });

  it('creates order when clicking "Siparişi Aç" on draft cart with valid table in Salon mode', async () => {
    vi.mocked(orderService.create).mockResolvedValue({
      id: 'ord-created-1',
      orderNumber: '#ORD-NEW',
      organizationUnitId: 'ou-1',
      tableId: 'tbl-1',
      serviceType: ServiceType.Table,
      status: OrderStatus.Open,
      totalAmount: 180,
      lines: [],
      payments: [],
      creationTime: '2026-08-15T12:00:00Z',
    });

    vi.mocked(orderService.addLine).mockResolvedValue({} as any);

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('Burger Menü')).toBeInTheDocument();
    });

    // Select table
    fireEvent.click(screen.getByTestId('pos-table-select'));
    fireEvent.click(screen.getByText(/Masa 1/i));

    // Select sales channel
    fireEvent.click(screen.getByTestId('pos-sales-channel-select'));
    fireEvent.click(screen.getByText(/Telefon/i));

    // Add item
    fireEvent.click(screen.getByTestId('product-card-variant-1'));

    await waitFor(() => {
      const openBtn = screen.getByTestId('create-order-from-draft-btn');
      expect(openBtn).toBeEnabled();
    });

    // Click "Siparişi Aç"
    fireEvent.click(screen.getByTestId('create-order-from-draft-btn'));

    await waitFor(() => {
      expect(orderService.create).toHaveBeenCalledWith({
        serviceType: ServiceType.Table,
        tableId: 'tbl-1',
        salesChannel: SalesChannel.Phone,
      });
      expect(orderService.addLine).toHaveBeenCalledWith('ord-created-1', {
        productVariantId: 'variant-1',
        quantity: 1,
        selectedModifierOptionIds: [],
      });
    });
  });

  it('fires only NEW lines to kitchen when clicking "Yeni Satırları Mutfağa Gönder"', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'ord-live-1',
          orderNumber: '#ORD-LIVE',
          organizationUnitId: 'ou-1',
          tableId: 'tbl-1',
          tableNumber: '1',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 180,
          lines: [
            {
              id: 991,
              productVariantId: 'variant-1',
              quantity: 1,
              unitPrice: 180,
              lineTotal: 180,
              status: OrderLineStatus.New, // Needs firing
            },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00Z',
        },
      ],
    });

    vi.mocked(orderService.fireLines).mockResolvedValue({} as any);

    render(<PosTerminalView />);

    await waitFor(() => {
      expect(screen.getByText('#ORD-LIVE')).toBeInTheDocument();
    });

    const fireBtn = screen.getByTestId('pos-fire-kitchen-btn');
    expect(fireBtn).toBeEnabled();

    fireEvent.click(fireBtn);

    await waitFor(() => {
      expect(orderService.fireLines).toHaveBeenCalledWith('ord-live-1', {
        lineIds: [991],
      });
    });
  });

  it('does not show the kitchen action for direct-stock lines', async () => {
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 1,
      items: [
        {
          id: 'ord-direct-stock-1',
          orderNumber: '#ORD-DIRECT',
          organizationUnitId: 'ou-1',
          tableId: 'tbl-1',
          tableNumber: '1',
          serviceType: ServiceType.Table,
          status: OrderStatus.Open,
          totalAmount: 45,
          lines: [
            {
              id: 992,
              productVariantId: 'variant-2',
              quantity: 1,
              unitPrice: 45,
              lineTotal: 45,
              status: OrderLineStatus.New,
            },
          ],
          payments: [],
          creationTime: '2026-08-15T12:00:00Z',
        },
      ],
    });

    render(<PosTerminalView />);

    await waitFor(() => expect(screen.getByText('#ORD-DIRECT')).toBeInTheDocument());

    expect(screen.queryByTestId('pos-fire-kitchen-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('deliver-directly-992')).toBeInTheDocument();
    expect(orderService.fireLines).not.toHaveBeenCalled();
  });

  describe('Barcode Scanner Integration (FED-178)', () => {
    const simulateScan = (barcode: string) => {
      for (const char of barcode) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    };

    it('scans a barcode and adds product to draft order cart', async () => {
      vi.mocked(productBarcodeService.lookup).mockResolvedValue({
        productVariantId: 'variant-1',
        productId: 'prod-1',
        name: 'Klasik Burger (Tek)',
        code: 'BURGER-1',
        price: 150,
        unit: 'adet',
        stockMode: 1 as any,
        quantity: 1,
        matchedByBarcode: true,
      });

      render(<PosTerminalView />);

      await waitFor(() => expect(screen.getByText('#TASLAK-1')).toBeInTheDocument());

      // Simulate rapid barcode scan
      simulateScan('8690123456789');

      await waitFor(() => {
        expect(productBarcodeService.lookup).toHaveBeenCalledWith('8690123456789');
        // Item appears in cart
        expect(screen.getByText('Klasik Burger (Tek)')).toBeInTheDocument();
      });
    });

    it('adds case/pack quantity (koli carpanı) when koli barcode is scanned', async () => {
      vi.mocked(productBarcodeService.lookup).mockResolvedValue({
        productVariantId: 'variant-2',
        productId: 'prod-2',
        name: 'Kutu Kola 330ml',
        code: 'KOLA-330',
        price: 30,
        unit: 'adet',
        stockMode: 1 as any,
        quantity: 24, // 24'lü koli
        matchedByBarcode: true,
      });

      render(<PosTerminalView />);

      await waitFor(() => expect(screen.getByText('#TASLAK-1')).toBeInTheDocument());

      simulateScan('8690000000024');

      await waitFor(() => {
        expect(productBarcodeService.lookup).toHaveBeenCalledWith('8690000000024');
        expect(screen.getByText('Kutu Kola 330ml')).toBeInTheDocument();
        // Quantity should be 24 in cart line
        expect(screen.getByTestId('cart-line-qty-0')).toHaveTextContent('24');
      });
    });

    it('displays info feedback and does not fail when barcode returns 204 (not found)', async () => {
      vi.mocked(productBarcodeService.lookup).mockResolvedValue(null);

      render(<PosTerminalView />);

      await waitFor(() => expect(screen.getByText('#TASLAK-1')).toBeInTheDocument());

      simulateScan('9999999999999');

      await waitFor(() => {
        expect(productBarcodeService.lookup).toHaveBeenCalledWith('9999999999999');
        expect(screen.getByText('Barkod bulunamadı: 9999999999999')).toBeInTheDocument();
      });
    });

    it('ignores barcode scanning when a text input is currently focused', async () => {
      vi.mocked(productBarcodeService.lookup).mockClear();

      render(<PosTerminalView />);

      await waitFor(() => expect(screen.getByText('#TASLAK-1')).toBeInTheDocument());

      // Focus the product search input
      const searchInput = screen.getByTestId('pos-product-search-input');
      searchInput.focus();

      simulateScan('8690123456789');

      // lookup must NOT be called because user is typing in a text field
      expect(productBarcodeService.lookup).not.toHaveBeenCalled();
    });
  });
});
