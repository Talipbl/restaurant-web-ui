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
- **Stil & Tasarım**: Vanilla CSS (CSS Variables, Flexbox/Grid, Dark Mode)
- **API Servisi**: Axios (ABP Framework DTO standartları, auto authorization & `X-OrganizationUnitId` header interceptor)
- **Auth**: OpenID Connect (`oidc-client-ts` + ABP IdentityServer)
- **Test**: Vitest + React Testing Library + JSDOM
- **Statik Analiz**: Oxlint

---

## ⚙️ Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükleme
```bash
npm install
```

### 2. Ortam Değişkenleri (`.env`)
Proje kök dizininde `.env` dosyasını kontrol edin veya `.env.example` dosyasından kopyalayın:
```env
VITE_API_BASE_URL=https://localhost:44361
```

### 3. Geliştirme Sunucusu (Dev Mode)
```bash
npm run dev
```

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
