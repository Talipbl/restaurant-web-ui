import { createAbpReactOidcAuth } from '@volo/abp-react-oidc-auth';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';
const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI ?? 'http://localhost:5173/auth/callback';
const POST_LOGOUT_REDIRECT_URI = import.meta.env.VITE_POST_LOGOUT_REDIRECT_URI ?? 'http://localhost:5173/';

export const abpAuth = createAbpReactOidcAuth({
  authority: BASE_URL,
  clientId: 'Restaurant_React',
  redirectUri: REDIRECT_URI,
  postLogoutRedirectUri: POST_LOGOUT_REDIRECT_URI,
  scope: 'openid profile email roles Web offline_access',
  automaticSilentRenew: true,
  userStoreType: 'localStorage',
});

export const { AuthProvider, useAuth, useAuthSnapshot } = abpAuth;

/** URL Hostname üzerinden (subdomain) veya localStorage'dan kiracı / tenant adını algılar */
export function getTenantFromSubdomain(): string | null {
  const hostname = window.location.hostname;
  if (!hostname) return null;

  if (hostname.endsWith('.localhost')) {
    const parts = hostname.split('.');
    if (parts.length >= 2 && parts[0] && parts[0] !== 'www') {
      return parts[0];
    }
  }

  const parts = hostname.split('.');
  if (parts.length > 2) {
    const mainSub = parts[0];
    if (mainSub && mainSub !== 'www' && mainSub !== 'app' && mainSub !== 'api') {
      return mainSub;
    }
  }

  return localStorage.getItem('__tenant') || null;
}

/** PKCE Authorization Code akışı ile login başlatır */
export async function loginRedirect(tenant?: string): Promise<void> {
  const activeTenant = tenant || getTenantFromSubdomain();
  if (activeTenant) {
    localStorage.setItem('__tenant', activeTenant);
  }
  const extraQueryParams: Record<string, string> = {};
  if (activeTenant) {
    extraQueryParams['__tenant'] = activeTenant;
  }
  await abpAuth.login({
    extraQueryParams: Object.keys(extraQueryParams).length > 0 ? extraQueryParams : undefined,
  });
}

export const login = loginRedirect;

/** Çıkış yap ve oturumu sonlandır */
export async function logout(): Promise<void> {
  localStorage.removeItem('__tenant');
  await abpAuth.logout();
}

/** /auth/callback sayfasında OIDC callback işlemleri */
export async function handleAuthCallback() {
  return await abpAuth.handleSigninCallback();
}

/** Bearer access token döner */
export async function getAccessToken(): Promise<string> {
  const token = await abpAuth.getAccessToken();
  return token ?? '';
}

export const userManager = abpAuth.getUserManager();
export const BASE_API_URL = BASE_URL;
