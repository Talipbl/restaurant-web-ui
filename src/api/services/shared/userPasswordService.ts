import apiClient from '../../apiClient';

/**
 * Yöneticinin BAŞKA bir kullanıcının parolasını sıfırlaması. ABP'nin
 * `PUT /identity/users/{id}` ucu yerine dar bir uç kullanılır: o uç tüm kullanıcı DTO'sunu
 * (roller + concurrencyStamp dahil) ister ve şube (OU) kapsamı tanımaz.
 *
 * Sunucu tarafı kuralları (istemcide tekrarlanmaz, yalnızca UX için bilinir):
 * - Shared.Users.ResetPassword izni gerekir.
 * - Kullanıcı kendi parolasını bu uçtan sıfırlayamaz (Shared:UserPassword:CannotResetSelf) -
 *   kendi parolası için profileService.changePassword kullanılır.
 * - OrganizationUnits.ViewAll izni yoksa hedef, çağıranla ortak şubede olmalıdır
 *   (Shared:UserPassword:UserOutOfScope).
 */
export interface ResetUserPasswordDto {
  newPassword: string;
}

const ENDPOINT = '/shared/user-password';

export const userPasswordService = {
  async resetPassword(userId: string, input: ResetUserPasswordDto): Promise<void> {
    await apiClient.post(`${ENDPOINT}/${userId}/reset`, input);
  },
};

export default userPasswordService;
