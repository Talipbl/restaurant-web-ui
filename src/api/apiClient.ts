import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, isTransientAuthNetworkError, login, userManager } from '../auth/authService';
import { getStoredCulture } from './abpConfigService';
import i18n from '../lib/i18n/i18n';
import queryClient from './queryClient';
import { USER_PIN_STATUS_QUERY_KEY } from './pinStatusQueryKey';
import { setSessionLocked } from '../state/sessionLockStore';

export const BASE_API_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';

const apiClient = axios.create({
  baseURL: `${BASE_API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  paramsSerializer: {
    indexes: null,
  },
});

// Token süresi dolduğunda aynı anda dönen birden fazla 401, her isteğin ayrı bir
// silent-renew iframe'i başlatmasına neden olmamalı. Tek bir yenileme işlemi tüm
// bekleyen istekler tarafından paylaşılır.
let silentRenewPromise: ReturnType<typeof userManager.signinSilent> | null = null;

function renewAccessToken() {
  if (!silentRenewPromise) {
    silentRenewPromise = userManager.signinSilent().finally(() => {
      silentRenewPromise = null;
    });
  }

  return silentRenewPromise;
}

// GUID geçerlilik kontrolü
function isValidGuid(val: string): boolean {
  const guidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  return guidRegex.test(val);
}

// ── Request Interceptor ─────────────────────────────────────────────────────
// Her isteğe önce access token'ı, Kiracı (__tenant), Organizasyon Birimi (X-OrganizationUnitId) ve Accept-Language'i ekle
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await getAccessToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    const tenant = localStorage.getItem('__tenant');
    if (tenant) {
      config.headers['__tenant'] = tenant;
    }
    const ouId = localStorage.getItem('__ou_id');
    if (ouId && isValidGuid(ouId)) {
      config.headers['X-OrganizationUnitId'] = ouId;
    }
    const lang = i18n?.language || getStoredCulture();
    if (lang) {
      config.headers['Accept-Language'] = lang;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ────────────────────────────────────────────────────
// 401 → otomatik yenile veya login'e yönlendir; 403 → Yetkisiz erişim
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Sessiz token yenileme dene
        const user = await renewAccessToken();
        if (user?.access_token) {
          originalRequest.headers['Authorization'] = `Bearer ${user.access_token}`;
          return apiClient(originalRequest);
        }
      } catch (renewError) {
        if (isTransientAuthNetworkError(renewError)) {
          return Promise.reject(error);
        }

        // Sessiz yenileme başarısız → login sayfasına yönlendir
        await login();
        return Promise.reject(error);
      }
    }

    // bkz. REST-231/232 - oturum kilitliyken backend HER isteği 423 ile reddeder (açma ucu ve
    // statik varlıklar hariç). PIN_REQUIRED'ın aksine burada NAVİGASYON YAPILMAZ - sayfa/form
    // durumu korunmalı (bkz. REST-232 kabul kriteri). Yalnızca global bayrak set edilir; bir
    // overlay bileşeni (SessionLockOverlay) buna abone olup mevcut sayfanın ÜZERİNDE render olur.
    if (error.response?.status === 423 && (error.response.data as any)?.error === 'SESSION_LOCKED') {
      setSessionLocked(true);
      return Promise.reject(error);
    }

    // bkz. REST-230 - PIN'i olmayan kullanıcının API isteği backend middleware'i tarafından 428
    // ile reddedilir. Ana yol router guard'ıdır (bkz. router.tsx requirePinGuard); bu, yalnızca
    // cache'in bayat kaldığı nadir durumlar (ör. çoklu sekme) için bir güvenlik ağıdır.
    if (error.response?.status === 428 && (error.response.data as any)?.error === 'PIN_REQUIRED') {
      await queryClient.invalidateQueries({ queryKey: USER_PIN_STATUS_QUERY_KEY });
      if (window.location.pathname !== '/set-pin') {
        window.location.assign('/set-pin');
      }
      return Promise.reject(error);
    }

    const abpError = (error.response?.data as any)?.error;
    if (abpError?.message || error.response?.status === 403 || error.response?.data) {
      const code = abpError?.code;
      const message =
        abpError?.message ||
        (typeof error.response?.data === 'string' ? error.response.data : undefined) ||
        (error.response?.status === 403 ? 'Bu işlem için yetkiniz bulunmamaktadır.' : 'Bir hata oluştu.');
      const customErr = new Error(message) as Error & {
        code?: string;
        details?: string;
        validationErrors?: any[];
        status?: number;
        response?: AxiosError['response'];
      };
      customErr.code = code;
      customErr.details = abpError?.details;
      customErr.validationErrors = abpError?.validationErrors;
      customErr.status = error.response?.status;
      customErr.response = error.response;
      return Promise.reject(customErr);
    }

    return Promise.reject(error);
  }
);

export default apiClient;
