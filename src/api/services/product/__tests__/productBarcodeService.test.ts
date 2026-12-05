import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { productBarcodeService, BarcodeType } from '../productBarcodeService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('productBarcodeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches barcodes for a variant', async () => {
    const mockBarcodes = [
      {
        id: 'bc-1',
        productVariantId: 'var-1',
        value: '8690123456789',
        normalizedValue: '08690123456789',
        type: BarcodeType.Ean13,
        unitMultiplier: 1,
        isPrimary: true,
        isActive: true,
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValue({ data: mockBarcodes });

    const result = await productBarcodeService.getByVariantId('var-1');

    expect(apiClient.get).toHaveBeenCalledWith('/products/variants/var-1/barcodes');
    expect(result).toEqual(mockBarcodes);
  });

  it('creates a new barcode for a variant', async () => {
    const input = {
      value: '8690123456789',
      unitMultiplier: 1,
      isPrimary: true,
    };
    const createdBarcode = {
      id: 'bc-1',
      productVariantId: 'var-1',
      value: '8690123456789',
      normalizedValue: '08690123456789',
      type: BarcodeType.Ean13,
      unitMultiplier: 1,
      isPrimary: true,
      isActive: true,
    };
    vi.mocked(apiClient.post).mockResolvedValue({ data: createdBarcode });

    const result = await productBarcodeService.create('var-1', input);

    expect(apiClient.post).toHaveBeenCalledWith('/products/variants/var-1/barcodes', input);
    expect(result).toEqual(createdBarcode);
  });

  it('updates an existing barcode', async () => {
    const input = {
      value: '8690123456789',
      unitMultiplier: 24,
      isPrimary: false,
    };
    const updated = {
      id: 'bc-1',
      productVariantId: 'var-1',
      value: '8690123456789',
      normalizedValue: '08690123456789',
      type: BarcodeType.Ean13,
      unitMultiplier: 24,
      isPrimary: false,
      isActive: true,
    };
    vi.mocked(apiClient.put).mockResolvedValue({ data: updated });

    const result = await productBarcodeService.update('bc-1', input);

    expect(apiClient.put).toHaveBeenCalledWith('/products/barcodes/bc-1', input);
    expect(result).toEqual(updated);
  });

  it('deletes a barcode', async () => {
    vi.mocked(apiClient.delete).mockResolvedValue({ data: undefined });

    await productBarcodeService.delete('bc-1');

    expect(apiClient.delete).toHaveBeenCalledWith('/products/barcodes/bc-1');
  });

  it('activates and deactivates a barcode', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'bc-1', isActive: true } });

    await productBarcodeService.activate('bc-1');
    expect(apiClient.post).toHaveBeenCalledWith('/products/barcodes/bc-1/activate');

    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'bc-1', isActive: false } });

    await productBarcodeService.deactivate('bc-1');
    expect(apiClient.post).toHaveBeenCalledWith('/products/barcodes/bc-1/deactivate');
  });

  it('looks up a barcode and returns BarcodeLookupResultDto on 200', async () => {
    const lookupDto = {
      productVariantId: 'var-1',
      productId: 'prod-1',
      name: 'Kutu Kola 330ml',
      code: 'KOLA-330',
      price: 45,
      unit: 'adet',
      stockMode: 1,
      quantity: 24,
      matchedByBarcode: true,
    };
    vi.mocked(apiClient.get).mockResolvedValue({ status: 200, data: lookupDto });

    const result = await productBarcodeService.lookup('8690123456789');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/products/barcodes/lookup',
      expect.objectContaining({
        params: { value: '8690123456789' },
      })
    );
    expect(result).toEqual(lookupDto);
  });

  it('returns null when barcode lookup returns 204 No Content', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ status: 204, data: '' });

    const result = await productBarcodeService.lookup('9999999999999');

    expect(result).toBeNull();
  });
});
