import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { login } from '../auth/authService';
import { getStoredCulture } from './abpConfigService';
import i18n from '../lib/i18n/i18n';
import queryClient from './queryClient';
import { USER_PIN_STATUS_QUERY_KEY } from './pinStatusQueryKey';
import { setSessionLocked } from '../state/sessionLockStore';
import { APP_BASE_PATH } from '../config/basePath';

// Çerez tabanlı (BFF) auth. baseURL göreli: React same-origin (`/app`)
// servis edildiği için backend'e her zaman aynı origin'den istek atılır - ayrı bir API host'u
// yok. withCredentials olmadan tarayıcı kimlik çerezini isteklere eklemez. xsrfCookieName/
// xsrfHeaderName axios'un native CSRF desteği - ABP'nin antiforgery filtresi bunu bekliyor
// (canlı doğrulandı, bkz. FED-156 - header adı DOKÜMANTASYONDAKİ 'X-XSRF-TOKEN' DEĞİL).
const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'RequestVerificationToken',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  paramsSerializer: {
    indexes: null,
  },
});

// GUID geçerlilik kontrolü
function isValidGuid(val: string): boolean {
  const guidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  return guidRegex.test(val);
}

// ── Request Interceptor ─────────────────────────────────────────────────────
// Organizasyon Birimi (X-OrganizationUnitId) ve Accept-Language'i ekle. Kimlik doğrulama ve
// CSRF header'ı axios'un kendi withCredentials/xsrfCookieName ayarları üzerinden otomatik.
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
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
// 401 → login sayfasına yönlendir; 403 → Yetkisiz erişim
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      login();
      return Promise.reject(error);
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
      if (window.location.pathname !== `${APP_BASE_PATH}/set-pin`) {
        window.location.assign(`${APP_BASE_PATH}/set-pin`);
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
