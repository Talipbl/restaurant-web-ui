import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Giriş/çıkış yönlendirmesinin ORTAM AYRIMI.
 *
 * Kutuda Razor `/Account/Login` sayfası HİÇ YOKTUR — kutu yalnız API ve SPA servis eder. Ayrım
 * yapılmadığı sürece kutudaki her anonim istek o sayfaya gidip 404 alıyor ve kullanıcı beyaz
 * ekranda kalıyordu; kutunun gerçek giriş yolu `POST /api/branchbox/account/login`'dir.
 *
 * Bu davranış yalnız çalışma anında görünür: derleme de testlerin geri kalanı da ayrımın
 * kaybolduğunu göstermez.
 */

const isBoxEnvironment = vi.fn();
const boxLogout = vi.fn();

vi.mock('../../config/env', () => ({
  isBoxEnvironment: () => isBoxEnvironment(),
}));

vi.mock('../../api/services/account/boxAccountService', () => ({
  boxLogout: () => boxLogout(),
}));

// Vite `base: '/app/'` ile derleniyor; testte BASE_URL '/' olduğu için yol köke düşer.
vi.mock('../../config/basePath', () => ({
  APP_BASE_PATH: '/app',
}));

const assign = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { assign, pathname: '/app/dashboard', search: '' },
  });
});

afterEach(() => {
  vi.resetModules();
});

async function importAuthService() {
  return import('../authService');
}

describe('authService — kutu ortamı', () => {
  beforeEach(() => isBoxEnvironment.mockReturnValue(true));

  it('girişi kutunun kendi PIN ekranına yönlendirir, Razor sayfasına DEĞİL', async () => {
    const { login } = await importAuthService();

    login();

    expect(assign).toHaveBeenCalledWith('/app/login');
    expect(assign).not.toHaveBeenCalledWith(expect.stringContaining('/Account/Login'));
  });

  it('zaten giriş ekranındayken yeniden yönlendirmez (401 döngüsü)', async () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { assign, pathname: '/app/login', search: '' },
    });
    const { login } = await importAuthService();

    login();

    expect(assign).not.toHaveBeenCalled();
  });

  it('çıkışta kutunun logout ucunu çağırır ve PIN ekranına döner', async () => {
    boxLogout.mockResolvedValue(undefined);
    const { logout } = await importAuthService();

    await logout();

    expect(boxLogout).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/app/login');
    expect(assign).not.toHaveBeenCalledWith('/Account/Logout');
  });

  it('logout ucu hata verse de kullanıcıyı giriş ekranına alır', async () => {
    // Kutu yanıt vermiyorsa kullanıcıyı burada bırakmak, kilitli bir terminalde vardiya
    // devrini imkânsız kılardı.
    boxLogout.mockRejectedValue(new Error('ağ hatası'));
    const { logout } = await importAuthService();

    await logout();

    expect(assign).toHaveBeenCalledWith('/app/login');
  });
});

describe('authService — bulut ortamı', () => {
  beforeEach(() => isBoxEnvironment.mockReturnValue(false));

  it('girişi Razor sayfasına returnUrl ile yönlendirir', async () => {
    const { login } = await importAuthService();

    login();

    expect(assign).toHaveBeenCalledWith(
      '/Account/Login?returnUrl=' + encodeURIComponent('/app/dashboard')
    );
  });

  it('çıkışta kutunun ucuna DOKUNMAZ', async () => {
    const { logout } = await importAuthService();

    await logout();

    expect(boxLogout).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('/Account/Logout');
  });
});
