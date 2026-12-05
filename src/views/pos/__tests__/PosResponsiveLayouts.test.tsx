import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PosTerminalView from '../PosTerminalView';
import {
  categoryService,
  productService,
  tableService,
  orderService,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  SalesChannel,
} from '../../../api/services';

// Mock Restaurant Context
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

// Mock AbpContext with configurable permissions
let mockGrantedPermissions: string[] = [];

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: (perm: string) => mockGrantedPermissions.includes(perm),
    can: (perm: string) => mockGrantedPermissions.includes(perm),
    hasPermission: (perm: string) => mockGrantedPermissions.includes(perm),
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
      applyDiscount: vi.fn(),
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
  },
];

const mockTables = [
  { id: 'tbl-1', number: '1', isOccupied: false },
  { id: 'tbl-2', number: '2', isOccupied: true },
];

describe('POS Responsive Layouts and Permissions (FED-194)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRestaurantContextValue.isBranchSelected = true;

    // Default permissions: Full Manager
    mockGrantedPermissions = [
      'Order.Orders.Create',
      'Order.Orders.AddLine',
      'Order.Orders.RemoveLine',
      'Order.Orders.FireToKitchen',
      'Order.Orders.TakePayment',
      'Order.Orders.Comp',
      'Order.Orders.Waste',
      'Order.Orders.Void',
      'Order.Orders.Cancel',
      'Order.Orders.ApplyDiscount',
      'Order.Orders.TransferOwnership',
      'Order.Orders.View',
    ];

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
    vi.mocked(orderService.getList).mockResolvedValue({
      totalCount: 0,
      items: [],
    });
  });

  describe('1. Terminal Layout (width >= 1024px)', () => {
    beforeEach(() => {
      window.innerWidth = 1200;
    });

    it('renders 4-column terminal layout with 92px vertical action rail, 360px ticket panel, and vertical category rail', async () => {
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-terminal-layout')).toBeInTheDocument();
      });

      // Terminal layout elements
      expect(screen.getByTestId('pos-action-rail')).toBeInTheDocument();
      expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();
      expect(screen.getByTestId('category-rail-vertical')).toBeInTheDocument();
      expect(screen.getByText('MENÜLER')).toBeInTheDocument();

      // Tablet and Phone layouts must not exist
      expect(screen.queryByTestId('pos-tablet-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-phone-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-mobile-cart-bar')).not.toBeInTheDocument();
    });
  });

  describe('2. Tablet Layout (600px <= width < 1024px)', () => {
    beforeEach(() => {
      window.innerWidth = 800;
    });

    it('renders tablet layout with horizontal category chips, 330px ticket panel, and action grid above total', async () => {
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-tablet-layout')).toBeInTheDocument();
      });

      // Tablet layout elements
      expect(screen.getByTestId('category-rail-horizontal')).toBeInTheDocument();
      expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();

      // In Tablet ticket panel, action grid must be rendered
      expect(screen.getByTestId('pos-action-grid')).toBeInTheDocument();

      // Vertical action rail and phone bar must not exist
      expect(screen.queryByTestId('pos-terminal-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-phone-layout')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-mobile-cart-bar')).not.toBeInTheDocument();
    });
  });

  describe('3. Phone Layout (width < 600px)', () => {
    beforeEach(() => {
      window.innerWidth = 390;
    });

    it('renders phone layout with 64px fixed bottom cart bar and opens BottomSheet ticket on tap', async () => {
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-phone-layout')).toBeInTheDocument();
      });

      // Mobile elements
      expect(screen.getByTestId('pos-mobile-cart-bar')).toBeInTheDocument();
      expect(screen.getByTestId('category-rail-horizontal')).toBeInTheDocument();

      // Open orders ribbon is hidden on phone
      expect(screen.queryByTestId('open-orders-ribbon')).not.toBeInTheDocument();

      // Tap on bottom mobile cart bar opens BottomSheet
      const cartBar = screen.getByTestId('pos-mobile-cart-bar');
      fireEvent.click(cartBar);

      await waitFor(() => {
        // BottomSheet ticket panel is now visible
        expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();
        expect(screen.getByText('Adisyon Detayı')).toBeInTheDocument();
      });
    });
  });

  describe('4. Strict Permission-Based Action Visibility (Never rendered disabled)', () => {
    it('shows only order-level actions backed by the API: discount and cancel', async () => {
      window.innerWidth = 1200;
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-action-rail')).toBeInTheDocument();
      });

      expect(screen.getByTestId('pos-action-btn-discount')).toBeInTheDocument();
      expect(screen.getByTestId('pos-action-btn-cancel')).toBeInTheDocument();
      for (const id of ['new-order', 'comp', 'waste', 'transfer-waiter', 'split', 'move', 'refund', 'print']) {
        expect(screen.queryByTestId(`pos-action-btn-${id}`)).not.toBeInTheDocument();
      }
    });

    it('disables order-level actions while the selected order is an unsaved draft', async () => {
      window.innerWidth = 1200;
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-action-rail')).toBeInTheDocument();
      });

      expect(screen.getByTestId('pos-action-btn-discount')).toBeDisabled();
      expect(screen.getByTestId('pos-action-btn-cancel')).toBeDisabled();
    });

    it('cancels the order only after the confirmation dialog', async () => {
      window.innerWidth = 1200;
      vi.mocked(orderService.getList).mockResolvedValue({
        totalCount: 1,
        items: [
          {
            id: 'ord-open-1',
            orderNumber: '#SIP-020',
            tableId: 'tbl-1',
            serviceType: ServiceType.Table,
            status: OrderStatus.Open,
            totalAmount: 180,
            lines: [
              { id: 201, productVariantId: 'variant-1', quantity: 1, unitPrice: 180, lineTotal: 180, status: OrderLineStatus.New },
            ],
            payments: [],
            creationTime: new Date().toISOString(),
          } as any,
        ],
      });
      vi.mocked(orderService.cancel).mockResolvedValue({} as any);
      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('pos-action-btn-cancel')).not.toBeDisabled();
      });

      fireEvent.click(screen.getByTestId('pos-action-btn-cancel'));
      expect(orderService.cancel).not.toHaveBeenCalled();
      expect(screen.getByText('Siparişin tamamı iptal edilecek. Bu işlem geri alınamaz.')).toBeInTheDocument();
    });

    it('hides discount and cancel for a role without those permissions', async () => {
      window.innerWidth = 1200;
      mockGrantedPermissions = [
        'Order.Orders.Create',
        'Order.Orders.AddLine',
        'Order.Orders.RemoveLine',
        'Order.Orders.FireToKitchen',
      ];

      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();
      });

      expect(screen.queryByTestId('pos-action-btn-discount')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-btn-cancel')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pos-action-rail')).not.toBeInTheDocument();
    });

    it('hides TakePayment button when user lacks Order.Orders.TakePayment permission', async () => {
      window.innerWidth = 1200;
      mockGrantedPermissions = [
        'Order.Orders.Create',
        'Order.Orders.AddLine',
        'Order.Orders.RemoveLine',
        'Order.Orders.FireToKitchen',
      ];

      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByTestId('expanded-cart-panel')).toBeInTheDocument();
      });

      // Tahsilat Al butonu DOM'da hiç olmamalı
      expect(screen.queryByTestId('pos-pay-button')).not.toBeInTheDocument();
    });
  });

  describe('5. Fired Line Void Stepper Permission Verification', () => {
    it('shows error notification when attempting to decrease a fired line without void permission', async () => {
      window.innerWidth = 1200;
      // Void yetkisi yok
      mockGrantedPermissions = [
        'Order.Orders.Create',
        'Order.Orders.AddLine',
        'Order.Orders.RemoveLine',
      ];

      // Mutfağa gönderilmiş sipariş mockla
      vi.mocked(orderService.getList).mockResolvedValue({
        totalCount: 1,
        items: [
          {
            id: 'ord-fired-1',
            orderNumber: '#SIP-010',
            tableId: 'tbl-1',
            serviceType: ServiceType.Table,
            status: OrderStatus.Open,
            totalAmount: 180,
            lines: [
              {
                id: 101,
                productVariantId: 'variant-1',
                quantity: 2,
                unitPrice: 90,
                lineTotal: 180,
                status: OrderLineStatus.InKitchen,
              },
            ],
            payments: [],
            creationTime: new Date().toISOString(),
          } as any,
        ],
      });

      render(<PosTerminalView />);

      await waitFor(() => {
        expect(screen.getByText('#SIP-010')).toBeInTheDocument();
      });

      // Gönderilmiş satırın eksi butonuna tıkla
      const minusBtn = screen.getByTestId('cart-line-minus-101');
      fireEvent.click(minusBtn);

      // İptal yetkisi uyarısı görüntülenmeli
      await waitFor(() => {
        expect(screen.getByText('Gönderilmiş satırı azaltmak için iptal yetkisi gerekir')).toBeInTheDocument();
      });

      // İptal modalı açılmamalı
      expect(screen.queryByTestId('void-modal-dialog')).not.toBeInTheDocument();
    });
  });
});
