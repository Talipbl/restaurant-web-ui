import { UserManager } from 'oidc-client-ts';

// ABP React OIDC dokümantasyonundaki önerilen desen: sessiz token yenileme, ana
// uygulamayı (router, AbpContext config fetch'i vb.) gizli bir iframe içinde tekrar
// mount etmek yerine, sadece bu minimal sayfayı yükler ve sonucu üst pencereye iletir.
// signinSilentCallback() sadece mevcut URL'i ayrıştırıp üst pencereye postMessage ile
// iletir; gerçek doğrulama üst penceredeki asıl UserManager örneğinde yapılır — bu
// yüzden authority/client_id burada işlevsel değil, sadece tip zorunluluğunu karşılar.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:44361';
const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI ?? 'http://localhost:5173/auth/callback';

new UserManager({
  authority: BASE_URL,
  client_id: 'Restaurant_React',
  redirect_uri: REDIRECT_URI,
}).signinSilentCallback().catch((err) => {
  console.error('Sessiz token yenileme callback hatası:', err);
});
