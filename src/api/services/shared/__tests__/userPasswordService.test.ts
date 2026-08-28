import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../../../apiClient';
import userPasswordService from '../userPasswordService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('userPasswordService', () => {
  beforeEach(() => vi.clearAllMocks());

  /**
   * ABP'nin PUT /identity/users/{id} ucu DEĞİL: o uç tüm kullanıcı DTO'sunu (roller +
   * concurrencyStamp) ister ve şube kapsamı tanımaz. Gövdede yalnızca parola gitmelidir -
   * yanlışlıkla rol ezilmesi bu sayede yapısal olarak imkânsızdır.
   */
  it('posts only the new password to the scoped admin reset endpoint', async () => {
    (apiClient.post as any).mockResolvedValueOnce({ data: {} });

    await userPasswordService.resetPassword('user-42', { newPassword: 'Yeni1!' });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/shared/user-password/user-42/reset',
      { newPassword: 'Yeni1!' },
    );
  });

  it('propagates the server error so the caller can surface its message', async () => {
    const serverError = Object.assign(new Error('Kendi parolanızı sıfırlayamazsınız.'), {
      code: 'Shared:UserPassword:CannotResetSelf',
    });
    (apiClient.post as any).mockRejectedValueOnce(serverError);

    await expect(
      userPasswordService.resetPassword('user-1', { newPassword: 'Yeni1!' }),
    ).rejects.toThrow('Kendi parolanızı sıfırlayamazsınız.');
  });
});
