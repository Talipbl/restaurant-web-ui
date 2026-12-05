import { describe, it, expect, vi, beforeEach } from 'vitest';
import { categoryService, type CreateProductCategoryDto } from '../categoryService';
import apiClient from '../../../apiClient';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('categoryService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getLookup fetches active categories from /products/categories/lookup', async () => {
    const mockLookup = [
      { id: '1', name: 'İçecekler', code: 'DRINKS' },
      { id: '2', name: 'Yiyecekler', code: 'FOODS' },
    ];
    (apiClient.get as any).mockResolvedValueOnce({ data: mockLookup });

    const result = await categoryService.getLookup();
    expect(apiClient.get).toHaveBeenCalledWith('/products/categories/lookup');
    expect(result).toEqual(mockLookup);
  });

  it('createCategory posts data to /products/categories', async () => {
    const dto: CreateProductCategoryDto = {
      name: 'Soğuk İçecekler',
      code: 'COLD_DRINKS',
      description: 'Soğuk meşrubatlar',
      parentCategoryId: '1',
      iconUrl: 'https://example.com/icon.svg',
      colorCode: '#0EA5E9',
      displayOrder: 10,
    };

    const mockResponse = {
      id: '10',
      ...dto,
      isActive: true,
      creationTime: '2026-08-13T10:00:00Z',
    };
    (apiClient.post as any).mockResolvedValueOnce({ data: mockResponse });

    const result = await categoryService.createCategory(dto);
    expect(apiClient.post).toHaveBeenCalledWith('/products/categories', dto);
    expect(result).toEqual(mockResponse);
  });

  it('getList fetches category list from /products/categories', async () => {
    const mockList = [
      { id: '1', name: 'İçecekler', code: 'DRINKS', displayOrder: 1, isActive: true },
    ];
    (apiClient.get as any).mockResolvedValueOnce({ data: mockList });

    const result = await categoryService.getList();
    expect(apiClient.get).toHaveBeenCalledWith('/products/categories', undefined);
    expect(result).toEqual(mockList);
  });

  it('supports category filters and active-status endpoints', async () => {
    (apiClient.get as any).mockResolvedValueOnce({ data: [] });
    (apiClient.post as any).mockResolvedValue({ data: { id: 'category-1', isActive: true } });

    await categoryService.getList({ isActive: true, parentCategoryId: null });
    await categoryService.activate('category-1');
    await categoryService.deactivate('category-1');

    expect(apiClient.get).toHaveBeenCalledWith('/products/categories', { params: { isActive: true, parentCategoryId: null } });
    expect(apiClient.post).toHaveBeenNthCalledWith(1, '/products/categories/category-1/activate');
    expect(apiClient.post).toHaveBeenNthCalledWith(2, '/products/categories/category-1/deactivate');
  });
});
