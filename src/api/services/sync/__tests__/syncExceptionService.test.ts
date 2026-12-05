import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { syncExceptionService } from '../syncExceptionService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('syncExceptionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getList calls /sync/exceptions with correct parameters', async () => {
    const mockData = {
      totalCount: 1,
      items: [
        {
          id: 'exc-1',
          errorCode: 'Sync:Replay:CatalogMismatch',
        },
      ],
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockData });

    const input = { branchId: 'ou-1', skipCount: 0, maxResultCount: 10 };
    const result = await syncExceptionService.getList(input);

    expect(apiClient.get).toHaveBeenCalledWith('/sync/exceptions', {
      params: input,
    });
    expect(result).toEqual(mockData);
  });

  it('get calls /sync/exceptions/:id', async () => {
    const mockException = {
      id: 'exc-1',
      errorCode: 'ProductDeletedOrInactive',
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockException });

    const result = await syncExceptionService.get('exc-1');

    expect(apiClient.get).toHaveBeenCalledWith('/sync/exceptions/exc-1');
    expect(result).toEqual(mockException);
  });

  it('resolve calls /sync/exceptions/:id/resolve with input body', async () => {
    const mockResolved = {
      id: 'exc-1',
      resolved: true,
      selectedAction: 'AcceptBranchPrice',
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: mockResolved });

    const input = {
      action: 'AcceptBranchPrice',
      reason: 'Fiyat farkı onaylandı',
    };
    const result = await syncExceptionService.resolve('exc-1', input);

    expect(apiClient.post).toHaveBeenCalledWith('/sync/exceptions/exc-1/resolve', input);
    expect(result).toEqual(mockResolved);
  });
});
