import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { productService } from '../productService';

vi.mock('../../../apiClient', () => ({
  default: { post: vi.fn() },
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
});
