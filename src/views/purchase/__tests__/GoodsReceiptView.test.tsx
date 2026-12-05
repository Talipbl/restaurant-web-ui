import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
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

  describe('FED-208: Handheld Terminal, Barcode & Mobile Ergonomics Contracts', () => {
    it('increases item quantity and selects row when barcode is scanned via useBarcodeScanner', async () => {
      mockSearchParams = { purchaseOrderId: 'po-2' };
      renderComponent();

      // Form loads
      expect(await screen.findByText('Zeytinyağı (Riviera)')).toBeInTheDocument();
      expect(screen.getByTestId('barcode-ready-badge')).toBeInTheDocument();

      // Initial quantity is 6
      const qtyInput = screen.getByTestId('quantity-input-201') as HTMLInputElement;
      expect(qtyInput.value).toBe('6');

      // Simulate barcode scan with ingredientCode 'ING-ZYT' (keystrokes fired rapidly in succession)
      const barcode = 'ING-ZYT';
      act(() => {
        for (const char of barcode) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });

      // Quantity should increase from 6 to 7
      await waitFor(() => {
        expect(qtyInput.value).toBe('7');
      });
      expect(await screen.findByText(/Zeytinyağı \(Riviera\): Miktar artırıldı \(7 teneke\)/i)).toBeInTheDocument();
    });

    it('shows error toast when scanned barcode does not match any order items', async () => {
      mockSearchParams = { purchaseOrderId: 'po-2' };
      renderComponent();

      expect(await screen.findByText('Zeytinyağı (Riviera)')).toBeInTheDocument();

      // Simulate unknown barcode
      const unknownBarcode = 'UNKNOWN-BARCODE';
      act(() => {
        for (const char of unknownBarcode) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });

      expect(
        await screen.findByText(/Barkod "UNKNOWN-BARCODE" sipariş kalemleri arasında bulunamadı\./i)
      ).toBeInTheDocument();
    });

    it('allows numeric quantity input via TouchNumpad dialog', async () => {
      mockSearchParams = { purchaseOrderId: 'po-2' };
      renderComponent();

      expect(await screen.findByText('Zeytinyağı (Riviera)')).toBeInTheDocument();

      // Click TouchNumpad button for line 201
      const numpadBtn = screen.getByTestId('numpad-btn-201');
      expect(numpadBtn).toBeInTheDocument();
      fireEvent.click(numpadBtn);

      // TouchNumpad dialog opens with title
      expect(screen.getByText(/Zeytinyağı \(Riviera\) \(teneke\) - Miktar Girişi/i)).toBeInTheDocument();

      // Press clear 'C', then press '8'
      fireEvent.click(screen.getByRole('button', { name: 'C' }));
      fireEvent.click(screen.getByRole('button', { name: '8' }));

      // Click Confirm button in numpad
      fireEvent.click(screen.getByRole('button', { name: /Onayla/i }));

      // Input should update to 8
      const qtyInput = screen.getByTestId('quantity-input-201') as HTMLInputElement;
      expect(qtyInput.value).toBe('8');
    });

    it('shows button to navigate to purchase orders when no sent orders are available', async () => {
      vi.mocked(purchaseOrderService.getList).mockResolvedValueOnce({
        totalCount: 0,
        items: [],
      });

      renderComponent();

      expect(await screen.findByText('Mal Kabul Belgeleri')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Yeni Mal Kabul/i }));

      // Empty state inside modal should display redirect button
      const goToPoBtn = await screen.findByTestId('go-to-purchase-orders-btn');
      expect(goToPoBtn).toBeInTheDocument();
      expect(goToPoBtn).toHaveTextContent(/Satın Alma Siparişlerine Git/i);

      fireEvent.click(goToPoBtn);
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/purchase-orders' });
    });

    it('collapses summary stats cards on mobile and allows toggle expansion', async () => {
      renderComponent();

      expect(await screen.findByText('Mal Kabul Belgeleri')).toBeInTheDocument();

      // Mobile toggle button should exist
      const toggleBtn = screen.getByTestId('toggle-mobile-stats-btn');
      expect(toggleBtn).toBeInTheDocument();
      expect(toggleBtn).toHaveAttribute('aria-label');

      // Click toggle button to expand stats on mobile
      fireEvent.click(toggleBtn);
      expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    });

    it('renders table headers with localization and dark mode styling', async () => {
      renderComponent();

      expect(await screen.findByText('Mal Kabul Belgeleri')).toBeInTheDocument();

      // Check localized headers are present
      expect(screen.getByText('Kabul Tarihi')).toBeInTheDocument();
      expect(screen.getByText('Kalem')).toBeInTheDocument();
      expect(screen.getByText('Toplam Tutar')).toBeInTheDocument();
      expect(screen.getByText('Stok Durumu')).toBeInTheDocument();
      expect(screen.getByText('Aksiyon')).toBeInTheDocument();

      // Table container has dark mode class
      const tableContainer = screen.getByTestId('goods-receipts-table-container');
      expect(tableContainer.className).toContain('dark:bg-slate-900');
    });
  });
});
