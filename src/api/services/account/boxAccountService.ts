import apiClient from '../../apiClient';

/**
 * Şube kutusunun YEREL giriş ucu (bkz. REST-297).
 *
 * Kutu bulut oturumunu kullanmaz, kendi çerezini verir; bulut kesikken de giriş yapılabilmesi
 * bunun sebebidir. Bulut tarafındaki karşılığı Razor `/Account/Login` sayfasıdır ve kutuda o
 * sayfa YOKTUR — kutuda ona yönlendirmek 404 ile beyaz ekran demektir.
 */

export interface BoxLoginResult {
  userId: string;
  userName: string;
  name?: string | null;
  surname?: string | null;
}

/** Kullanıcı adı + PIN ile giriş. Başarılıysa kutunun kimlik çerezi set edilir. */
export async function boxLogin(userName: string, pin: string): Promise<BoxLoginResult> {
  const response = await apiClient.post<BoxLoginResult>('/branchbox/account/login', {
    userName,
    pin,
  });
  return response.data;
}

/** Oturumu kapatır. Kimliği doğrulanmamış çağrı da sorunsuz tamamlanır. */
export async function boxLogout(): Promise<void> {
  await apiClient.post('/branchbox/account/logout');
}

export default { boxLogin, boxLogout };
