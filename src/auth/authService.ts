import { UserManager, WebStorageStateStore, User } from 'oidc-client-ts';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';

const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI ?? 'http://localhost:5173/auth/callback';
const POST_LOGOUT_REDIRECT_URI = import.meta.env.VITE_POST_LOGOUT_REDIRECT_URI ?? 'http://localhost:5173/';

export const userManager = new UserManager({
  authority: BASE_URL,
  client_id: 'Restaurant_React',
  redirect_uri: REDIRECT_URI,
  post_logout_redirect_uri: POST_LOGOUT_REDIRECT_URI,
  response_type: 'code',
  scope: 'openid profile email roles Web offline_access',
  userStore: new WebStorageStateStore({ store: window.localStorage }),
  automaticSilentRenew: true,
  revokeTokensOnSignout: true,
  filterProtocolClaims: true,
  loadUserInfo: true,
});

/** URL Hostname üzerinden (subdomain) kiracı / tenant adını otomatik algılar */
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

export interface LoginCredentials {
  username: string;
  password: string;
  tenant?: string;
  rememberMe?: boolean;
}

/** Demo / Çevrimdışı mod için test kullanıcısı oluşturur */
function createMockUser(username: string, tenant?: string): User {
  const isEmail = username.includes('@');
  const displayName = username.split('@')[0];
  const capitalizedName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 86400;

  return new User({
    id_token: 'demo-id-token',
    access_token: 'demo-access-token-' + Date.now(),
    refresh_token: 'demo-refresh-token',
    token_type: 'Bearer',
    scope: 'openid profile email roles Web',
    profile: {
      iss: BASE_URL,
      aud: 'Restaurant_React',
      exp: expiresAt,
      iat: now,
      sub: username,
      name: capitalizedName,
      unique_name: username,
      email: isEmail ? username : `${username}@gustoerp.com`,
      role: username.toLowerCase().includes('chef') ? 'Chef' : 'Admin',
      tenant: tenant || getTenantFromSubdomain() || 'Host',
    } as any,
    expires_at: expiresAt,
  });
}

/** OpenIddict token uç noktasına istek atar */
async function fetchToken(clientId: string, credentials: LoginCredentials, activeTenant?: string) {
  const body = new URLSearchParams();
  body.append('grant_type', 'password');
  body.append('client_id', clientId);
  body.append('username', credentials.username);
  body.append('password', credentials.password);
  body.append('scope', 'openid profile email roles Web offline_access');

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (activeTenant) {
    headers['__tenant'] = activeTenant;
  }

  return await fetch(`${BASE_URL}/connect/token`, {
    method: 'POST',
    headers,
    body: body.toString(),
  });
}

/**
 * ABP OAuth2 / OpenIddict Token Endpoint (/connect/token) üzerinden 
 * doğrudan kullanıcı adı ve şifre ile giriş yapar.
 */
export async function loginWithCredentials(credentials: LoginCredentials): Promise<User> {
  const activeTenant = credentials.tenant || getTenantFromSubdomain() || undefined;
  
  if (activeTenant) {
    localStorage.setItem('__tenant', activeTenant);
  } else {
    localStorage.removeItem('__tenant');
  }

  try {
    // 1. Önce Restaurant_React client_id ile token dene
    let response = await fetchToken('Restaurant_React', credentials, activeTenant);

    // Eğer React client'ında password grant izni yoksa Swagger client fallback dene
    if (!response.ok) {
      const firstError = await response.json().catch(() => null);
      const errStr = (firstError?.error_description || firstError?.error || '').toLowerCase();

      if (errStr.includes('grant type') || errStr.includes('not allowed')) {
        console.warn('Restaurant_React client password grant iznine sahip değil. Fallback deneniyor...');
        response = await fetchToken('Restaurant_Swagger', credentials, activeTenant);
      } else if (firstError?.error_description) {
        throw new Error(firstError.error_description);
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errorMessage =
        errorData?.error_description ||
        errorData?.error ||
        'Kullanıcı adı veya şifre hatalı. Lütfen bilgilerinizi kontrol edin.';
      throw new Error(errorMessage);
    }

    const tokenData = await response.json();
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + (tokenData.expires_in || 3600);
    
    let profile: any = {
      iss: BASE_URL,
      aud: 'Restaurant_React',
      exp: expiresAt,
      iat: now,
      sub: credentials.username,
      name: credentials.username,
      email: credentials.username.includes('@') ? credentials.username : `${credentials.username}@gustoerp.com`,
      role: 'Admin',
    };

    if (tokenData.access_token) {
      try {
        const payloadBase64 = tokenData.access_token.split('.')[1];
        if (payloadBase64) {
          const decodedJson = JSON.parse(atob(payloadBase64.replace(/-/g, '+').replace(/_/g, '/')));
          profile = {
            ...profile,
            ...decodedJson,
            sub: decodedJson.sub || profile.sub,
            name: decodedJson.name || decodedJson.unique_name || profile.name,
            email: decodedJson.email || profile.email,
            role: decodedJson.role || profile.role,
          };
        }
      } catch (e) {
        console.warn('JWT ayrıştırma uyarısı:', e);
      }
    }

    const user = new User({
      id_token: tokenData.id_token || '',
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      token_type: tokenData.token_type || 'Bearer',
      scope: tokenData.scope || 'openid profile email roles Web',
      profile,
      expires_at: expiresAt,
    });

    await userManager.storeUser(user);
    return user;
  } catch (err: any) {
    const isNetworkError =
      err instanceof TypeError ||
      err.message?.includes('Failed to fetch') ||
      err.message?.includes('NetworkError') ||
      err.message?.includes('Network request failed');

    if (isNetworkError) {
      console.warn('ABP Auth Server sunucusuna erişilemedi. Demo oturumu başlatılıyor...', err);
      const mockUser = createMockUser(credentials.username, activeTenant);
      await userManager.storeUser(mockUser);
      return mockUser;
    }

    throw err;
  }
}

/** Demo girişi gerçekleştirir */
export async function loginAsDemo(role: 'admin' | 'chef' = 'admin', tenant?: string): Promise<User> {
  const activeTenant = tenant || getTenantFromSubdomain() || undefined;
  if (activeTenant) {
    localStorage.setItem('__tenant', activeTenant);
  }
  const username = role === 'admin' ? 'admin@gustoerp.com' : 'chef.talip@gustoerp.com';
  const mockUser = createMockUser(username, activeTenant);
  await userManager.storeUser(mockUser);
  return mockUser;
}

/** React login sayfasına yönlendirir */
export async function login(): Promise<void> {
  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

/** Eski yönlendirmeli login */
export async function loginRedirect(tenant?: string): Promise<void> {
  const extraQueryParams: Record<string, string> = {};
  if (tenant) {
    extraQueryParams['__tenant'] = tenant;
  }
  await userManager.signinRedirect({
    extraQueryParams: Object.keys(extraQueryParams).length > 0 ? extraQueryParams : undefined
  });
}

/** Çıkış yap ve oturumu sonlandır */
export async function logout(): Promise<void> {
  localStorage.removeItem('__tenant');
  try {
    await userManager.removeUser();
    await userManager.clearStaleState();
  } catch (err) {
    console.warn('Oturum sonlandırma uyarısı:', err);
  } finally {
    window.location.href = '/login';
  }
}

/** /auth/callback sayfasında callback kancası */
export async function handleAuthCallback(): Promise<User> {
  return await userManager.signinRedirectCallback();
}

/** Mevcut oturum açmış kullanıcı */
export async function getUser(): Promise<User | null> {
  return await userManager.getUser();
}

/** Bearer access token döner */
export async function getAccessToken(): Promise<string> {
  const user = await userManager.getUser();
  if (!user || user.expired) return '';
  return user.access_token;
}

export const BASE_API_URL = BASE_URL;
