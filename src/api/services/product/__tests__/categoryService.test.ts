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
    expect(apiClient.get).toHaveBeenCalledWith('/products/categories');
    expect(result).toEqual(mockList);
  });
});
