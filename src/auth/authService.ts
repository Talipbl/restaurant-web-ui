import { useAbp } from '../context/AbpContext';
import type { CurrentUser } from '../types/abp';
import { isBoxEnvironment } from '../config/env';
import { APP_BASE_PATH } from '../config/basePath';
import { boxLogout } from '../api/services/account/boxAccountService';

/** Kutunun kendi giriş ekranı; Razor `/Account/Login`'in kutuda karşılığı yoktur. */
export const BOX_LOGIN_PATH = `${APP_BASE_PATH}/login`;

/**
 * Giriş ekranına yönlendirir.
 *
 * Ortam ayrımı zorunlu: bulutta giriş Razor `/Account/Login` sayfasındadır, kutuda ise o sayfa
 * HİÇ YOKTUR — kutu yalnız API ve SPA servis eder (bkz. BranchBoxModule). Ayrım yapılmadığında
 * kutudaki her anonim istek 404'e gidip beyaz ekranla sonuçlanır; kutunun gerçek giriş yolu
 * kullanıcı adı + PIN ile `POST /api/branchbox/account/login`'dir.
 */
export function login(): void {
  if (isBoxEnvironment()) {
    // Zaten giriş ekranındaysak yeniden yönlendirme kurma: 401 dönen her çağrı buraya
    // düşüyor ve giriş ekranının kendi istekleri de 401 alabilir.
    if (window.location.pathname === BOX_LOGIN_PATH) {
      return;
    }
    window.location.assign(BOX_LOGIN_PATH);
    return;
  }

  const returnUrl = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/Account/Login?returnUrl=${encodeURIComponent(returnUrl)}`);
}

/**
 * Oturumu kapatır. Kutuda çerezi veren de kapatan da kutunun kendisidir; bulutta Razor
 * `/Account/Logout` sayfası kullanılır.
 */
export async function logout(): Promise<void> {
  localStorage.removeItem('__ou_id');

  if (isBoxEnvironment()) {
    try {
      await boxLogout();
    } catch {
      // Çerez zaten geçersizse ya da kutu yanıt vermiyorsa bile kullanıcıyı giriş ekranına al:
      // burada takılı kalmak, kilitli bir terminalde vardiya devrini imkânsız kılardı.
    }
    window.location.assign(BOX_LOGIN_PATH);
    return;
  }

  window.location.assign('/Account/Logout');
}

export function useAuthSnapshot(): { user: CurrentUser | null; isAuthenticated: boolean } {
  const { config } = useAbp();
  return {
    user: config?.currentUser ?? null,
    isAuthenticated: config?.currentUser?.isAuthenticated ?? false,
  };
}
