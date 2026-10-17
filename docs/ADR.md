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
- **Derleme & Paketleme:** Vite 8 (`base: '/app/'`, `@tailwindcss/vite` eklentisi)
- **Stil & Tasarım:** Tailwind CSS v4 + `src/index.css` içindeki CSS değişkenleri / tasarım token'ları (`--touch-*`, `--cat-*`), `dark:` sınıflarıyla koyu tema, `cn` class helper (`clsx` + `tailwind-merge`)
- **UI Primitive'leri:** Radix UI (dialog, dropdown, popover, select, tabs) + `src/components/ui/` (shadcn tarzı, `class-variance-authority`), ikonlar `lucide-react`
- **Yönlendirme:** TanStack Router (`src/router.tsx`, `beforeLoad` korumaları) + rota meta/menü kaydı `src/config/navigation.ts`
- **API & HTTP İstemcisi:** Axios (BFF entegrasyonu, request/response interceptor'lar)
- **State & Sunucu Verisi:** React Context (`AbpContext`, `AbpProvider`) + TanStack Query (`queryClient`)
- **Formlar:** `react-hook-form` + `zod` (`@hookform/resolvers`, şemalar `src/schemas/`)
- **Yerelleştirme:** i18next + react-i18next, yerel JSON kaynakları (`src/locales/{tr,en,ru}.json`), bileşenlerde `useLocalization().l`
- **Test Altyapısı:** Vitest, React Testing Library, JSDOM; gerçek tarayıcı düzen testleri Playwright (`e2e/`)
- **Statik Analiz & Linter:** Oxlint, `tsc -b` tip denetimi (CI)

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

### 4.5. Mock Veri Politikası (Mock Data Policy)
- **Karar:** Arayüz katmanında (`src/views/`, `src/components/`) veya servis katmanında (`src/api/services/`) statik/hardcoded mock veriler ve fallback yakalama (`try/catch` ile sahte veri dönme) kesinlikle kullanılmaz. Mock veriler yalnızca test dosyaları (`__tests__/`) ve test fixture'ları kapsamında kullanılabilir.
- **Gerekçe:** Üretim kodunda yer alan mock veriler gerçek backend hatalarını gizler, geliştiricileri yanıltır ve sahte başarı hissi oluşturarak veri tutarsızlıklarına sebep olur.

### 4.6. BranchBox Kiracı ve Host Rol Ayrımı ("Host yürütür, kiracı izin verir" - ADR 2026-09-12)
- **Karar:** BranchBox geçişlerinde yürütme host tarafına (`FED-183`), ticari izin verme ve şube kapatma kararı ise kiracı portalına (`FED-182`) verilmiştir. Kiracı ekranında aktivasyon ve hazırlık butonları yer almaz.
- **Gerekçe:** Buluttan BranchBox'a geçiş esnasında şubenin tüm geçmişi aktarılır ve şube yazmaya kilitlenir. Dükkânın ne zaman kapanacağına kiracı karar vermelidir.
- **Detaylar:**
  - Onay yetkisi: `Devices.BranchBoxes.ApproveCutover` (`POST /api/sync/cutover-authorizations`).
  - Geri alma yetkisi: Paket hazırlanmadan önce serbest geri alma (`Devices.BranchBoxes.RevokeCutoverApproval`).
  - Geçiş iptali: Paket hazırlandıktan veya aktarım başladıktan sonra şube kilidini kaldırıp dükkânı yeniden açma (`Devices.BranchBoxes.AbortCutover` -> `POST /api/sync/bootstrap/abort-cutover`).
  - Operasyonel özet: Kiracı ekranı teknik donanım telemetrisi yerine aktarım ilerlemesi ve anlaşılır durum rozetleri sunar.

### 4.7. BranchBox Kanal Sağlığı ve Senkron Telemetrisi (REST-330 / FED-184)
- **Karar:** 
  - Kutu bazında tek bakışta durum tespiti için `worstState` prensibi benimsenmiştir. 8 senkronizasyon kanalı (Catalog, Identity, Configuration, Definitions, StockCommands, SoftwareRollout, CertificateRotation, BootstrapRecovery) içerisinden en kritik durum listede tek bir rozet olarak özetlenir (`Blocked` > `Failed` > `Stale` > `CatchingUp` > `Healthy`). `Unknown` durumu belirleyici olamaz ve diğer durumları maskelemez.
  - `fullResyncRequired` bayrağı asla "Healthy" veya genel durum arkasına gizlenmez; bağımsız ve belirgin bir uyarı rozeti olarak gösterilir.
  - `isDisabled` kanallar hata olarak değil, nötr bir gri etiketle ("Kiracıda Kapalı") sunulur.
  - Kiracı görünümü `isEnabled: false` olduğunda kanal sağlığı bölümünü gizler veya bilgilendirme mesajı gösterir; Host görünümü ise `tenantId` parametresiyle kiracı bazlı telemetri sorgulamayı destekler.
### 4.8. Filo Yazılım Rollout ve Kademeli Halka Dağıtımı (REST-331 / FED-185)
- **Karar:**
  - **Kademeli Halka Modeli (Phased Rings):** Filo genelinde sürüm dağıtımı risk minimizasyonu amacıyla halkalara bölünmüştür: `Canary (1)` -> `Early (2)` -> `General (3)`. Host operatörü halkaları sırayla ilerletir (`advancePlan`).
  - **Otomatik Eşik Koruması (Halted):** Açık halkadaki başarısız kutu oranı (`failureThresholdPercent`, varsayılan %20) aşıldığında plan backend tarafından otomatik olarak `Halted` (Durduruldu) durumuna çekilir. Durdurulan bir planı yeniden sürdürmek (`resumePlan`) veya iptal etmek (`cancelPlan`) zorunlu gerekçe (`reason`) gerektirir.
  - **Zorunlu Gerekçeli Denetim Günlüğü:** Kritik müdahaleler (`resume`, `cancel`, `withdraw`, kutu `desiredState` atama/temizleme) gerekçesiz çalıştırılamaz; tüm işlemler `BranchBoxRolloutAuditLog` altında kaydedilir.
  - **Ajan Olmayan (No-Agent) Kutuların Belirlenmesi:** Uyum raporunda `canSelfUpdate === false` olan kutular "Elle kurulmalı (no-agent)" uyarısıyla listelenir. Böylece operatör otomatik dağıtıma dahil olamayacak kutuları önceden belirler.
  - **Sürüm Paketi Bütünlüğü:** Yüklenen sürüm paketleri (BranchBox signed ZIP) maksimum 512 MiB limitine tabidir ve SHA256 / RSA imza doğrulaması ile güvenceye alınır.
- **Gerekçe:** Yüzlerce şube kutusuna kontrolsüz sürüm gönderilmesinin önüne geçilmesi, hatalı sürümlerin yalnızca pilot şubelerde tespit edilerek genel filoya yayılmadan durdurulması ve güvenlik güncellemelerinin uyum raporu ile şeffaf şekilde takip edilebilmesi.

### 4.9. Host Ayar Yönetimi ve Dinamik Konfigürasyon Portalı (Host Settings Architecture)
- **Karar:**
  - Host düzeyindeki sistem ayarları (SMTP yapılandırması, sistem zaman dilimi ve tüm backend modüllerine ait host ayarları) için merkezi bir yönetim arayüzü (`/host/settings` -> `HostSettingsView`) ve servis katmanı (`hostSettingsService.ts`) tesis edilmiştir.
  - Backend tarafında ABP `SettingDefinitionProvider`'dan miras alan tüm 9 sağlayıcı sınıf (`Product`, `Inventory`, `Recipe`, `Order`, `Shared`, `Onboarding`, `Sync`, `Devices`, `Localization`) ile ABP Framework standart sağlayıcıları (`EmailSettings`, `TimeZoneSettings`, `Identity`) tespit edilmiş; statik ayar sınıfları ve anahtarları `hostSettingsMetadata.ts` içinde bağlam gruplarına (Context Groups) göre haritalanmıştır.
  - Arayüz GustoERP'nin tasarım diliyle uyumlu hale getirilmiştir:
    - `<StatsGrid>` ve `<StatCard>` ile operasyonel özet kartları,
    - Segmented pill tab navigasyonu,
    - Arama, kategori filtresi ve sayfalama destekli ortak `<DataTable>` bileşeni,
    - Dinamik veri tiplerine (`boolean`, `select`, `number`, `time`, `string`) göre input sunan `EditHostSettingModal`,
    - Canlı e-posta sınaması için `/api/setting-management/emailing/send-test-email` modalı ve dijital sunucu saati widget'ı.
  - Ayar güncelleme istekleri ilgili alt servis uç noktalarına (`/products/settings`, `/inventory/settings`, `/setting-management/timezone`, `/setting-management/emailing`) yönlendirilmiştir.
- **Gerekçe:** Platform düzeyindeki kritik ayarların doğrudan veritabanına veya konfigürasyon dosyalarına girmeden UI üzerinden güvenle denetlenebilmesi ve güncellenebilmesi, çok kiracılı yapıda host varsayılanlarının şeffafça izlenebilmesi ve SMTP/saat ayarlarının tek merkezden test edilebilmesi.

### 4.10. Şube Kutusu, Terminal ve Çevre Birimleri Yönetimi (FED-179 / REST-281)
- **Karar:**
  - REST-281 domain modeli ile uyumlu olarak; şube yöneticisinin şube kutusunu, LAN terminallerini (`HardwareTerminal`: kasa, tablet) ve çevre birimlerini (`Device`: yazıcı, para çekmecesi, ödeme terminali, barkod okuyucu) tek ekrandan yönetebileceği `/admin/devices` görünümü (`BranchDevicesView`) tesis edilmiştir.
  - **3 Kritik UX Kuralının Uygulanması:**
    1. *Sır Yalnızca Bir Kez Gösterilir:* Sağlayıcı sırları (ÖKC/mali anahtarlar) kesinlikle UI üzerinde tutulmaz veya gösterilmez; bağlantı bilgisi yalnızca ağ/donanım adresini taşır.
    2. *Çevrimdışı Olmak Bozuk Olmak Değildir:* `isOnline === false` durumu arıza/kırmızı gibi değil, "Çevrimdışı (Yerel Satış Aktif)" şeklinde bilgi/mavi rozeti olarak sunulur.
    3. *Bayat Veri Yaşıyla Gösterilir:* `lastSeenAt` ve `lastHealthAt` alanları üzerinden göreli yaş hesaplanır; 10 dakikayı aşan telemetriler operasyonel olarak sarı "Bayat" rozeti ile vurgulanır.
  - **Pasif Cihaz Koruması:** `isEnabled === false` olan cihazlara test komutu gönderimi UI düzeyinde kilitlenir.
  - **Test Komutu Yaşam Döngüsü:** Test fişi, çekmece açma ve ödeme simülatörü test komutları `deviceService.sendTestCommand` ile tetiklenir; dönen komut durumu `Pending` ➔ `Claimed` ➔ `Succeeded` / `Failed` akışında asenkron polling ile kullanıcıya görselleştirilir.
- **Gerekçe:** Şube operasyonlarının kesintisiz sürmesi için donanım sağlığının, saat sapmalarının ve çevre birimi bağlantılarının şube müdürü tarafından tek merkezden izlenip test edilebilmesi.

### 4.11. Çoklu Çalışma Alanı ve Dinamik Kabuk Mimarisi (Workspace Contexts & Dynamic Shell - 2026-10-09)
- **Karar:**
  - Tüm ekranların sabit tek bir sol kenar çubuğu (Sidebar) altında çalıştırılması kısıtı kaldırılmış; donanım tipi ve kullanım amacına göre 3 çalışma alanı grubu (`WorkspaceGroup: 'operational' | 'logistics' | 'management'`) tanımlanmıştır.
  - **1. Operasyonel Ekran Grubu (`operational`):**
    - Rotalar: POS Sipariş (`/pos`), Masa Düzeni (`/tables`), Mutfak KDS (`/kds`), Siparişler (`/orders`), Kasa Oturumu (`/cash-sessions`), Günlük Operasyon (`/daily-operations`).
    - Sol sidebar tamamen gizlenir (`margin-left: 0`, `padding: 0`), ekran %100 genişlik ve yükseklikte Kiosk/Tam ekran modunda çalışır.
    - Üstte büyük dokunmatik sekmeler (min 42-48px parmak hedefli), Kiosk tam ekran geçişi (`requestFullscreen`), oturum kilidi (`/lock`), ve gerektiğinde sol kenardan açılan hızlı yönetim çekmecesi (Flyout Drawer) barındıran `OperationalHeader` sunulur.
  - **2. Depo & Mal Kabul Ekran Grubu (`logistics`):**
    - Rotalar: Mal Kabul (`/goods-receipts`), Satın Alma (`/purchase-orders`), Tedarikçi İade (`/supplier-returns`), Stok Sayımı (`/stock-counts`), Transferler (`/stock-transfers`), Tedarikçiler (`/suppliers`), Öneriler (`/order-suggestions`).
    - El terminali ve barkod okuyucuyla hızlı irsaliye/sayım girişine odaklı kompakt `LogisticsHeader` düzeni sunulur.
  - **3. Yönetim & Arka Ofis Grubu (`management`):**
    - Rotalar: Dashboard, Ürünler, Reçeteler, Raporlar, Sistem Ayarları, Kullanıcı/Rol Yetkileri, Host Portalları.
    - Zengin ERP kenar çubuğu (`Sidebar`), breadcrumbs ve veri tablolarını barındırır. Header'da tek tıkla dokunmatik satışa geçiş fırlatıcısı (`management-launch-pos-btn`) bulunur.
  - **Modlar Arası Geçiş, Kutu Açılışı ve Yönetim Çalışma Alanı İzni (FED-190):**
    - Yönetim ve ERP arka ofis ekranlarına (`management` grubu) giriş `Shared.Workspaces.Management` yetkisine bağlanmıştır.
    - Host kullanıcıları (`isHostUser`) kiracı yönetim kısıtından muaftır.
    - Yönetim izni bulunmayan operasyon personeli (kasiyer, garson) URL veya doğrudan navigasyon ile bir yönetim sayfasına (`/dashboard`, `/products`, `/reports/*`, `/admin/*`) erişmeye çalıştığında otomatik olarak operasyonel ana ekrana (`/home`) yönlendirilir.
    - Açılış yönlendirmesi (`/`):
      - Host kullanıcısı → `/host`
      - Şube Kutusu (`isBoxEnvironment()`) → `/home`
      - Kiracı kullanıcısı yönetim iznine sahipse → `/dashboard`, yetkisi yoksa → `/home`.
    - Operasyonel kabuk (`OperationalHeader`) içindeki ERP Sidebar flyout çekmecesi ve "Yönetim Paneli" butonu kaldırılmış, yönetim kabuğundaki fırlatıcı buton (`management-launch-pos-btn`) `/home` rotasına yönlendirilmiştir.
- **Gerekçe:** Restoran içi dokunmatik POS ve mutfak ekranlarında sol menünün ekran alanını israf etmesini önlemek, operasyon personelinin yetkisiz yönetim alanlarına erişimini arayüz düzeyinde temiz ve tutarlı bir UX ile sınırlamak, dokunmatik kullanım hızını artırmak ve ofis ERP'si ile şube sahasını aynı kod tabanında optimize biçimde buluşturmak.

### 4.12. Dokunmatik Tasarım ve Etkileşim Kuralları (Touch-First Tokens & Interaction Rules - FED-188)
- **Karar:**
  - Operasyon kabuğu (`.operational-shell`) altındaki tüm ekranlarda (POS Satış, Masa Düzeni, Mutfak KDS, Siparişler, Kasa Oturumu) dokunmatik ergonomi standartları benimsenmiştir:
  - **1. Dokunma Hedef Boyutları (48px / 64px):**
    - Her tıklanabilir buton, link ve etkileşimli kontrol için minimum dokunma alanı alt sınırı **`--touch-min: 48px`** olarak belirlenmiştir.
    - Ödeme Al, Mutfağa Gönder ve sepet onay çubuğu gibi birincil operasyonel aksiyonlar için hedef boyutu **`--touch-primary: 64px`**'tir.
    - Dokunmatik elemanlar arası parmak emniyet payı **`--touch-gap: 12px`**, standart köşe yuvarlatması **`--touch-radius: 12px`** olarak uygulanır.
  - **2. Hover'sız Bilgi İlkesi (Hover-Independent UI):**
    - Dokunmatik cihazlarda fare işaretçisi ve `:hover` durumu bulunmadığından; hiçbir kritik bilgi, açıklama veya operasyonel aksiyon tooltip (`title=`) arkasına gizlenemez.
    - Tüm hover stilleri CSS tarafında `@media (hover: hover)` bloğu altına izole edilerek dokunmatik ekranda "yapışkan hover" (sticky hover) bug'ları önlenir.
  - **3. Sağ Tık (Context Menu) Yokluğu:**
    - Operasyon ekranlarında sağ tık menüsü bağımlılığı bulunamaz; tüm fonksiyonlar görünür butonlar, çekmeceler (`Drawer`) veya açık eylem kartları üzerinden yürütülür.
  - **4. Swipe Yalnızca İkincil Kısayoldur (Gesture Secondary):**
    - Yatay kaydırma (swipe) jestleri hiçbir zaman bir aksiyonun veya ekran geçişinin tek yolu olamaz. Her zaman dokunulabilir görünür bir buton karşılığı bulunmalıdır.
  - **5. Kabuk Davranış Korumaları:**
    - `touch-action: manipulation`: Çift dokunmada yakınlaştırma gecikmesi (300ms tap delay) ortadan kaldırılır.
    - `overscroll-behavior: contain`: Mobilde aşağı çekince tüm sayfanın yenilenmesi (pull-to-refresh) engellenir.
    - Butonlarda `user-select: none` ve `-webkit-tap-highlight-color: transparent` uygulanır.
    - Dokunma geri bildirimi `:active` sözde sınıfı ile `transform: scale(0.97)` ölçekleme ve yüzey rengi değişimiyle anında verilir (`prefers-reduced-motion` ile uyumlu).
  - **6. Container Query ile Bileşen Odaklı Duyarlılık:**
    - Viewport bazlı medya sorguları yerine ekran kökünde `container-type: inline-size` tanımlanır.
    - Bileşenler ekran içi panellere göre uyarlanır (Telefon: `< 600px`, Tablet: `600–1023px`, Terminal: `≥ 1024px`).
- **Gerekçe:** Dokunmatik ekranların parmakla hızlı, hatasız ve gecikmesiz kullanımını garanti altına almak; tablet ve kiosk terminallerinde native mobil uygulama kalitesinde akıcı bir web deneyimi sunmak.

### 4.13. Rapor ve Günlük Operasyon Rotalarının Yönetim Grubuna Taşınması ve Rota Hiyerarşisi (FED-191)
- **Karar:**
  - Tablo ve denetim ağırlıklı ekranlar (özellikle `/daily-operations` ve `/reports/*`) dokunmatik operasyon kabuğundan (`operational`) çıkarılarak yönetim grubuna (`management`) taşınmıştır.
  - `getRouteWorkspaceGroup('/daily-operations')` artık `'management'` döner.
  - Menü yapısında (`NAVIGATION_MODULES`) "Günlük Operasyon" modülü `pos-tables-module` altından alınıp `reports` modülünün subItems listesine dahil edilmiştir. Şube kutusunda da görünürlüğü (`availableInBox`) korunmuştur.
  - Rota kayıt defterindeki (`ROUTE_REGISTRY`) ve breadcrumb zincirindeki hiyerarşi tutarsızlıkları giderilmiştir:
    - `ROUTE_REGISTRY["/pos"].parentPath`: `/reports` yerine `/home` (üst başlık: `OperationalHome`).
    - `ROUTE_REGISTRY["/orders"].titleKey`: Liste görünümü için `OrderDetail` yerine `OrdersList` (`"Siparişler & Geçmiş"`).
    - `ROUTE_REGISTRY["/orders/$id"].parentPath`: `/pos` yerine `/orders` (`OrdersList`).
    - `ROUTE_REGISTRY["/reports/cash-sessions"].parentPath`: Yanlış `/pos` hiyerarşisi yerine `/reports` (`Reports`).
    - `ROUTE_REGISTRY["/daily-operations"].parentPath`: `/pos` yerine `/reports` (`Reports`) ve `workspaceGroup: 'management'`.

### 4.14. Hub-and-Spoke Status Bar ve Operasyon Ana Ekranı (FED-192 - 2026-10-10)
- **Karar:**
  - Operasyonel kabukta (`operational` grubu) yer alan eski sabit üst sekmeler (`OPERATIONAL_TABS`) tamamen kaldırılmış, **Hub-and-Spoke** navigasyon modeli tesis edilmiştir:
    - **Hub (Merkez):** Kiosk Operasyon Ana Ekranı (`/home`).
    - **Spoke (Kollar):** Modül ekranları (`/pos`, `/tables`, `/kds`, `/orders`, `/cash-sessions`).
  - **1. Ortak Status Bar (`OperationalHeader`):**
    - Yükseklik: 68px (telefonda 60px), yüzey rengi, alt sınır çizgisi.
    - Ana ekranda (`/home`): Gusto logo amblemi ("G" kutusu) + "GustoERP" + Şube Seçici (`OrganizationUnitSelector`).
    - Modül ekranlarında: Dokunmatik `←` (Ana Ekrana Dön) butonu + Modül adı ve dinamik alt başlık.
    - Sağ taraf: İnternet ve Şube Kutusu bağlantı noktaları (`OperationalConnectionBadge`), Kullanıcı chip'i (avatar, isim, "Değiştir" butonu), Hızlı kilit butonu (`/lock`) ve Kiosk tam ekran butonu.
    - Dil ve tema seçiciler operasyon status bar'ından kaldırılmıştır.
  - **2. Operasyon Ana Ekranı (`/home`):**
    - **Terminal (≥ 1024px):** Sol 330px durum paneli (Büyük saat 84px monospace/tabular-nums, canlı tarih, 4 durum hücresi: İş günü, Kasa oturumu, Açık adisyon, Mutfakta bekleyen, Alt bar: Destek, Cihaz ayarları ve yetkiliye görünen Yönetim Paneli butonu) + Sağda 3 sütunlu fırlatıcı kart ızgarası.
    - **Tablet (600–1023px):** Üstte canlı saat ve tarih, 4 hücreli yatay sayaç şeridi, 3 sütunlu kartlar ve alt bar.
    - **Telefon (< 600px):** Kompakt 44px saat, 2×2 sayaç ızgarası, 2 sütunlu kartlar ve sarmalanan alt bar.
  - **3. Fırlatıcı Kartları (`OPERATIONAL_LAUNCHER_TILES`):**
    - `Masalar` (`/tables`), `Hızlı Satış` (`/pos?serviceType=TakeAway`), `Paket Sipariş` (`/pos?serviceType=Delivery`), `Mutfak` (`/kds`), `Siparişler` (`/orders`), `Kasa` (`/cash-sessions`).
    - Kartlar izin (`isGranted`), kutu ortamı (`isVisibleInCurrentEnvironment`) ve çevrimdışı yeteneğe (`offlineCapability`) göre filtrelenir/soluklaştırılır.
  - **4. Kesin Mock Veri Yasağı:**
    - Sayaçlar gerçek API servislerinden (`businessDayService`, `cashSessionService`, `orderService`, `tableService`) periyodik arka plan polling'i ile beslenir. Hata durumunda sahte veri üretilmez, hücre "—" gösterir ve hata `parseApiError` ile konsola loglanır.
### 4.15. POS Sipariş Ekranı: Terminal, Tablet ve Telefon Düzenleri ve İzin Kuralı (FED-194 - 2026-10-10)
- **Karar:**
  - `PosTerminalView`, farklı ekran çözünürlükleri için 3 ayrı duyarlı düzene kavuşturulmuştur (`useTouchBreakpoint`):
    - **1. Terminal (≥ 1024px):** 4 sütunlu yatay düzen (92px sol dikey `PosActionRail`, 360px `PosTicketPanel`, 4 sütunlu ürün ızgarası, 184px sağ dikey `"MENÜLER"` `CategoryRail`).
    - **2. Tablet (600–1023px):** Üst yatay chip kategori şeridi, 3 sütunlu ürün ızgarası, 330px sağ adisyon paneli ve adisyon toplamının hemen üzerinde 4 sütunlu 56px aksiyon ızgarası (`variant="grid"`).
    - **3. Telefon (< 600px):** Üst yatay kategori chip şeridi, 2 sütunlu ürün ızgarası, altta sabit 64px `PosMobileCartBar` (adet rozeti + toplam tutar) ve dokunulduğunda açılan %90 maksimum yükseklikli `BottomSheet` tam adisyon görünümü.
  - **Dinamik Status Bar Entegrasyonu (`OperationalHeaderContext`):**
    - POS ekranında çalışılırken operasyonel başlık çubuğu mevcut adisyon bağlamına göre dinamik olarak güncellenir:
      - Masa Servisi: *"Masa 12"* · *"Salon · 4 kişi"*
      - Paket Sipariş: *"Paket #P-0418"* · *"Paket Servis · Hazırlanıyor"*
      - Gel-Al: *"Gel-Al #G-0231"* · *"Tezgah Satış"*
  - **Kesin Yetkilendirme Kuralı (Role-Based Action Enforcement):**
    - Hassas adisyon işlemleri (İptal/Void, İkram/Comp, Zayi/Waste, Sipariş İptali, İskonto, Masayı Taşı, Adisyonu Böl, Personel Devri, İade) kullanıcının ABP yetkisi (`isGranted`) yoksa **kesinlikle DOM'da render edilmez** (asla disabled olarak gösterilmez).
    - Gönderilmiş (mutfakta/hazır/teslim) satırlarda adet azaltma eksi (`−`) butonuna basıldığında iptal izni (`Order.Orders.Void`) yoksa işlem engellenir ve kullanıcıya yetki uyarısı fırlatılır.
### 4.16. Operasyon Ekranları Dokunmatik, Kırılım ve Yetki Matrisi Test Mimarisi (FED-195 - 2026-10-11)
- **Karar:**
  - Operasyonel ekranların dokunmatik ergonomisi ve erişim güvenliğini garanti altına almak için 4 katmanlı test mimarisi (`src/__tests__/touch/`) devreye alınmıştır:
    1. **Asgari 48px Dokunma Hedefi Doğrulaması (`assertTouchTargetSizes`):**
       - Operasyon ekranlarındaki (`/home`, `/pos`) tüm interaktif elemanların (`button`, `a`, `[role="button"]`) en az 48px dokunma hedefine (`min-h-[48px]`, `h-12` vb.) sahip olduğunu otomatik denetler. İhlal eden butonlar hata fırlatarak yakalanır. Negatif test kontrolleriyle kuralı bozan küçük butonların yakalandığı kanıtlanmıştır.
    2. **JavaScript Seviyesinde Duyarlı Kırılım Testleri (390px, 800px, 1280px):**
       - JSDOM ortamının CSS container query ve media sorgularını hesaplayamaması problemi, bileşenlerin (`OperationalHomeView`, `PosTerminalView`) `useTouchBreakpoint()` ile reaktif DOM yönetimine bağlanmasıyla çözülmüştür. Testlerde yalnızca ilgili kırılıma ait düzen bloklarının (`home-terminal-layout`, `home-tablet-layout`, `home-phone-layout`, `pos-terminal-layout`, `pos-tablet-layout`, `pos-phone-layout`, `pos-mobile-cart-bar`) render edildiği doğrulanır.
    3. **Rol ve Yetki Matrisi Testleri (Müdür, Kasiyer, Garson):**
       - Yetkisi olmayan aksiyon ve kartlar (İkram, Zayi, İptal, İade, İskonto, Kasa, Yönetim) kesinlikle `disabled` olarak değil, DOM'da **hiç bulunmayacak şekilde** (`null` / şartlı render) test edilir.
       - İade (`refund`) gibi finansal aksiyonların genel sipariş görüntüleme (`Order.Orders.View`) yetkisiyle fallback açılması engellenmiş, doğrudan `Order.Orders.Refund` yetkisine bağlanmıştır.
    4. **Yönetim Alanı Erişim Koruması (`ManagementAccessGuard`):**
       - `PERMISSION_WORKSPACE_MANAGEMENT` izni olmayan kiracı kullanıcılarının yönetim rotalarına (`/dashboard`, `/products`) erişiminde `/home` rotasına yönlendirildiği ve yönetim kabuğunun render edilmediği; yetkili kiracı ve host kullanıcılarının ise muaf tutulduğu test edilmiştir.
- **Gerekçe:** Dokunmatik kiosk ve terminallerde parmak kullanım ergonomisini korumak, JSDOM testlerinde kırılım determinizmini sağlamak ve operasyonel arayüzlerde yetki sızıntısını sıfıra indirmek.
### 4.17. Dokunmatik Tema Token'ları ve Koyu Tema Durum Sözleşmesi (FED-204 - 2026-10-11)
- **Karar:**
  - POS bileşenlerindeki (`PosModals`, `PosOpenOrders`, `PosTicketPanel`, `PosActionRail`, `PosProductGrid`) 92 inline stil ve 68 sabit renk kodu tamamen temizlenmiş, FED-188 dokunmatik token'ları (`--touch-*`, `--cat-*`) ve Tailwind semantic `dark:` sınıflarına geçirilmiştir.
  - **1. Sıfır Sabit Renk Kuralı:** POS ve operasyonel bileşenlerde statik hex renk kodları (`#ffffff`, `#dc2626`, `#059669` vb.) ve inline stil blokları yasaklanmış; renkler tasarım token'ları ve Tailwind semantic sınıfları üzerinden tanımlanmıştır.
  - **2. Koyu Temada Seçili (Selected) Durum Sözleşmesi:**
    - `CategoryRail`: Dikey ve yatay kategori rayında seçili öğe ("Tümü" dahil), koyu temada yüksek kontrastlı birincil token (`--cat-1`, `#0284C7`) ve parlama efekti ile anında ayırt edilir.
    - `PosOpenOrders`: Seçili sipariş kartı açık ve koyu temada belirgin `border-2 border-emerald-600 dark:border-emerald-500` ve `bg-emerald-50 dark:bg-emerald-950/50` sınıfları taşır; pasif sipariş kartları ile kontrastı korunur.
    - `index.css` içindeki brute-force `!important` seçicileri (`[data-testid^="category-btn-"]`, `[data-testid^="ribbon-order-"]`) aktif durumları ezmemesi için `:not(.active)` ve `:not(.border-2)` ile sınırlandırılmıştır.
  - **3. Pasif ve Tehlikeli (Danger) Durum Ayrımı:**
    - `PosActionRail`'de taslak sipariş durumunda İptal butonu `disabled` iken tehlike rengi (açık pembe leke) taşımaz, nötr pasif sınıflara (`disabled:bg-slate-100 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-600`) bürünür. Sipariş kaydedildiğinde ise açık ve koyu temada tehlike rengi (`bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300`) canlı ve ayırt edilir biçimde render edilir.
  - **4. Ana Ekran Yönetim Paneli Butonu Dolgusu:**
    - `HomeStatusPanel` ve `OperationalHomeView`'daki Yönetim Paneli butonu açık temada `bg-slate-900 text-white`, koyu temada `dark:bg-emerald-600 dark:text-white` dolgulu olarak render edilir. `index.css`'teki `[class*="bg-slate-100"]` substring seçicisi `:not([class*="dark:"])` ile sınırlandırılarak butonun arka planının silinmesi engellenmiştir.
  - **5. Bağlantı Noktaları ve Durum Etiketleri Kontrastı:**
    - `OperationalConnectionBadge`: Buton min 48px dokunma hedefine (`min-h-[48px]`), bağlantı noktaları 12px (`w-3 h-3`) boyuta, `ring-2` ve canlı parıltı (`shadow-[0_0_8px_...]`) efektine kavuşturulmuştur.
    - `HomeStatusPanel`: "Kapanmış" (`Closed`) etiketine belirgin kontur (`border border-slate-300 dark:border-slate-600`) ve kontrast zemin (`bg-slate-200/90 dark:bg-slate-800`) verilerek koyu temada zeminle kaynaşması önlenmiştir.
- **Gerekçe:** Koyu temada kaybolan UI elemanlarını kurtarmak, POS dokunmatik kontrollerinde ergonomi ve renk kontrast standartlarını kurumsal düzeyde sağlamak.

### 4.18. Operasyonel Ana Ekran Mockup Uyumu ve Tipografi Standardı (FED-205 - 2026-10-11)
- **Karar:**
  - Operasyonel Ana Ekran (`OperationalHomeView`), Kiosk Launcher kartları (`TouchTile`) ve durum paneli (`HomeStatusPanel`) onaylı mockup tasarımına (`FED-192`) %100 uyumlu hale getirilmiştir:
  - **1. Kısa Kart Başlıkları ve Ayrık Yerelleştirme Sözleşmesi:**
    - Kart başlıklarının menü adlarından türemesi ("Masa Düzeni & Salon", "Mutfak Ekranı (KDS)", "Siparişler & Geçmiş") yasaklanmış; `OPERATIONAL_LAUNCHER_TILES` için ayrı `*TileTitle` yerelleştirme anahtarları tanımlanmıştır (`TablesTileTitle: "Masalar"`, `KdsTileTitle: "Mutfak"`, `OrdersTileTitle: "Siparişler"` vb.).
    - Kart başlıkları tek satıra sığacak şekilde düzenlenmiş; `TouchTile` başlık konteynerine `min-w-0` ve `truncate block` eklenerek beklenmeyen uzun metinlerde kart hizalarının bozulması önlenmiştir.
  - **2. Tek Ana Renk Tonu (Primary Variant Consistency):**
    - Kart ikonlarının 5 farklı renge (`success`, `warning`, `purple`, `danger`) bölünmesi kaldırılmış; mockup'taki gibi tüm fırlatıcı kartlar tutarlı tek ana renk tonuna (`variant: "primary"`, `#0284C7`) bağlanmıştır.
  - **3. Saat Tipografisi Sözleşmesi (İnce Inter ve Tabular-Nums):**
    - Durum panelindeki (`HomeStatusPanel`) saatin monospace (`font-mono`) fontla render edilmesi sonlandırılmıştır.
    - Projenin ana fontu olan Inter ile uyumlu olarak `font-sans`, ince ağırlık (`font-extralight` / `font-light`), sıkı harf aralığı (`tracking-tight`) ve sabit rakam genişliği (`tabular-nums`) standartlaştırılmıştır.
- **Gerekçe:** Restoran kiosk ve tablet ortamlarında ana ekranın mockup'taki sade, şık ve odaklanmış görsel hiyerarşisini korumak, kartların çok satıra bölünerek ızgarayı bozmasını önlemek ve tipografik tutarlılığı sağlamak.

### 4.19. Dokunmatik Boyut ve Taşma Test Mimarisi: Gerçek Tarayıcı (Playwright), Şema Uyumlu Mock'lar ve tsc -b CI Entegrasyonu (FED-206 - 2026-10-11)
- **Karar:**
  - JSDOM ortamının CSS düzen motoru ve gerçek piksel yerleşimi hesaplayamaması, gevşek sınıf adı eşleştirmeleri ve backend şemasıyla örtüşmeyen sahte mock verilerinden kaynaklanan test sızıntılarını önlemek için üç aşamalı test güvenliği standardı benimsenmiştir:
  - **1. Gerçek Tarayıcıda Dokunmatik Hedef ve Yatay Taşma Testleri (Playwright):**
    - `playwright.config.ts` altında 3 kritik kırılım (`mobile-375`: 375×667, `tablet-800`: 800×1024, `terminal-1280`: 1280×800) tanımlanmıştır.
    - `e2e/touch-targets-overflow.spec.ts` ile gerçek Chromium motorunda:
      - Sıfır yatay taşma kuralı (`document.documentElement.scrollWidth <= window.innerWidth` ve hiçbir elemanın `rect.right > window.innerWidth` olmaması),
      - Gerçek piksel dokunma hedefi (`boundingBox().width >= 48 && height >= 48`) otomatik olarak test edilir.
  - **2. Sahte Sınıf Bypass'ının Kaldırılması (`touchTestUtils.ts`):**
    - Adında sadece `touch-` geçen (örn. `touch-none`, `touch-manipulation`) rastgele sınıfların 48px kuralını geçmesini sağlayan gevşek regex bypass'ı kaldırılmıştır. Yalnızca açık Tailwind dokunmatik boyut sınıfları (`min-h-[48px]`, `h-12`, `size-12`, `min-h-12` vb.) ve inline stil `minHeight >= 48px` geçerli kabul edilmektedir.
  - **3. API Mock'larının Gerçek DTO Şemasıyla Doğrulanması (`apiMockValidator.ts`):**
    - FED-196'da olduğu gibi backend'in döndürmediği alanların (`isActive`, `isAvailableInMenu` vb.) test mock'larına eklenip gerçek arayüz hatalarının testte gizlenmesini önlemek için şema doğrulayıcı (`validateMockAgainstSchema`) ve katı mock fabrikası (`createProductLookupMock`) devreye alınmıştır. Şemada olmayan sahte bir alan eklendiğinde test `SchemaMismatchError` fırlatarak çalışmayı durdurur.
  - **4. Test Dosyalarının `tsc -b` Kapsamına Alınması ve CI Tip Denetimi:**
    - `package.json` script'leri (`"typecheck": "tsc -b"`, `"test": "tsc -b && vitest run"`) ve `.github/workflows/ci.yml` CI pipeline'ı güncellenmiştir. Vitest çalıştırmadan önce `tsc -b` test dosyaları dahil tüm projedeki prop ve DTO tip hatalarını denetler.
- **Gerekçe:** Gerçek cihazlarda (özellikle mobil 375px) üst bar ve grid taşmalarını tarayıcı düzeyinde yakalamak, mock verilerin backend sözleşmesinden sapmasını engellemek ve tip hatalarını CI aşamasında sıfırlamak.

### 4.20. Lojistik ve Depo Ekranları: İzin Tabanlı Üst Bar, Kutu Filtresi ve Kiosk Entegrasyonu (FED-207 - 2026-10-11)
- **Karar:**
  - Depo personeli ve lojistik sorumlularının lojistik ekranlarına (`/goods-receipts`, `/purchase-orders`, `/supplier-returns`, `/stock-counts`, `/stock-transfers`, `/production-orders`, `/suppliers`) kesintisiz ve güvenli erişimi için navigasyon ve kabuk hiyerarşisi yeniden yapılandırılmıştır:
  - **1. Ana Ekran (/home) Lojistik Başlatıcı Kartı:**
    - Kiosk Ana Ekranındaki (`OPERATIONAL_LAUNCHER_TILES`) modül kartlarına "Depo & Mal Kabul" (`/goods-receipts`) kartı eklenmiştir.
    - Kart görünürlüğü `PERMISSION_LOGISTICS_ANY` (`Procurement.GoodsReceipts.View`, `Procurement.PurchaseOrders.View`, `Inventory.StockCounts.View`, `Inventory.StockTransfers.View`, `Procurement.SupplierReturns.View`, `Procurement.OrderSuggestions.View`, `Inventory.ProductionOrders.View`, `Inventory.Suppliers`, `Shared.Workspaces.Logistics`) bileşik izin kümesine bağlanmıştır. Kullanıcı bu izinlerden herhangi birine sahipse kart görünür, hiçbiri yoksa gizlenir.
  - **2. Lojistik Üst Barı Sekme ve Kutu Filtresi (`LogisticsHeader`):**
    - `LOGISTICS_TABS` sekmeleri statik listeden bağımsızlaştırılarak `NAVIGATION_MODULES` içerisindeki yetki ve ortam meta verileriyle (`availableInBox`, `requiredPermission`, `requiredAnyPermissions`) dinamik senkronize edilmiştir.
    - Şube kutusu ortamında (`isBoxEnvironment() === true`) kutu mimarisinde desteklenmeyen bulut ekranları (`OrderSuggestions`, `availableInBox: false`) sekmelerden filtrelenerek gizlenmiştir.
    - Kullanıcının ABP yetkisine (`isGranted`) sahip olmadığı sekmeler DOM'da render edilmez.
  - **3. Rol Güvenliği ve Hub-and-Spoke Düğme Rotasyonu:**
    - "Yönetim" düğmesi yalnızca `Shared.Workspaces.Management` yetkisine sahip kullanıcılar için render edilir; yetkisiz personelin tıklayıp guard tarafından `/home`'a fırlatılması engellenmiştir.
    - Hızlı çıkış düğmesi ("POS / Ana Ekran"), Hub-and-Spoke modeline uygun olarak doğrudan `/pos` yerine Kiosk Ana Ekranı (`/home`) rotasına yönlendirir.
  - **4. Duyarlı Düzen ve Erişilebilirlik (1024px Tek Satır & Mobilde ≤64px):**
    - `.logistics-top-header` için `flex-wrap: nowrap` uygulanmış, sekmeler konteyneri `.logistics-tabs-nav` `flex: 1`, `min-width: 0` ve gizli scrollbar ile yatay kaydırılabilir hale getirilmiştir. 1024px ve dar ekranlarda bar asla ikinci satıra katlanmaz.
    - Mobilde (`@media (max-width: 640px)`) bar yüksekliği kesin olarak `max-height: 64px; height: 56px;` ile sınırlandırılmıştır.
    - Dokunmatik butonlar ve sekmelerin tamamına erişilebilir isim (`aria-label`) kazandırılmıştır (`BranchConnectionBadge`, `ThemeToggle`, `LogisticsHeader`).
- **Gerekçe:** Depo personeline yetkileri dahilinde pürüzsüz çalışma alanı sağlamak, kutu ortamında desteklenmeyen menülerin tıklanmasını önlemek ve mobil/terminal ekranlarında taşmaları sıfırlamak.

### 4.21. Lojistik ve Mal Kabul: El Terminali, Barkod Entegrasyonu ve Dokunmatik Giriş (FED-208 - 2026-10-11)
- **Karar:**
  - Depo ve mal kabul operasyonlarının mobil el terminalleri (Android/Zebra PDA) ve dokunmatik cihazlarda hatasız yürütülmesi için `GoodsReceiptView` arayüzü el terminali ergonomisine kavuşturulmuştur:
  - **1. Donanım Barkod Okuyucu Entegrasyonu (`useBarcodeScanner`):**
    - Mal kabul oluşturma modundayken (`activeMode === 'create'`) USB/Bluetooth HID klavye taklitli donanım barkod okuyucusu dinlenir (`minChars: 3`, inter-keystroke guard).
    - Barkod okutulduğunda sipariş kalemleri içindeki hammadde kodu (`ingredientCode`) veya malzeme adı (`ingredientName`) ile eşleştirilir.
    - Eşleşen kalemin kabul miktarı otomatik olarak +1 artırılır, satır seçili hale getirilir ve kullanıcıya başarı bildirimi (`BarcodeMatchedAndQuantityIncreased`) verilir; eşleşme bulunamazsa uyarı bildirimi (`BarcodeNotFoundInOrder`) gösterilir.
    - Kullanıcı metin alanlarına odaklandığında (`isTextInputFocused()`) barkod dinleyicisi input akışını bozmamak için pasif kalır.
    - Başlık alanında barkod okuyucunun hazır olduğunu belirten durum rozeti (`data-testid="barcode-ready-badge"`) yer alır.
  - **2. Dokunmatik Sayı Klavyesi (`TouchNumpad`):**
    - Mal kabul satırlarında eldivenle veya parmakla miktar girişini kolaylaştırmak için her satırın miktar giriş alanına dokunmatik sayı tuş takımı butonu (`data-testid="numpad-btn-${id}"`) eklenmiştir.
    - `TouchNumpad` bileşenine açılışta ve prop değişiminde `initialValue` senkronizasyonu (`useEffect`) ve erişilebilirlik (`aria-label="Sil"`) kazandırılmıştır.
  - **3. Boş Durum Çıkış Yolu (Satın Alma Yönlendirmesi):**
    - Henüz gönderilmiş (Sent) statüsünde sipariş bulunmadığında, sipariş seçim modalında kullanıcının tıkanmasını önlemek amacıyla doğrudan Satın Alma Siparişleri ekranına yönlendiren `data-testid="go-to-purchase-orders-btn"` butonu sunulmuştur.
  - **4. Mobil İlk Ekran Optimizasyonu ve Koyu Tema Uyumu:**
    - Mobil ekranlarda (<640px) 3 özet metrik kartının listeyi aşağı itmesini engellemek için varsayılan olarak daraltılmış (collapsed) kart paneli (`isMobileStatsExpanded`) ve açma/kapatma düğmesi (`toggle-mobile-stats-btn`) uygulanmıştır. Liste ve arama doğrudan ilk ekranda görünür.
    - Tablo ve form öğelerinin tümü koyu temada (`dark:bg-slate-900`, `dark:border-slate-800`, `dark:text-slate-100`) yüksek kontrast ve okunabilirlik standartlarına uyarlanmıştır.
- **Gerekçe:** Depo ortamında el terminali, barkod ve parmak dokunuşuyla hızlı mal kabul yapılabilmesini sağlamak, sıfır mock veri kuralıyla sipariş bulunamadığında satın alma ekranına yönlendirme akışını tamamlamak.

### 4.22. Yönetim Koruması: Ortak Rota Grubu (/profile, /403, /lock) ve Rota Öncesi beforeLoad Koruması (FED-201 - 2026-10-11)
- **Karar:**
  - Operasyon ve kiosk personelinin arka ofis ekranlarına erişimini kısıtlayan `Shared.Workspaces.Management` yetki korumasının ortak kullanıcı sayfalarını kilitlemesini ve sayfa yüklendikten sonra gecikmeli yönlendirme yapmasını engellemek için iki aşamalı mimari düzeltme gerçekleştirilmiştir:
  - **1. Ortak Rota Grubu (`WorkspaceGroup: 'common'`):**
    - `WorkspaceGroup` tipine `"common"` alanı eklenmiştir (`"operational" | "logistics" | "management" | "common"`).
    - `COMMON_ROUTES` (`/profile`, `/403`, `/lock`) seti oluşturulmuş ve `ROUTE_REGISTRY` üzerindeki `/profile`, `/403` ve `/lock` tanımları `workspaceGroup: "common"` olarak işaretlenmiştir.
    - `getRouteWorkspaceGroup(pathname)` fonksiyonu bu ortak yollar için `"common"` döndürecek şekilde yapılandırılmıştır. Böylece yönetim izni olmayan garson, kasiyer vb. kiracı kullanıcıları kendi profillerine (`/profile`) veya yetkisizlik bilgilendirmesine (`/403`) eriştiklerinde `/home`'a fırlatılmaz; ortak ekranlara sorunsuz erişir.
  - **2. Rota Yüklenmeden Önce Çalışan beforeLoad Koruması (`requireWorkspaceManagementGuard`):**
    - Eski yapıda yönetim koruması `ProtectedLayoutContent` içinde React `useEffect` ve `return null` ile işletiliyordu; bu durum yönetim bileşeninin önce hafızaya yüklenmesine, ardından boş ekran flash'ı ile yönlendirme yapılmasına yol açıyordu.
    - TanStack Router'ın `protectedLayoutRoute.beforeLoad` fonksiyonuna `requireWorkspaceManagementGuard(location.pathname)` koruması entegre edilmiştir.
    - Kullanıcı yetkisiz bir kiracı kullanıcısıyken yönetim rotasına (`getRouteWorkspaceGroup === 'management'`) erişmek istediğinde rota bileşeni ve layout DOM'a hiç çizilmeden doğrudan `throw redirect({ to: '/home' })` ile `/home` rotasına yönlendirilir. Yetkisiz kullanıcı yönetim sayfasının içeriğini hiç görmez.
    - Host kullanıcıları (`tenantId === null`) ve `Shared.Workspaces.Management` yetkisine sahip kiracı müdürleri bu korumadan muaftır.
### 4.23. POS Ekranı Modüler Refactor: Katalog Tek Kaynağı (Single Source of Truth), Hatasız İstekler ve View Boyut İndirgeme (FED-202 - 2026-10-11)
- **Karar:**
  - 620+ satıra ulaşan ve katalog verilerini (kategoriler, ürünler, masalar) hem `usePosCatalog` içinde hem de `PosTerminalView` içinde mükerrer olarak iki kez çeken, hataları `.catch(() => [])` ile sessizce yutan POS mimarisi baştan sona yeniden yapılandırılmıştır:
  - **1. Katalog Tek Kaynak (Single Source of Truth):**
    - `PosTerminalView.tsx` içindeki mükerrer `products`, `categories`, `tables` state'leri ve mükerrer `fetchPosData` istekleri kaldırılmış; `usePosCatalog` tek veri kaynağı haline getirilmiştir.
    - Katalog ve aktif sipariş arasındaki döngüsel bağımlılık (`usePosCatalog`'ın `onAddToCart` beklemesi, `usePosOrder`'ın ise `products` ve `tables` beklemesi) `addToCartRef = useRef(...)` köprüsü ile temiz ve render-güvenli şekilde çözülmüştür.
    - Seçili satış kanalı (`selectedSalesChannel`) `PosTerminalView` seviyesinde merkezi state olarak tutulup hem `usePosCatalog`'a hem de `ticketPanelProps.onSalesChannelChange` ve aktif sipariş değişimine (`currentOrder.salesChannel`) tam senkronize edilmiştir.
  - **2. Sıfır Sessiz Hata (Zero Silent Fallback) ve `parseApiError` Standartı:**
    - `usePosCatalog` içindeki `categoryService.getList()`, `productService.getAvailableProducts()` ve `tableService.getList()` çağrılarında sessizce boş dizi dönen sahte yakalayıcılar (`.catch(() => [])`) kaldırılmıştır.
    - Tüm API hataları `parseApiError(err)` ile ayrıştırılarak kullanıcıya `showNotification(errorMessage, 'error')` ile görünür kılınmıştır.
    - `usePosActions` (ikram, zayi, iptal, siparişi aç, mutfağa ilet) ve `usePosOrder` (açık siparişleri çekme) kancalarındaki tüm ham `.catch` ve `err?.message` blokları standart `parseApiError` altyapısına bağlanmıştır.
  - **3. Modüler Bileşen Ayrıştırması ve Kod İncelemesi (View <300 Satır):**
    - `PosTerminalView.tsx` 625 satırdan 297 satıra indirilmiştir (<300 satır kuralı karşılandı).
    - Üst bar operasyonel bilgi senkronizasyonu `usePosOperationalHeader` kancasına taşınmıştır.
    - Katalog bayatlığı ve toast bildirimleri `PosAlertBanner.tsx` bileşenine ayrıştırılmıştır.
    - Kırılıma duyarlı 3 düzen (terminal, tablet, phone) `PosLayoutGrid.tsx` bileşenine taşınmıştır.
    - 35 satırlık tahsilat çekmecesi DTO dönüşümü (`toOrderDtoForDrawer`) `src/views/pos/types.ts` dosyasına taşınmıştır.
### 4.24. Operasyonel Ekranlar: Tutarlı Sayfa Dış Boşlukları (Page Margins / Padding) ve Dokunmatik Yerleşim (2026-10-11)
- **Karar:**
  - `OperationalLayout` altındaki dokunmatik ve operasyonel modül ekranlarında (`/tables`, `/pos`, `/kds`, `/orders`, `/cash-sessions`), `.operational-main-content`'in ana ekran Kiosk sol durum paneli (`HomeStatusPanel`) için `padding: 0` kullanması nedeniyle içeriklerin ekran kenarlarına sıfır yapışması sorunu çözülmüştür:
  - **1. Standart Operasyonel Sayfa Kapsayıcısı (`.operational-page-container`):**
    - `TableManagementView`, `OrderListView`, `CashSessionView` ve `OrderDetailView` bileşenlerine duyarlı dış boşluk sağlayan `.operational-page-container` sınıfı tanımlanmıştır (`padding: 1.25rem 1.5rem 2.5rem 1.5rem;` mobilde `0.75rem 0.75rem 2rem 0.75rem`).
    - Başlık alanları, arama/filtreleme barları, istatistik kartları ve veri tabloları ekran kenarlarına yapışmaktan kurtarılıp ferah bir nefes payına kavuşturulmuştur.
  - **2. POS Terminal Kapsayıcısı (`.pos-terminal-container`):**
    - Satış terminali tam boy yüksekliğini koruyacak (`height: calc(100vh - 68px)`, mobilde `60px`) ve tüm kenarlardan tutarlı dış boşluk (`padding: 0.75rem 1rem`, mobilde `0.5rem`) alacak şekilde `.pos-terminal-container` sınıfına bağlanmıştır.
    - Aksiyon rayı, açık sipariş şeridi, ürün kataloğu ve özet alanı kenarlara sıfır yapışmadan ve dikey çift kaydırma çubuğu oluşturmadan ekrana tam yerleşir.
  - **3. Mutfak Ekranı Kapsayıcısı (`.kds-view-container`):**
    - `min-h-screen` kullanımının üst header ile çakışarak oluşturduğu istenmeyen dikey taşma kaldırılmış, `height: calc(100vh - 68px)` ve `padding: 1rem 1.25rem` ile ekran yüksekliğine tam oturan koyu temalı KDS düzeni sağlanmıştır.
- **Gerekçe:** Dokunmatik terminallerde ve tabletlerde parmak erişim ergonomisini sağlamak, öğelerin kenarlara yapışmasını engellemek ve operasyonel ekranlar arasında görsel tutarlılığı garanti altına almak.

### 4.25. Üst Menü Mimarisi: Yönetim Paneli ve Ortak Operasyon/Depo Üst Menüsü (2026-10-17)
- **Karar:**
  - Uygulamadaki üst menüler 2 ana kategori altında standartlaştırılmıştır:
  - **1. Yönetim Paneli Üst Menüsü (`ManagementLayout`):**
    - Yan menü (`Sidebar`) ile entegre masaüstü düzenini korur.
    - Üst menüden `POS Satış` hızlı geçiş butonu (`management-launch-pos-btn`) ve `BranchConnectionBadge` kaldırılmıştır; şube seçici, hızlı erişim, dil seçici, bildirimler ve tema değiştirici korunmuştur.
  - **2. POS ve Mal Kabul Cihazı Ortak Üst Menüsü (`OperationalHeader`):**
    - `/home` ana ekranı, Operasyon (`operational`) ve Depo & Mal Kabul (`logistics`) ekranları tek bir ortak üst menü altyapısını (`OperationalHeader`) kullanır.
    - **Ortak Temel Yapı (`/home`):** Sol bölümde Logo + `GustoERP` başlığı + `OrganizationUnitSelector`; sağ bölümde `OperationalConnectionBadge` + `ThemeToggle` + `FullscreenToggle` + `HeaderUserMenu` yer alır. Ortak yapıdan hiçbir grupta eksiltme yapılmaz.
    - **Ortak Geri Dönüş:** `/home` dışındaki tüm Operasyon ve Depo/Mal Kabul ekranlarında en solda `/home` ekranına dönen `operational-back-btn` butonu bulunur.
    - **Operasyon Grubu Eklemeleri:** Orta bölümde 5 sekme (`Masa`, `Hızlı Satış`, `Mutfak`, `Siparişler`, `Kasa`); sağ bölümde `Depo & Lojistik` ekranına geçiş butonu (`operational-logistics-btn`).
    - **Depo & Mal Kabul Grubu Eklemeleri:** Orta bölümde 6 sekme (`Mal Kabul Belgeleri`, `Satın Alma Siparişleri`, `Otomatik Sipariş Önerileri`, `Tedarikçiye İadeler`, `Stok Sayımı`, `Stok Transferleri`); sağ bölümde `Operasyon` ekranına geçiş butonu (`logistics-operations-btn`).
- **Gerekçe:** POS ve el terminali/mal kabul cihazlarında tutarlı, sade ve ortak bir üst menü deneyimi sunmak; bileşen tekrarını (`OperationalHeader` vs `LogisticsHeader`) ortadan kaldırmak.

---

## 5. Ödünleşimler (Trade-offs)
- **Çerez Tabanlı Auth Dev Proxy Gereksinimi:** Dev ortamında çerezlerin çalışabilmesi için HTTPS ve yerel dev sertifikası gereklidir (`generate-dev-cert.ps1` ve kardeş `restaurant-web` klasörü).
- **Yüksek Context Bağımlılığı:** `useLocalization` ve `usePermission` kancaları çok sayıda bileşen tarafından tüketildiğinden context sağlayıcısının performans ve test mock izolasyonu kritik önem taşır.

---

## 6. Mimari Felsefe (Philosophy)
- **Rol Odaklı Kullanıcı Deneyimi:** Dokunmatik ekranlar için hızlı POS arayüzü, mutfak için yüksek kontrastlı KDS, yöneticiler için detaylı ERP tabloları.
- **Tip Güvenliği ve Sözleşme Uyumu:** Backend DTO modelleri ile frontend TypeScript tiplerinin %100 örtüşmesi.
- **Sıfır Çökme Prensibi:** `ErrorBoundary` ve güvenli varsayılan değerlerle runtime çökmelerinin önlenmesi.
