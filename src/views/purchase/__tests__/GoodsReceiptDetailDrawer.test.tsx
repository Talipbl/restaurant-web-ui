import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import GoodsReceiptDetailDrawer from '../components/GoodsReceiptDetailDrawer';
import { goodsReceiptService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../api/services', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    goodsReceiptService: {
      get: vi.fn(),
      getList: vi.fn(),
      create: vi.fn(),
    },
  };
});

const mockDoc = {
  id: 'gr-101',
  purchaseOrderId: 'po-1',
  purchaseOrderNumber: 'PO-2026-001',
  supplierTitle: 'Özgür Gıda A.Ş.',
  receiptDate: '2026-08-15T00:00:00Z',
  documentNumber: 'IRS-2026-0091',
  currency: 'TRY',
  notes: 'Eksiksiz teslim alındı.',
  totalNetAmount: 2400,
  totalTaxAmount: 24,
  totalAmount: 2424,
  warnings: [],
  lines: [
    {
      purchaseOrderLineId: 1,
      ingredientName: 'Un (Baklavalık)',
      ingredientCode: 'ING-UN',
      purchaseUnitCode: 'çuval',
      quantity: 2,
      unitPrice: 1200,
      taxRate: 1,
      batchNumber: 'PRT-2026-A',
      expirationDate: '2027-01-01T00:00:00Z',
      isOverReceipt: false,
    },
  ],
};

describe('GoodsReceiptDetailDrawer Component', () => {
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderComponent = (props: Partial<React.ComponentProps<typeof GoodsReceiptDetailDrawer>> = {}) =>
    render(
      <AbpProvider>
        <GoodsReceiptDetailDrawer
          isOpen={true}
          onClose={handleClose}
          receiptId="gr-101"
          initialDoc={mockDoc as any}
          {...props}
        />
      </AbpProvider>
    );

  it('renders immutable receipt details, lines, and stock impact summary', () => {
    renderComponent();

    expect(screen.getAllByText('IRS-2026-0091').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/PO-2026-001/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getByText('PRT-2026-A')).toBeInTheDocument();
    expect(screen.getByText('Stoğa İşlendi')).toBeInTheDocument();
    expect(screen.getByText('Stok ve Maliyet Etkisi Özeti')).toBeInTheDocument();
    expect(screen.getByText('Salt-Okunur Mal Kabul Kaydı')).toBeInTheDocument();
  });

  it('displays over-receipt warning banner if document contains over-receipt lines', () => {
    const overReceiptDoc = {
      ...mockDoc,
      warnings: ['Un için 1 çuval aşırı kabul yapılmıştır.'],
      lines: [
        {
          ...mockDoc.lines[0],
          isOverReceipt: true,
        },
      ],
    };

    renderComponent({ initialDoc: overReceiptDoc as any });

    expect(screen.getByText(/Aşırı Teslimat \(Over-Receipt\) Bildirimi/i)).toBeInTheDocument();
    expect(screen.getByText('Un için 1 çuval aşırı kabul yapılmıştır.')).toBeInTheDocument();
    expect(screen.getByText('Aşırı Kabul')).toBeInTheDocument();
  });
});
