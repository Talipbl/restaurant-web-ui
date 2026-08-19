import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { SalesChannel } from '../../../models/commerce';
import { productService } from '../productService';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe('productService status actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the activation endpoints from the product contract', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'product-1', isActive: true } });
    await productService.activate('product-1');
    await productService.deactivate('product-1');

    expect(apiClient.post).toHaveBeenNthCalledWith(1, '/products/product-1/activate');
    expect(apiClient.post).toHaveBeenNthCalledWith(2, '/products/product-1/deactivate');
  });

  it('passes the sales channel to the available-products endpoint', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [], totalCount: 0 } });

    await productService.getAvailableProducts('ou-1', { salesChannel: SalesChannel.Phone });

    expect(apiClient.get).toHaveBeenCalledWith('/products/available/ou-1', {
      params: expect.objectContaining({ salesChannel: SalesChannel.Phone }),
    });
  });
});
