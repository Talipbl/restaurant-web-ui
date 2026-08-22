import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import GoodsReceiptView from '../GoodsReceiptView';
import {
  goodsReceiptService,
  purchaseOrderService,
  PURCHASE_ORDER_STATUS,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockNavigate = vi.fn();
let mockSearchParams: { purchaseOrderId?: string } = {};

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearchParams,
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
    goodsReceiptService: {
      getList: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
    },
    purchaseOrderService: {
      getList: vi.fn(),
      get: vi.fn(),
    },
  };
});

const mockDocs = [
  {
    id: 'gr-1',
    documentNumber: 'IRS-2026-0001',
    purchaseOrderId: 'po-1',
    purchaseOrderNumber: 'PO-2026-001',
    supplierTitle: 'Özgür Gıda A.Ş.',
    receiptDate: '2026-08-15T00:00:00Z',
    currency: 'TRY',
    totalAmount: 2424,
    warnings: [],
    lines: [
      {
        purchaseOrderLineId: 101,
        ingredientName: 'Un (Baklavalık)',
        quantity: 2,
        purchaseUnitCode: 'çuval',
        unitPrice: 1200,
        taxRate: 1,
        isOverReceipt: false,
      },
    ],
  },
];

const mockSentOrder = {
  id: 'po-2',
  orderNumber: 'PO-2026-002',
  supplierId: 'sup-2',
  supplierTitle: 'Beta Tarım Ltd.',
  orderDate: '2026-08-14T00:00:00Z',
  status: PURCHASE_ORDER_STATUS.Sent,
  currency: 'TRY',
  totalAmount: 5050,
  lines: [
    {
      id: 201,
      ingredientDefinitionId: 'ing-2',
      ingredientName: 'Zeytinyağı (Riviera)',
      ingredientCode: 'ING-ZYT',
      baseUnitCode: 'lt',
      quantity: 10,
      receivedQuantity: 4,
      remainingQuantity: 6,
      purchaseUnitCode: 'teneke',
      unitPrice: 500,
      taxRate: 1,
    },
  ],
};

describe('GoodsReceiptView Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = {};

    vi.mocked(goodsReceiptService.getList).mockImplementation(async () => ({
      totalCount: 1,
      items: mockDocs as any,
    }));

    vi.mocked(purchaseOrderService.getList).mockImplementation(async () => ({
      totalCount: 1,
      items: [mockSentOrder] as any,
    }));

    vi.mocked(purchaseOrderService.get).mockImplementation(
      async () => mockSentOrder as any
    );
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <GoodsReceiptView />
      </AbpProvider>
    );

  it('renders goods receipt documents list and statistics cards', async () => {
    renderComponent();

    expect(await screen.findByText('Mal Kabul Belgeleri')).toBeInTheDocument();
    expect(screen.getByText('IRS-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-001')).toBeInTheDocument();
    expect(screen.getByText('Özgür Gıda A.Ş.')).toBeInTheDocument();
    expect(screen.getByText('2424.00 TRY')).toBeInTheDocument();
    expect(screen.getByText('Stoğa İşlendi')).toBeInTheDocument();
    expect(purchaseOrderService.getList).not.toHaveBeenCalled();
  });

  it('loads sent purchase orders only when the order picker opens', async () => {
    renderComponent();

    expect(await screen.findByText('Mal Kabul Belgeleri')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Yeni Mal Kabul/i }));

    await waitFor(() => {
      expect(purchaseOrderService.getList).toHaveBeenCalledWith({
        status: PURCHASE_ORDER_STATUS.Sent,
        maxResultCount: 200,
      });
    });
    expect(await screen.findByText('PO-2026-002')).toBeInTheDocument();
  });

  it('opens goods receipt form when URL has purchaseOrderId parameter', async () => {
    mockSearchParams = { purchaseOrderId: 'po-2' };
    renderComponent();

    expect(await screen.findByText(/Mal Kabul Girişi · PO-2026-002/i)).toBeInTheDocument();
    expect(screen.getByText(/Beta Tarım Ltd\./i)).toBeInTheDocument();
    expect(screen.getByText('Zeytinyağı (Riviera)')).toBeInTheDocument();
    expect(screen.getByLabelText(/İrsaliye \/ Belge No/i)).toBeInTheDocument();
  });

  it('validates batch number when expiration date (SKT) is provided', async () => {
    mockSearchParams = { purchaseOrderId: 'po-2' };
    renderComponent();

    expect(await screen.findByText(/Mal Kabul Girişi · PO-2026-002/i)).toBeInTheDocument();

    // Set SKT date on line
    const datePickers = document.querySelectorAll('input[type="date"]');
    // datePickers[0] is receiptDate, datePickers[1] is row expiration date
    fireEvent.change(datePickers[1], { target: { value: '2027-06-30' } });

    // Click submit without batch number
    const submitBtn = screen.getByRole('button', { name: /Kaydet ve Stoğa İşle/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/SKT girildiğinde Parti No zorunludur/i)
    ).toBeInTheDocument();
  });

  it('shows over-receipt warning when quantity exceeds remaining quantity', async () => {
    mockSearchParams = { purchaseOrderId: 'po-2' };
    renderComponent();

    expect(await screen.findByText(/Mal Kabul Girişi · PO-2026-002/i)).toBeInTheDocument();

    // Default remaining is 6. Change to 8 (+2 over-receipt)
    const qtyInputs = screen.getAllByRole('spinbutton');
    const rowQtyInput = qtyInputs[0]; // first number input in table
    fireEvent.change(rowQtyInput, { target: { value: '8' } });

    expect(await screen.findByText(/\+2\.00 Aşım/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Aşırı Teslimat \(Over-receipt\) Tespit Edildi/i)
    ).toBeInTheDocument();
  });

  it('submits goods receipt and displays result in detail drawer', async () => {
    mockSearchParams = { purchaseOrderId: 'po-2' };

    vi.mocked(goodsReceiptService.create).mockImplementation(async () => ({
      id: 'gr-202',
      documentNumber: 'IRS-TEST-01',
      purchaseOrderId: 'po-2',
      purchaseOrderNumber: 'PO-2026-002',
      supplierTitle: 'Beta Tarım Ltd.',
      receiptDate: '2026-08-15T00:00:00Z',
      currency: 'TRY',
      totalNetAmount: 3000,
      totalTaxAmount: 30,
      totalAmount: 3030,
      warnings: [],
      lines: [
        {
          purchaseOrderLineId: 201,
          ingredientName: 'Zeytinyağı (Riviera)',
          quantity: 6,
          purchaseUnitCode: 'teneke',
          unitPrice: 500,
          taxRate: 1,
          batchNumber: 'PRT-999',
          expirationDate: null,
          isOverReceipt: false,
        },
      ],
    }));

    renderComponent();

    expect(await screen.findByText(/Mal Kabul Girişi · PO-2026-002/i)).toBeInTheDocument();

    // Set doc number
    const docInput = screen.getByLabelText(/İrsaliye \/ Belge No/i);
    fireEvent.change(docInput, { target: { value: 'IRS-TEST-01' } });

    // Set batch number
    const batchInput = screen.getByPlaceholderText(/Örn: PRT-992/i);
    fireEvent.change(batchInput, { target: { value: 'PRT-999' } });

    // Click submit
    const submitBtn = screen.getByRole('button', { name: /Kaydet ve Stoğa İşle/i });
    fireEvent.click(submitBtn);

    // Confirm dialog
    expect(
      await screen.findByText('Mal Kabulü Onayla ve Stoğa İşle')
    ).toBeInTheDocument();
    expect(screen.getByText('Evet, Stoğa İşle')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Evet, Stoğa İşle'));

    await waitFor(() => {
      expect(goodsReceiptService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          purchaseOrderId: 'po-2',
          documentNumber: 'IRS-TEST-01',
        })
      );
    });

    // Detail drawer appears
    expect(await screen.findByText('Salt-Okunur Mal Kabul Kaydı')).toBeInTheDocument();
  });
});
