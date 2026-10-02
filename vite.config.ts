import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import fs from 'node:fs';

// dev'de same-origin (`:5173`) davranışını taklit etmek için vite'ın kendi dev
// server'ı backend'e proxy'liyor, kimlik çerezleri :5173 origin'inde tutuluyor.
//
// Sertifika: backend ve vite AYNI sertifikayı kullanmalı (bkz. ../restaurant-web/etc/dev-cert/
// generate-dev-cert.ps1). ÖNEMLİ - Chromium "*.localhost" gibi ikinci seviye wildcard'ları
// REDDEDİYOR (bkz. FED-157/163 canlı bulgusu: ERR_CERT_COMMON_NAME_INVALID) - bu yüzden
// sertifika wildcard değil, her kiracı subdomain'i için AÇIK bir SAN listeler. Yeni bir dev
// kiracısı eklerken o script'i güncelleyip yeniden çalıştırmanız gerekir.
//
// PEM (pfx/PKCS12 DEĞİL) kullanılıyor: mkcert'in ürettiği .pfx, Node'un (OpenSSL 3.x) artık
// desteklemediği "legacy" bir PKCS12 şifrelemesi kullanıyor - canlı testte vite bu yüzden
// "Unsupported PKCS12 PFX data" ile başlamayı reddetti. Kestrel de aynı PEM çiftini okuyor
// (bkz. appsettings.Development.json).
const devCertDir = fileURLToPath(new URL('../restaurant-web/etc/dev-cert/', import.meta.url));
const devCertPath = process.env.VITE_DEV_CERT_PATH ?? `${devCertDir}localhost-dev.pem`;
const devCertKeyPath = process.env.VITE_DEV_CERT_KEY_PATH ?? `${devCertDir}localhost-dev-key.pem`;
const httpsOptions = fs.existsSync(devCertPath) && fs.existsSync(devCertKeyPath)
  ? { cert: fs.readFileSync(devCertPath), key: fs.readFileSync(devCertKeyPath) }
  : (console.warn(
    `[vite] Dev sertifikası bulunamadı: ${devCertPath}\n` +
    `  restaurant-web/etc/dev-cert/generate-dev-cert.ps1 çalıştırın, ya da VITE_DEV_CERT_PATH/VITE_DEV_CERT_KEY_PATH ile yol belirtin.\n` +
    `  Sertifika olmadan HTTPS/same-origin çerez auth'u ÇALIŞMAZ (bkz. FED-156/163).`
  ), undefined);

// backend'in same-origin proxy hedefi olarak kullanılacak orijin.
const backendOrigin = process.env.VITE_BACKEND_ORIGIN ?? 'https://localhost:44361'; //8443

// https://vite.dev/config/
export default defineConfig({
  // Restaurant.Web'den same-origin `/app` altında servis ediliyor.
  base: '/app/',
  plugins: [react(), tailwindcss()],
  server: {
    https: httpsOptions,
    proxy: {
      // changeOrigin:true Host header'ını backend'in kendi
      // target host'una çeviriyor, kiracı subdomain'i kayboluyor ve REST-241'in domain
      // resolver'ı kiracıyı hiç çözemiyor. changeOrigin:false ile Host, tarayıcının
      // gördüğü (subdomain'li) değeri korur.
      '/api': { target: backendOrigin, changeOrigin: false, secure: false },
      '/Account': { target: backendOrigin, changeOrigin: false, secure: false },
      '/Abp': { target: backendOrigin, changeOrigin: false, secure: false },
      '/connect': { target: backendOrigin, changeOrigin: false, secure: false },
      // Razor login sayfasının kendi companion script'leri
      // (ör. LeptonX'in kiracı-değiştirme widget'ı, /Pages/Abp/MultiTenancy/tenant-switch.js)
      // bu olmadan 404 veriyor ve widget bozuk davranarak beklenmedik kiracı subdomain'lerine
      // yönlendirebiliyor. Bu, React'in kendi API çağrılarını ETKİLEMİYORDU (onlar zaten
      // yukarıdaki /api üzerinden çalışıyordu) - yalnızca Razor sayfalarının kendi statik
      // varlıkları için gerekli.
      '/Pages': { target: backendOrigin, changeOrigin: false, secure: false },
    },
  },
});
