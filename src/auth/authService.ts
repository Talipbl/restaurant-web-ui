import { createAbpReactOidcAuth } from '@volo/abp-react-oidc-auth';
import { UserManager, WebStorageStateStore } from 'oidc-client-ts';

const CLIENT_ID = 'Restaurant_React';
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';
const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI ?? 'http://localhost:5173/auth/callback';
const POST_LOGOUT_REDIRECT_URI = import.meta.env.VITE_POST_LOGOUT_REDIRECT_URI
  ?? `${window.location.origin}/auth/logout-callback`;
// ABP React OIDC dokümantasyonundaki önerilen desen: sessiz yenileme ayrı, minimal bir
// sayfa (silent-renew.html) üzerinden yapılır — tüm SPA'yı (router + config fetch) gizli
// bir iframe içinde tekrar mount etmek istemeyiz.
// https://abp.io/docs/latest/framework/ui/react/authorization
const SILENT_REDIRECT_URI = `${window.location.origin}/silent-renew.html`;

/**
 * Sessiz yenileme iframe'i kimlik sunucusuna ulaşamadığında oidc-client bu
 * hataları da "silent renew" hatası olarak yayımlar. Bu durumda eldeki access
 * token'ı silmek, geçici bağlantı kesintisini kalıcı bir yetkilendirme
 * problemine çevirir.
 */
export function isTransientAuthNetworkError(error: unknown): boolean {
  const candidate = error as { code?: unknown; message?: unknown; name?: unknown } | undefined;
  const code = typeof candidate?.code === 'string' ? candidate.code : '';
  const message = typeof candidate?.message === 'string' ? candidate.message : String(error ?? '');

  return code === 'ERR_NETWORK'
    || code === 'ECONNABORTED'
    || code === 'ETIMEDOUT'
    || /network error|failed to fetch|load failed|timed? ?out|connection (?:reset|refused)/i.test(message);
}

/** Yalnızca window.location.hostname'in subdomain'ine bakar; localStorage'a düşmez. */
function detectSubdomainTenant(): string | null {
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

  return null;
}

/** Backend'in domain tabanlı tenant resolver'ıyla ({0}.localhost) eşleşecek authority üretir. */
function buildAuthority(baseUrl: string, tenant: string | null): string {
  if (!tenant) return baseUrl;
  try {
    const url = new URL(baseUrl);
    url.hostname = `${tenant}.${url.hostname}`;
    return url.origin;
  } catch {
    return baseUrl;
  }
}

// Uygulama talip.localhost:5173 gibi bir subdomain üzerinden açıldıysa, OIDC authority'yi
// de aynı subdomain'e taşıyoruz: backend'deki AddDomainTenantResolver("{0}.localhost")
// Host header'dan tenant'ı otomatik çözer — __tenant parametresi göndermeye gerek kalmaz.
const SUBDOMAIN_TENANT = detectSubdomainTenant();
const AUTHORITY = buildAuthority(BASE_URL, SUBDOMAIN_TENANT);

// @volo/abp-oidc-auth'un dahili createSettings() fonksiyonu maxSilentRenewTimeoutRetries /
// silentRequestTimeoutInSeconds değerlerini UserManager'a aktarmıyor. Authority erişilemez
// olduğunda (yanlış/güvenilmeyen sertifika, backend kapalı vb.) signinSilent() süresiz olarak
// her 5 saniyede bir yeniden denenip her seferinde yeni bir gizli iframe açıyor; bu da
// tarayıcı belleğinin/CPU'sunun tükenip sekmenin çökmesine yol açıyor. Bu yüzden UserManager'ı
// burada elle oluşturup deneme sayısına ve iframe zaman aşımına sınır koyuyoruz.
export const userManager = new UserManager({
  authority: AUTHORITY,
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  post_logout_redirect_uri: POST_LOGOUT_REDIRECT_URI,
  response_type: 'code',
  scope: 'openid profile email roles Web offline_access',
  loadUserInfo: true,
  automaticSilentRenew: true,
  monitorSession: false,
  includeIdTokenInSilentRenew: true,
  userStore: new WebStorageStateStore({ store: window.localStorage, prefix: `oidc.${CLIENT_ID}` }),
  silent_redirect_uri: SILENT_REDIRECT_URI,
  silentRequestTimeoutInSeconds: 10,
  maxSilentRenewTimeoutRetries: 3,
});

// Sınırlı deneme sayısı da tükenirse (silentRenewError), kullanıcıyı sonsuz döngüde
// bekletmek yerine oturumu kapatıp login ekranına düşürüyoruz (devre kesici).
userManager.events.addSilentRenewError((err) => {
  if (isTransientAuthNetworkError(err)) {
    console.warn('Sessiz token yenileme ağ hatası nedeniyle ertelendi; mevcut oturum korunuyor.', err);
    return;
  }

  console.error('Sessiz token yenileme başarısız, oturum kapatılıyor:', err);
  localStorage.removeItem('__tenant');
  void userManager.removeUser();
});

export const abpAuth = createAbpReactOidcAuth({
  authority: AUTHORITY,
  clientId: CLIENT_ID,
  redirectUri: REDIRECT_URI,
  userManager,
});

export const { AuthProvider, useAuthSnapshot } = abpAuth;

/** URL Hostname üzerinden (subdomain) veya localStorage'dan kiracı / tenant adını algılar */
export function getTenantFromSubdomain(): string | null {
  return detectSubdomainTenant() ?? localStorage.getItem('__tenant') ?? null;
}

/** Tenant adını ABP'nin beklediği tenant ID (Guid) değerine çevirir */
async function resolveTenantId(tenantName: string): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/abp/multi-tenancy/tenants/by-name/${encodeURIComponent(tenantName)}`);
  const data = await response.json();
  if (!data?.success || !data?.tenantId) {
    throw new Error(`Tenant bulunamadı: ${tenantName}`);
  }
  return data.tenantId as string;
}

/** PKCE Authorization Code akışı ile login başlatır */
export async function loginRedirect(tenant?: string): Promise<void> {
  if (SUBDOMAIN_TENANT) {
    // Authority zaten SUBDOMAIN_TENANT'a göre kuruldu (bkz. AUTHORITY); backend'in domain
    // resolver'ı Host header'dan tenant'ı otomatik çözer, __tenant parametresi gerekmez.
    localStorage.setItem('__tenant', SUBDOMAIN_TENANT);
    await abpAuth.login();
    return;
  }

  const activeTenant = tenant || localStorage.getItem('__tenant');
  const extraQueryParams: Record<string, string> = {};
  if (activeTenant) {
    localStorage.setItem('__tenant', activeTenant);
    // OpenIddictSupportedLoginModel.OnGetAsync __tenant parametresini doğrudan
    // Guid.Parse ile okuyor; tenant adı değil, tenant ID'si gönderilmeli.
    extraQueryParams['__tenant'] = await resolveTenantId(activeTenant);
  }
  await abpAuth.login({
    extraQueryParams: Object.keys(extraQueryParams).length > 0 ? extraQueryParams : undefined,
  });
}

export const login = loginRedirect;

/** Merkezi OIDC oturumunu kapatır ve logout callback rotasına yönlendirir. */
export async function logout(): Promise<void> {
  localStorage.removeItem('__tenant');
  await abpAuth.logout();
}

/** /auth/callback sayfasında OIDC callback işlemleri */
export async function handleAuthCallback() {
  return await abpAuth.handleSigninCallback();
}

/** /auth/logout-callback sayfasında OIDC logout callback işlemleri. */
export async function handleLogoutCallback() {
  return await abpAuth.handleSignoutCallback();
}

/** Bearer access token döner */
export async function getAccessToken(): Promise<string> {
  const token = await abpAuth.getAccessToken();
  return token ?? '';
}
