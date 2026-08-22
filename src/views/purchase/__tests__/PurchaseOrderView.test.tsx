import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PurchaseOrderView from '../PurchaseOrderView';
import {
  purchaseOrderService,
  supplierService,
  PURCHASE_ORDER_STATUS,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../api/queryClient', () => ({
  default: {
    invalidateQueries: vi.fn(),
  },
}));

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    purchaseOrderService: {
      getList: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      transition: vi.fn(),
      delete: vi.fn(),
    },
    supplierService: {
      getList: vi.fn(),
    },
    ingredientService: {
      getList: vi.fn(),
      get: vi.fn(),
    },
  };
});

const mockOrders = [
  {
    id: 'po-1',
    orderNumber: 'PO-2026-001',
    supplierId: 'sup-1',
    supplierTitle: 'Özgür Gıda A.Ş.',
    orderDate: '2026-08-15T00:00:00Z',
    expectedDeliveryDate: '2026-08-18T00:00:00Z',
    status: PURCHASE_ORDER_STATUS.Draft,
    currency: 'TRY',
    totalNetAmount: 2400,
    totalTaxAmount: 24,
    totalAmount: 2424,
    lines: [
      {
        id: 101,
        ingredientDefinitionId: 'ing-1',
        ingredientName: 'Un (Baklavalık)',
        quantity: 2,
        purchaseUnitCode: 'çuval',
        unitPrice: 1200,
        taxRate: 1,
        lineNetAmount: 2400,
        lineTaxAmount: 24,
        lineTotalAmount: 2424,
        receivedQuantity: 0,
        remainingQuantity: 2,
      },
    ],
  },
  {
    id: 'po-2',
    orderNumber: 'PO-2026-002',
    supplierId: 'sup-2',
    supplierTitle: 'Beta Tarım Ltd.',
    orderDate: '2026-08-14T00:00:00Z',
    expectedDeliveryDate: '2026-08-16T00:00:00Z',
    status: PURCHASE_ORDER_STATUS.Sent,
    currency: 'TRY',
    totalNetAmount: 5000,
    totalTaxAmount: 50,
    totalAmount: 5050,
    lines: [
      {
        id: 102,
        ingredientDefinitionId: 'ing-2',
        ingredientName: 'Zeytinyağı',
        quantity: 10,
        purchaseUnitCode: 'teneke',
        unitPrice: 500,
        taxRate: 1,
        lineNetAmount: 5000,
        lineTaxAmount: 50,
        lineTotalAmount: 5050,
        receivedQuantity: 5,
        remainingQuantity: 5,
      },
    ],
  },
];

const mockSuppliers = [
  { id: 'sup-1', title: 'Özgür Gıda A.Ş.', isActive: true },
  { id: 'sup-2', title: 'Beta Tarım Ltd.', isActive: true },
];

describe('PurchaseOrderView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(purchaseOrderService.getList).mockImplementation(async () => ({
      totalCount: 2,
      items: mockOrders as any,
    }));

    vi.mocked(supplierService.getList).mockImplementation(async () => ({
      totalCount: 2,
      items: mockSuppliers as any,
    }));
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <PurchaseOrderView />
      </AbpProvider>
    );

  it('renders purchase orders list, stats cards, and status tabs', async () => {
    renderComponent();

    expect(await screen.findByText('Satın Alma Siparişleri')).toBeInTheDocument();
    expect(supplierService.getList).not.toHaveBeenCalled();
    expect(screen.getByText('PO-2026-001')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-002')).toBeInTheDocument();
    expect(screen.getAllByText('Özgür Gıda A.Ş.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Beta Tarım Ltd.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Taslak').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Gönderildi').length).toBeGreaterThanOrEqual(1);
  });

  it('filters orders when status tabs are clicked', async () => {
    renderComponent();

    expect(await screen.findByText('PO-2026-001')).toBeInTheDocument();

    // Click 'Taslak' tab specifically (button containing 'Taslak' and '1')
    const allTabBtns = screen.getAllByRole('button');
    const draftTab = allTabBtns.find((b) => b.textContent?.startsWith('Taslak'));
    expect(draftTab).toBeDefined();
    fireEvent.click(draftTab!);

    expect(screen.getByText('PO-2026-001')).toBeInTheDocument();
    expect(screen.queryByText('PO-2026-002')).not.toBeInTheDocument();
  });

  it('opens create drawer and creates new draft purchase order', async () => {
    vi.mocked(purchaseOrderService.create).mockImplementation(async () => ({
      id: 'po-3',
      orderNumber: 'PO-2026-003',
      supplierId: 'sup-1',
      supplierTitle: 'Özgür Gıda A.Ş.',
      orderDate: '2026-08-15',
      status: PURCHASE_ORDER_STATUS.Draft,
      currency: 'TRY',
      totalNetAmount: 0,
      totalTaxAmount: 0,
      totalAmount: 0,
      lines: [],
    }));

    renderComponent();

    const createBtn = await screen.findByRole('button', { name: /Yeni Taslak Sipariş/i });
    fireEvent.click(createBtn);

    expect(await screen.findByText('Yeni Satın Alma Siparişi')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tedarikçi Seçiniz/i }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Özgür' } });

    await waitFor(() => {
      expect(supplierService.getList).toHaveBeenCalledWith({
        filter: 'Özgür',
        isActive: true,
        maxResultCount: 50,
      });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Özgür Gıda A.Ş.' }));

    const submitBtn = screen.getByRole('button', { name: 'Taslak Siparişi Oluştur' });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(purchaseOrderService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          supplierId: 'sup-1',
          currency: 'TRY',
        })
      );
    });
  });

  it('navigates to goods receipt when clicking Mal Kabul action on Sent order', async () => {
    renderComponent();

    expect(await screen.findByText('PO-2026-002')).toBeInTheDocument();

    const goodsReceiptBtn = screen.getByRole('button', { name: /Mal Kabul/i });
    fireEvent.click(goodsReceiptBtn);

    expect(mockNavigate).toHaveBeenCalledWith({
      to: '/goods-receipts/new',
      search: { purchaseOrderId: 'po-2' },
    });
  });
});
