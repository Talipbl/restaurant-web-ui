import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import profileService from '../profileService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('profileService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the current user profile from the ABP account endpoint', async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { userName: 'ayse', isExternal: false, hasPassword: true },
    });

    const profile = await profileService.getProfile();

    expect(apiClient.get).toHaveBeenCalledWith('/account/my-profile');
    expect(profile.userName).toBe('ayse');
  });

  /** ABP'nin iyimser kilidi buna bakar - damga düşerse başka sekmedeki değişiklik sessizce ezilir. */
  it('sends the concurrency stamp back when updating the profile', async () => {
    (apiClient.put as any).mockResolvedValueOnce({ data: {} });

    await profileService.updateProfile({
      userName: 'ayse',
      email: 'ayse@example.com',
      concurrencyStamp: 'stamp-1',
    });

    expect(apiClient.put).toHaveBeenCalledWith('/account/my-profile', {
      userName: 'ayse',
      email: 'ayse@example.com',
      concurrencyStamp: 'stamp-1',
    });
  });

  it('posts the current and new password to the change-password endpoint', async () => {
    (apiClient.post as any).mockResolvedValueOnce({ data: {} });

    await profileService.changePassword({
      currentPassword: 'Old1!',
      newPassword: 'New1!',
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/account/my-profile/change-password',
      { currentPassword: 'Old1!', newPassword: 'New1!' },
    );
  });

  /** hasPassword=false olan (dış sağlayıcıdan gelen) kullanıcıda ABP mevcut parolayı sormaz. */
  it('omits the current password when the account has none yet', async () => {
    (apiClient.post as any).mockResolvedValueOnce({ data: {} });

    await profileService.changePassword({ newPassword: 'New1!' });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/account/my-profile/change-password',
      { currentPassword: undefined, newPassword: 'New1!' },
    );
  });
});
