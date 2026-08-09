import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, login, userManager } from '../auth/authService';
import { getStoredCulture } from './abpConfigService';

export const BASE_API_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';

const apiClient = axios.create({
  baseURL: `${BASE_API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  // ABP, kültür bilgisini accept-language header'ından okur
  // withCredentials: false (Bearer token kullandığımız için cookie gerekmez)
});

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
      // CurrentOrganizationUnitMiddleware tarafından okunan resmi header: X-OrganizationUnitId
      config.headers['X-OrganizationUnitId'] = ouId;
      config.headers['OrganizationUnitId'] = ouId;
      config.headers['__ou_id'] = ouId;
    }
    const culture = getStoredCulture();
    if (culture) {
      config.headers['Accept-Language'] = culture;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ────────────────────────────────────────────────────
// 401 → otomatik yenile veya login'e yönlendir
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Sessiz token yenileme dene
        const user = await userManager.signinSilent();
        if (user?.access_token) {
          originalRequest.headers['Authorization'] = `Bearer ${user.access_token}`;
          return apiClient(originalRequest);
        }
      } catch {
        // Sessiz yenileme başarısız → login sayfasına yönlendir
        await login();
      }
    }

    // ABP hata formatı: { error: { message, details, validationErrors } }
    const abpError = (error.response?.data as any)?.error;
    if (abpError?.message) {
      return Promise.reject(new Error(abpError.message));
    }

    return Promise.reject(error);
  }
);

export default apiClient;
