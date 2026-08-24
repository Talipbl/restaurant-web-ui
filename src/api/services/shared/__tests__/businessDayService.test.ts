import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import { businessDayService, BusinessDayStatus } from '../businessDayService';

vi.mock('../../../apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

describe('businessDayService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the REST-215 business-day endpoints and typed list parameters', async () => {
    const current = {
      id: 'day-1', organizationUnitId: 'ou-1', businessDate: '2026-08-24',
      status: BusinessDayStatus.Open, openedAt: '2026-08-24T06:00:00Z', openedByUserId: 'user-1', openedByUserName: 'kasiyer',
    };
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce({ data: current })
      .mockResolvedValueOnce({ data: { totalCount: 1, items: [current] } })
      .mockResolvedValueOnce({ data: { organizationUnitId: 'ou-1', dayStartHour: 6 } });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: current }).mockResolvedValueOnce({ data: { ...current, status: BusinessDayStatus.Closed } });
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { organizationUnitId: 'ou-1', dayStartHour: 4 } });

    await expect(businessDayService.getCurrent()).resolves.toEqual(current);
    await expect(businessDayService.getList({ skipCount: 20, maxResultCount: 10, sorting: 'businessDate DESC' })).resolves.toEqual({ totalCount: 1, items: [current] });
    await expect(businessDayService.getSettings()).resolves.toEqual({ organizationUnitId: 'ou-1', dayStartHour: 6 });
    await expect(businessDayService.open()).resolves.toEqual(current);
    await expect(businessDayService.close()).resolves.toMatchObject({ status: BusinessDayStatus.Closed });
    await expect(businessDayService.updateSettings({ dayStartHour: 4 })).resolves.toEqual({ organizationUnitId: 'ou-1', dayStartHour: 4 });

    expect(apiClient.get).toHaveBeenNthCalledWith(1, '/shared/business-days/current');
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/shared/business-days', { params: { skipCount: 20, maxResultCount: 10, sorting: 'businessDate DESC' } });
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/shared/business-days/settings');
    expect(apiClient.post).toHaveBeenNthCalledWith(1, '/shared/business-days/open');
    expect(apiClient.post).toHaveBeenNthCalledWith(2, '/shared/business-days/close');
    expect(apiClient.put).toHaveBeenCalledWith('/shared/business-days/settings', { dayStartHour: 4 });
  });
});
