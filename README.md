# GustoERP - Restoran ve Kurumsal ERP Web Kullanıcı Arayüzü

GustoERP Web UI, modern restoran zincirleri ve gıda işletmeleri için tasarlanmış canlı POS (Hızlı Satış), Mutfak Şefi Ekranı (KDS), Masa Yönetimi, Hammadde & Reçete Takibi, Şubeler Arası Stok Transferi, Tedarikçi Fiyatlandırması ve ERP Admin yönetim platformudur.

## 🚀 Özellikler & Modüller

### 1. POS Satış & Mutfak (KDS)
- **Dokunmatik POS Terminali**: Masa ve paket sipariş açma, adisyona ürün ekleme, ikram (Comp), zayi (Waste) kaydetme, sipariş satırı iptali (Void Line) ve parçalı ödeme (Nakit, Kredi Kartı, Yemek Kartı).
- **Mutfak Ekranı (KDS - Kitchen Display System)**: Mutfağa düşen siparişlerin (Fired) canlı takibi, pişme ve garsona teslim durumlarının 10 saniyede bir otomatik senkronizasyonu.
- **Masa Yönetimi**: Canlı masa durumları (Dolu, Boş, Rezerve) ve hızlı adisyon görüntüleme.

### 2. Stok & Envanter Yönetimi
- **Hammadde & Reçete Yönetimi**: Kritik stok uyarıları (Reorder Point), otomatik maliyet ve kâr marjı hesaplama.
- **Hammadde Birim Dönüşümleri**: `kg` <-> `g`, `litre` <-> `ml`, `adet` dönüşüm oranları ve aktiflik kontrolü.
- **Şubeler Arası Stok Transferi**: Şubeler ve ana depo arasında hammadde transfer talebi oluşturma, onaylama, sevk etme ve teslim alma.
- **Satın Alma Siparişleri & Önerileri**: Tedarikçi bazında otomatik satın alma önerileri ve sipariş takibi.
- **Stok Sayımı & Hareket Geçmişi**: Manuel stok düzeltme ve tüm stok hareketlerinin audit takibi.

### 3. Ürün, Tedarikçi & Şube Yönetimi
- **Kategori & Ürün Portalı**: Görsel ürün kataloğu, fiyatlandırma, reçete bağlantısı ve şube kullanılabilirlik (Product Availability per Branch) kontrolü.
- **Tedarikçi Fiyatlandırma**: Hammadde bazında tedarikçi birim fiyatları, minimum sipariş miktarı ve fiyat karşılaştırma paneli.
- **Şube (Organization Unit) Context**: Aktif şube seçimi ve backend oturum senkronizasyonu.

### 4. Admin & Sistem Ayarları
- **ABP Identity Integration**: ABP Kullanıcı, Rol, Kiracı (Tenant) ve Denetim İzi (Audit Log) yönetimi.
- **Sistem Ayarları**: Ondalıklı miktar izni, hedef kâr marjı, otomatik satın alma taslakları ve e-posta uyarı yapılandırmaları.
- **Hata Yönetimi (Error Boundary)**: Render hatalarında uygulamanın çökmesini engelleyen güvenli fallback ekranı.

---

## 🛠️ Teknolojik Mimari

- **Framework**: React 19, TypeScript 6, Vite 8
- **Stil & Tasarım**: Tailwind CSS v4 + CSS değişkenleri / dokunmatik tasarım token'ları, koyu tema (`dark:`)
- **UI Bileşenleri**: Radix UI primitive'leri + `src/components/ui` (shadcn tarzı), `lucide-react` ikonları
- **Yönlendirme**: TanStack Router (rota korumaları `beforeLoad`)
- **API Servisi**: Axios (ABP Framework DTO standartları, auto authorization & `X-OrganizationUnitId` header interceptor) + TanStack Query
- **Formlar**: React Hook Form + Zod
- **Yerelleştirme**: i18next (Türkçe, İngilizce, Rusça)
- **Auth**: Çerez tabanlı (BFF) - React same-origin (`/app`) servis edilir, Razor Pages'in kimlik çerezini paylaşır (bkz. FED-160)
- **Test**: Vitest + React Testing Library + JSDOM, Playwright (gerçek tarayıcıda dokunma hedefi ve taşma testleri)
- **Statik Analiz**: Oxlint + `tsc -b`

---

## ⚙️ Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükleme
```bash
npm install
```

### 2. Ortam Değişkenleri (`.env`)
Proje kök dizininde `.env` dosyasını kontrol edin veya `.env.example` dosyasından kopyalayın. API base URL göreli olduğu için (bkz. FED-160) ayrıca ayarlamaya gerek yok; dev proxy hedefini değiştirmek isterseniz `restaurant-web-ui/vite.config.ts`'teki `VITE_BACKEND_ORIGIN`/`VITE_DEV_CERT_PATH`/`VITE_DEV_CERT_KEY_PATH`'e bakın.

### 3. Geliştirme Sunucusu (Dev Mode)

> **Önkoşul (bkz. FED-163):** Dev server, `restaurant-web` backend'ini same-origin taklit etmek için proxy'liyor ve HTTPS ile çalışıyor — bu, `restaurant-web`'in `etc/dev-cert/generate-dev-cert.ps1` script'iyle üretilen bir sertifika gerektiriyor. `restaurant-web`'in README'sindeki "Dev sertifikası (`/app` ve kiracı subdomain'leri)" bölümüne bakın. Sertifika yoksa dev server yine açılır ama HTTP üzerinden — çerez tabanlı auth (bkz. FED-160) bu durumda çalışmaz.
>
> `restaurant-web` ve `restaurant-web-ui`'nin **kardeş klasörler** olduğu varsayılır (`VITE_DEV_CERT_PATH`/`VITE_DEV_CERT_KEY_PATH` ile override edilebilir). Backend'in kendisi `https://localhost:44361`'de çalışıyor olmalı (`VITE_BACKEND_ORIGIN` ile override edilebilir).

```bash
npm run dev
```

Uygulama `https://localhost:5173/app/` yerine, bir kiracıyla test etmek için `https://{kiracı-slug}.localhost:5173/app/` üzerinden açılmalı (ör. `https://yildiz-restoran.localhost:5173/app/`) - `/api`, `/Account`, `/Abp`, `/connect` yolları backend'e proxy'lenir, Host header'ı korunur (`changeOrigin: false`) böylece REST-241'in domain tabanlı kiracı çözümlemesi dev'de de çalışır.

### 4. Testleri Çalıştırma (Vitest)
```bash
npm test
```

### 5. Production Derleme (Build)
```bash
npm run build
```

---

## 🛡️ Test Altyapısı

Projede `Vitest` ve `@testing-library/react` kullanılarak servis katmanı ve DTO hesaplamaları test edilmektedir.
- `orderService.test.ts`: DTO hesaplama yardımcıları (`getOrderPaidAmount`, `getOrderRemainingAmount`), `PaymentType` ve `WasteReason` enum doğrulaması.
- `ErrorBoundary.test.tsx`: Render hatalarında fallback ekranı testi.
