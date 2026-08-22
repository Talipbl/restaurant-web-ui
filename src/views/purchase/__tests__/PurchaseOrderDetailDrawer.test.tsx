import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PurchaseOrderDetailDrawer from '../components/PurchaseOrderDetailDrawer';
import {
  purchaseOrderService,
  ingredientService,
  PURCHASE_ORDER_STATUS,
} from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockNavigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
  AbpProvider: ({ children }: any) => children,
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
      get: vi.fn(),
      updateHeader: vi.fn(),
      addLine: vi.fn(),
      updateLine: vi.fn(),
      removeLine: vi.fn(),
      transition: vi.fn(),
      delete: vi.fn(),
    },
    ingredientService: {
      getList: vi.fn(),
      get: vi.fn(),
    },
    supplierIngredientService: {
      current: vi.fn(),
    },
  };
});

const mockDraftOrder = {
  id: 'po-1',
  orderNumber: 'PO-2026-001',
  supplierId: 'sup-1',
  supplierTitle: 'Özgür Gıda A.Ş.',
  orderDate: '2026-08-15T00:00:00Z',
  expectedDeliveryDate: '2026-08-18T00:00:00Z',
  status: PURCHASE_ORDER_STATUS.Draft,
  currency: 'TRY',
  notes: 'Acil teslimat rica olunur.',
  totalNetAmount: 2400,
  totalTaxAmount: 24,
  totalAmount: 2424,
  lines: [
    {
      id: 101,
      ingredientDefinitionId: 'ing-1',
      ingredientName: 'Un (Baklavalık)',
      ingredientCode: 'ING-UN',
      baseUnitCode: 'kg',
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
};

describe('PurchaseOrderDetailDrawer Component', () => {
  const handleClose = vi.fn();
  const handleUpdate = vi.fn();
  const handleDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(purchaseOrderService.get).mockImplementation(
      async () => mockDraftOrder as any
    );

    vi.mocked(ingredientService.getList).mockImplementation(async () => ({
      totalCount: 1,
      items: [
        {
          id: 'ing-1',
          name: 'Un (Baklavalık)',
          code: 'ING-UN',
          baseUnitCode: 'kg',
        },
      ] as any,
    }));
  });

  const renderComponent = (props: Partial<React.ComponentProps<typeof PurchaseOrderDetailDrawer>> = {}) =>
    render(
      <AbpProvider>
        <PurchaseOrderDetailDrawer
          isOpen={true}
          onClose={handleClose}
          orderId="po-1"
          onOrderUpdated={handleUpdate}
          onOrderDeleted={handleDelete}
          {...props}
        />
      </AbpProvider>
    );

  it('renders draft order details, timeline stepper, line item and total summary', async () => {
    renderComponent();

    expect(await screen.findByText('PO-2026-001')).toBeInTheDocument();
    expect(screen.getAllByText(/Özgür Gıda A\.Ş\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Un (Baklavalık)')).toBeInTheDocument();
    expect(screen.getAllByText('2424.00 TRY').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Taslak').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Kalem Ekle')).toBeInTheDocument();
    expect(screen.getAllByText('Onaya Gönder').length).toBeGreaterThanOrEqual(1);
  });

  it('handles transition to submit-for-approval via confirmation dialog', async () => {
    vi.mocked(purchaseOrderService.transition).mockImplementation(async () => ({
      ...mockDraftOrder,
      status: PURCHASE_ORDER_STATUS.PendingApproval,
    }));

    renderComponent();

    const onayaGonderBtn = await screen.findByRole('button', { name: /Onaya Gönder/i });
    fireEvent.click(onayaGonderBtn);

    // Confirmation dialog appears
    expect(
      await screen.findByText(
        'Taslak sipariş onay sürecine iletilecektir. Onaya gönderildiğinde başlık ve satır değişiklikleri kilitlenecektir.'
      )
    ).toBeInTheDocument();

    const confirmBtns = screen.getAllByRole('button', { name: /Onaya Gönder/i });
    // Click the confirm button inside dialog (last one)
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);

    await waitFor(() => {
      expect(purchaseOrderService.transition).toHaveBeenCalledWith('po-1', 'submit-for-approval');
      expect(handleUpdate).toHaveBeenCalled();
    });
  });

  it('shows Goods Receipt CTA when order status is Sent', async () => {
    vi.mocked(purchaseOrderService.get).mockImplementation(async () => ({
      ...mockDraftOrder,
      status: PURCHASE_ORDER_STATUS.Sent,
    }));

    renderComponent();

    expect(await screen.findByText('Sipariş Mal Kabule Hazır')).toBeInTheDocument();
    expect(screen.getAllByText('Mal Kabul Yap').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Siparişi Kapat')).toBeInTheDocument();

    // In Sent mode, lines should be read-only (no "Kalem Ekle" button)
    expect(screen.queryByText('Kalem Ekle')).not.toBeInTheDocument();
    expect(screen.getByText('Salt-Okunur')).toBeInTheDocument();

    // Click goods receipt CTA
    fireEvent.click(screen.getByRole('button', { name: 'Mal Kabul Yap' }));

    expect(mockNavigate).toHaveBeenCalledWith({
      to: '/goods-receipts/new',
      search: { purchaseOrderId: 'po-1' },
    });
    expect(handleClose).toHaveBeenCalled();
  });
});
