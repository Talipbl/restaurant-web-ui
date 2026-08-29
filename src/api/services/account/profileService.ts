import apiClient from '../../apiClient';

/** Kullanıcının kendi profil ve hesap yönetim DTO modeli. */
export interface ProfileDto {
  userName: string;
  email?: string;
  name?: string;
  surname?: string;
  phoneNumber?: string;
  /** Dış sağlayıcıdan (SSO) gelen kullanıcı - kullanıcı adı/e-posta değiştirilemez. */
  isExternal: boolean;
  /** false ise kullanıcının henüz parolası yoktur; mevcut parola sorulmadan belirlenir. */
  hasPassword: boolean;
  concurrencyStamp?: string;
}

export interface UpdateProfileDto {
  userName: string;
  email?: string;
  name?: string;
  surname?: string;
  phoneNumber?: string;
  /**
   * ABP'nin iyimser kilidi. GET'ten gelen değer AYNEN geri gönderilmelidir - aksi halde
   * başka bir sekmede yapılan değişiklik sessizce ezilir.
   */
  concurrencyStamp?: string;
}

export interface ChangePasswordInput {
  /** hasPassword=false olan kullanıcıda boş bırakılır. */
  currentPassword?: string;
  newPassword: string;
}

const ENDPOINT = '/account/my-profile';

export const profileService = {
  async getProfile(): Promise<ProfileDto> {
    const { data } = await apiClient.get<ProfileDto>(ENDPOINT);
    return data;
  },

  async updateProfile(input: UpdateProfileDto): Promise<ProfileDto> {
    const { data } = await apiClient.put<ProfileDto>(ENDPOINT, input);
    return data;
  },

  async changePassword(input: ChangePasswordInput): Promise<void> {
    await apiClient.post(`${ENDPOINT}/change-password`, input);
  },
};

export default profileService;
