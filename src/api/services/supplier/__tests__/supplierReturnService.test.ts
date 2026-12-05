import { describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { supplierReturnService, SupplierReturnReasonType } from '../supplierReturnService';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe('supplierReturnService', () => {
  it('creates an immutable supplier return against a goods receipt line', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'return-1', documentNumber: 'IAD-001' } } as any);

    await supplierReturnService.create({
      goodsReceiptId: 'receipt-1',
      returnDate: '2026-08-22',
      documentNumber: 'IAD-001',
      lines: [{ goodsReceiptLineId: 42, quantity: 2, reasonType: SupplierReturnReasonType.Damaged }],
    });

    expect(apiClient.post).toHaveBeenCalledWith('/inventory/supplier-returns', expect.objectContaining({
      goodsReceiptId: 'receipt-1',
      lines: [expect.objectContaining({ goodsReceiptLineId: 42, reasonType: SupplierReturnReasonType.Damaged })],
    }));
  });

  it('requests supplier summary from the supplier summary endpoint', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] } as any);

    await supplierReturnService.getSummaryBySupplier({ fromDate: '2026-08-01', toDate: '2026-08-22' });

    expect(apiClient.get).toHaveBeenCalledWith('/inventory/supplier-returns/summary-by-supplier', {
      params: { fromDate: '2026-08-01', toDate: '2026-08-22' },
    });
  });
});
