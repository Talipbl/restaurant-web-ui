# Mimari Karar Kayıtları (ADR - Architecture Decision Records)

Bu doküman, **GustoERP Web UI** (`restaurant-web-ui`) projesinde alınan temel teknik ve mimari kararları, tasarım desenlerini, kısıtlamaları ve felsefeyi belgeler.

---

## 1. Amaç ve Kapsam (Purpose)
GustoERP Web UI; modern restoran zincirleri ve gıda işletmeleri için tasarlanmış kurumsal bir web kullanıcı arayüzüdür.
Aşağıdaki ana modülleri ve operasyonel akışları kapsar:
- **POS Satış Terminali:** Masa/paket siparişleri, dokunmatik adisyon yönetimi, ikram (comp), zayi (waste), parçalı ödeme.
- **KDS (Kitchen Display System):** Canlı mutfak sipariş akışı, pişme ve garsona teslim takibi (otomatik periyodik senkronizasyon).
- **Masa & Rezervasyon Yönetimi:** Canlı salon/masa durumları ve adisyon bağlama.
- **Stok & Reçete Yönetimi:** Hammadde takibi, reçete maliyet/kâr marjı, birim dönüşümleri (`kg`/`g`, `l`/`ml`, `adet`).
- **Tedarikçi & Satın Alma:** Satın alma siparişleri, mal kabul (goods receipt), iadeler ve tedarikçi fiyat karşılaştırma panelleri.
- **Şubeler Arası Transfer:** Şubeler ve ana depo arasında talep, onay, sevk ve kabul iş akışı.
- **ERP & Kimlik Yönetimi:** ABP Identity (Kullanıcı, Rol, Yetki), Kiracı (Tenant) yönetimi, Onboarding sihirbazı ve Denetim İzi (Audit Log).

---

## 2. Teknoloji Yığını (Stack)
- **Framework & Dil:** React 19, TypeScript 6
- **Derleme & Paketleme:** Vite 8
- **Stil & Tasarım:** Vanilla CSS (CSS Variables, Flexbox/Grid, Dark/Light Mode desteği) + `cn` class helper
- **API & HTTP İstemcisi:** Axios (BFF entegrasyonu, request/response interceptor'lar)
- **State & Sunucu Verisi:** React Context (`AbpContext`, `AbpProvider`) + TanStack Query (`queryClient`)
- **Test Altyapısı:** Vitest, React Testing Library, JSDOM
- **Statik Analiz & Linter:** Oxlint

---

## 3. Mimari Katmanlar ve Sorumluluklar (Architecture)

```
src/
├── api/             # HTTP servis katmanı (Backend REST API endpoint'leri, DTO tipleri, interceptor'lar)
├── auth/            # BFF tabanlı kimlik doğrulama köprüsü (Login/Logout yönlendirmeleri, Auth snapshot)
├── components/      # Ortak ve yeniden kullanılabilir UI bileşenleri (DataTable, Drawer, PageHeader, Toast, vb.)
├── config/          # Uygulama çalışma zamanı konfigürasyonları (basePath, environment ayarları)
├── constants/       # Sabitler ve enum karşılıkları
├── context/         # React Context sağlayıcıları (AbpContext: auth, permissions, localization, OU)
├── hooks/           # Yeniden kullanılabilir custom React hook'ları
├── lib/             # Dış kütüphane konfigürasyonları (i18n, yardımcı araçlar)
├── locales/         # Çoklu dil çeviri dosyaları
├── router.tsx       # Sayfa rotaları, Layout sarmalayıcıları ve rota koruma kuralları
├── schemas/         # Form doğrulama şemaları
├── state/           # Global client durumları (sessionLockStore vb.)
├── types/           # Global TypeScript tip tanımları ve ABP DTO modelleri
├── utils/           # Yardımcı fonksiyonlar (apiErrorHandler, formatlayıcılar, tarih/para dönüşümleri)
└── views/           # Sayfa düzeyinde domain görünümleri (POS, KDS, Envanter, Tedarikçi, Ayarlar, vb.)
```

### Katman İletişim Kuralları (Boundary Rules):
1. **Views -> API:** View bileşenleri backend ile doğrudan `fetch` veya rastgele endpoint çağrıları ile değil, daima `src/api/services/` altındaki tipli servis fonksiyonları üzerinden haberleşir.
2. **Views -> Components:** UI mantığı ve görünüm blokları `src/components/common/` bileşenlerini (`DataTable`, `Drawer`, `PageHeader`, `Toast`, `ConfirmDialog`) kullanır.
3. **Views -> Utils:** Hata yakalama ve formatlama işlemleri daima merkezi `parseApiError` gibi utility fonksiyonları üzerinden yürütülür.
4. **Context İzolasyonu:** `AbpContext` yetkilendirme (`usePermission`), lokalizasyon (`useLocalization`) ve organizasyon birimi (`useOrganizationUnit`) durumlarını sağlar.

---

## 4. Temel Tasarım Kararları ve Desenler (Patterns)

### 4.1. BFF (Backend-For-Frontend) & Çerez Tabanlı Kimlik Doğrulama
- **Karar:** Token'ların `localStorage`'da saklanması yerine `same-origin` çerez tabanlı kimlik doğrulama benimsenmiştir.
- **Gerekçe:** XSS açıklarına karşı güvenlik sağlamak ve ABP Razor Pages kimlik oturumunu React SPA (`/app`) ile sorunsuz paylaşmak.
- **Detaylar:**
  - `withCredentials: true`
  - `xsrfCookieName: 'XSRF-TOKEN'`, `xsrfHeaderName: 'RequestVerificationToken'`
  - 401 yanıtlarında otomatik olarak `/Account/Login?returnUrl=...` yönlendirmesi.
  - 423 yanıtlarında oturum kilitleme ekranı (`SESSION_LOCKED`).
  - 428 yanıtlarında `ONBOARDING_REQUIRED` veya `PIN_REQUIRED` akışına yönlendirme.

### 4.2. Çok Kiracılılık (Multi-Tenancy) ve Şube (OU) Yönetimi
- **Karar:** Çok kiracılı yapı alan adı bazlı (subdomain) çözümlenir. Şube/Organizasyon Birimi (OU) seçimi ise `X-OrganizationUnitId` HTTP header'ı ile backend'e aktarılır.
- **Gerekçe:** Tek bir SPA kod tabanında kiracı ve şube izolasyonunu şeffaf bir şekilde yönetmek.

### 4.3. Drawer (Slide-Over) Tabanlı İşlem Akışları
- **Karar:** Ekleme, düzenleme ve detay işlemleri için ayrı sayfalara gitmek yerine sayfa üzeri `Drawer` bileşenleri (`ProductFormDrawer`, `IngredientDetailDrawer`, `PaymentDrawer`, `SupplierReturnDrawer` vb.) tercih edilir.
- **Gerekçe:** Kullanıcının mevcut liste ve çalışma bağlamını kaybetmeden hızlı veri girişi ve operasyon yapmasını sağlamak.

### 4.4. Merkezi Hata Yönetimi (`parseApiError`)
- **Karar:** Tüm API hataları `src/utils/apiErrorHandler.ts` içerisindeki `parseApiError` fonksiyonu ile ayrıştırılır.
- **Gerekçe:** Backend'den dönen ABP validation errors (`validationErrors`), özel hata kodları (`abpError.code`) ve HTTP durum kodlarının tüm formlarda ve toast bildirimlerinde tutarlı Türkçe/yerelleştirilmiş mesajlara dönüşmesi.

---

## 5. Ödünleşimler (Trade-offs)
- **Çerez Tabanlı Auth Dev Proxy Gereksinimi:** Dev ortamında çerezlerin çalışabilmesi için HTTPS ve yerel dev sertifikası gereklidir (`generate-dev-cert.ps1` ve kardeş `restaurant-web` klasörü).
- **Yüksek Context Bağımlılığı:** `useLocalization` ve `usePermission` kancaları çok sayıda bileşen tarafından tüketildiğinden context sağlayıcısının performans ve test mock izolasyonu kritik önem taşır.

---

## 6. Mimari Felsefe (Philosophy)
- **Rol Odaklı Kullanıcı Deneyimi:** Dokunmatik ekranlar için hızlı POS arayüzü, mutfak için yüksek kontrastlı KDS, yöneticiler için detaylı ERP tabloları.
- **Tip Güvenliği ve Sözleşme Uyumu:** Backend DTO modelleri ile frontend TypeScript tiplerinin %100 örtüşmesi.
- **Sıfır Çökme Prensibi:** `ErrorBoundary` ve güvenli varsayılan değerlerle runtime çökmelerinin önlenmesi.
