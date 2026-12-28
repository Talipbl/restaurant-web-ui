# Gelişim ve Öğrenim Kayıtları (Learnings & Development Log)

Bu dosya, **GustoERP Web UI** projesinde gerçekleştirilen her görev, hata çözümü, özellik geliştirme veya refactor sonrasında edinilen kritik teknik deneyimleri, dikkat edilmesi gereken kuralları ve backend-frontend uyum notlarını saklar.

---

## 📌 Kayıt Formatı
Her yeni işlem sonrasında bu dosyaya aşağıdaki yapıda yeni bir girdi eklenmelidir:
```markdown
### [YYYY-MM-DD] - [Görev / Konu Başlığı]
- **Öğrenilen / Karşılaşılan Durum:** ...
- **Kritik Detay / Çözüm:** ...
- **Gelecek İşlemler İçin Not:** ...
```

---

## 📚 Öğrenim Kayıtları

### 2026-12-28 - CI işlerinin ayrılması ve Vitest'in e2e dosyasını koşması
- **Öğrenilen / Karşılaşılan Durum:**
  - `.github/workflows/ci.yml` tek işte typecheck, lint, test ve build koşuyordu; Oxlint kırmızı olunca Vitest ve build atlanıyordu.
  - `vitest.config.ts` içinde `exclude` yoktu. Vitest varsayılan olarak `**/*.{test,spec}.*` topladığı için Playwright dosyası `e2e/touch-targets-overflow.spec.ts` birim test koşusuna giriyor ve `Playwright Test did not expect test.describe()` ile düşüyordu.
  - Eski CI lint adımında durduğu için bu e2e sızıntısı GitHub'da görünmüyordu.
- **Kritik Detay / Çözüm:**
  - CI üç işe ayrıldı: typecheck + lint, Vitest, cloud + box build. Lint kırmızı olsa da test ve build sonucu ayrı görünür.
  - `vitest.config.ts` içine `exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**']` eklendi. Playwright ayrı komutta kalır: `npm run test:e2e`.
- **Gelecek İşlemler İçin Not:**
  - Yeni bir `*.spec.ts` dosyası `e2e/` altına konursa Vitest exclude listesi kontrol edilmelidir.
  - CI'nin yeşile dönmesi için mevcut Oxlint Hook hataları ve kırmızı birim testler ayrı işte düzeltilmelidir; workflow kuralı gevşetilmez.

### 2026-10-18 - Masa Yönetimi Ekranı Modernizasyonu ve Operasyonel Ergonomi
- **Öğrenilen / Karşılaşılan Durum:**
  - `/app/tables` (Masa Düzeni & Salon) ekranında sert ve statik inline CSS stilleri (`style={{ backgroundColor: '#ffffff', ... }}`) ve sabit hex renkler kullanılmıştı; bu durum karanlık tema (`dark:`) geçişlerini engelliyor ve Tailwind v4 tasarım token'larını devre dışı bırakıyordu.
  - Masalara ait anlık açık siparişler listelenirken operasyonel durumlar (siparişten bu yana geçen dakika/saat süresi, kalem sayısı, toplam açık bakiye) kullanıcıya sunulmuyordu.
  - Bölgelere (Zone) göre masa filtreleme yalnızca küçük bir `<select>` ile sınırlıydı; dokunmatik el terminali ve tabletlerde tek dokunuşla bölge değiştirilemiyordu.
- **Kritik Detay / Çözüm:**
  - `src/views/order/TableManagementView.tsx` baştan uca saf Tailwind v4 ve semantic token yapısına geçirildi; hardcoded inline stiller temizlendi, tam `dark:` modu desteği sağlandı.
  - 4'lü operasyonel KPI gösterge şeridi eklendi: Toplam Masa, Boş Masa (yeşil), Dolu Masa (% doluluk ilerleme çubuğu), Açık Sipariş Tutarı (`openOrdersTotalAmount` ve aktif adisyon sayısı).
  - Masa kartları modernleştirildi: Belirgin masa numarası rozetleri, canlı durum göstergesi, açık adisyonlar için anlık geçen süre (`formatElapsedTime`), kalem sayısı rozeti ve min 48px dokunmatik aksiyon butonları (`Sipariş Aç` / `Siparişi Sürdür`).
  - Dokunmatik dostu yatay kaydırılabilir Bölge Hapları (Zone Quick-Filter Pills) eklenerek hem görsel filtreleme hızlandırıldı hem de mevcut `select` etkileşimiyle çift yönlü senkronizasyon sağlandı.
  - Çeviri dosyalarına (`tr.json`, `en.json`, `ru.json`) yeni anahtarlar (`TableOccupancyRate`, `TotalOpenBalance`, `ActiveOrderCount`, `ElapsedTime`, `TableCapacity`, `PersonCount`) işlendi.
  - `TableManagementView.test.tsx` testleri yeni KPI metrikleri, dokunmatik zone hapları ve opsiyonel kapasite alanı senaryolarıyla genişletilerek 15/15 %100 yeşile ulaştırıldı.
- **Gelecek İşlemler İçin Not:**
  - Operasyonel ekranlarda servis veya mutfak yükleme süreleri sunulurken `formatElapsedTime` gibi hafif yardımcı fonksiyonlar tercih edilmeli, harici ağır tarih kütüphanelerinden kaçınılmalıdır.
  - Drawer formlarında opsiyonel alanlar (`capacity` vb.) backend DTO kontratı boş kabul ediyorsa, form varsayılanı boş string tutulmalı ve payload'a sadece girildiğinde iliştirilmelidir.

### 2026-10-18 - Sidebar Eksik Menü Elemanları ve Accordion-Rota Senkronizasyonu
- **Öğrenilen / Karşılaşılan Durum:**
  - `subItems` dizisine sahip modüllerde (`reports` vb.) ana modül bağlantısı (`path: "/reports"`) `Sidebar.tsx` tarafından sadece accordion toggle olarak işletildiği için, modülün kendi rotası alt elemanlar arasında listelenmediğinde sayfaya menüden ulaşılamıyordu (İndirim & Kâr Marjı Raporu).
  - Operasyon Ana Ekranı (`/home`) dokunmatik Kiosk ve operasyon merkezi olmasına rağmen yönetim masaüstü kenar çubuğunda (`NAVIGATION_MODULES`) yer almıyordu.
  - `admin` modülü `audience: "both"` olmasına rağmen `admin-overview` (`/admin`) alt elemanında `audience` belirtilmediği için Host kullanıcılarına filtrelenip gizleniyordu; `ROUTE_REGISTRY["/admin"]` ile senkronizasyon gerekiyordu.
  - Günlük Operasyon (`/daily-operations`) yalnızca raporlar altında yer alıyordu, operasyon personeli için POS/Masa modülü altında da erişilebilir kılındı.
- **Kritik Detay / Çözüm:**
  - `src/config/navigation.ts` içerisinde:
    - `Home` ikonu import edildi ve en başa `operational-home` modülü eklendi (`path: "/home"`, `offlineCapability: "full"`).
    - `reports` modülünün `subItems` listesinin başına `discount-margin` (`path: "/reports"`, `Order.Orders.ViewDiscountMarginReport` yetkisi) alt elemanı eklendi.
    - `admin-overview` ve `ROUTE_REGISTRY["/admin"]` nesnelerine `audience: "both"` tanımlanarak Host kullanıcısına Yönetim Paneli açıldı ve `navigation.admin.test.ts` audience senkronizasyonu sağlandı.
    - `pos-tables-module` alt elemanlarına `daily-operations-pos` eklenerek hızlı erişim sağlandı.
    - `tr.json`, `en.json` ve `ru.json` sözlüklerine `OperationalHome` anahtarı işlendi.
    - `navigation.admin.test.ts` ve `Sidebar.test.tsx` testlerine doğrulama testleri eklendi (%100 yeşil).
- **Gelecek İşlemler İçin Not:**
  - Bir modüle `subItems` tanımlandığında, modülün kendi `path`i de bağımsız bir genel bakış veya ana rapor ekranı barındırıyorsa mutlaka `subItems` arasına ilk eleman olarak eklenmelidir.
  - Menü alt elemanı (`subItems`) ile `ROUTE_REGISTRY` kitleleri (`audience`) daima birebir senkron tutulmalıdır (`navigation.admin.test.ts` bu sözleşmeyi denetler).

### 2026-10-18 - AGENTS.md Güncellemesi ve Agent Verimliliği Denetimi
- **Öğrenilen / Karşılaşılan Durum:**
  - AGENTS.md, README ve ADR §2 stili hâlâ "Vanilla CSS" olarak tanımlıyordu; gerçekte Tailwind v4 + CSS token'ları, Radix/`src/components/ui`, TanStack Router, react-hook-form + zod ve yerel i18next JSON'ları kullanılıyor. Var olmayan `StatsGrid` bileşeni listeleniyordu (doğrusu `StatsCard`).
  - `ru.json`'da 12 anahtar eksik (`*TileTitle`, `Launcher_*` — FED-205 başlıkları); `tr`/`en` eşit (2707 anahtar).
  - ADR'de iki ayrı `4.13` bölümü var; LEARNINGS'te kronolojik olmayan ve tarihsiz başlıklı kayıtlar (ör. "Üst bar birleştirme") bulunuyor.
- **Kritik Detay / Çözüm:**
  - AGENTS.md; hızlı başlangıç akışı, gerçek yığın tablosu, çalışma alanı grupları, "nereye ne konur" tablosu, yeni rota kontrol listesi, dokunmatik kurallar, test kuralları, ortam notları ve Definition of Done ile yeniden yazıldı. Mutlak `file:///` linkleri göreli yapıldı.
  - `ru.json`'a eksik 12 anahtar eklendi (üç dil 2707 anahtarla eşit). ADR'deki ikinci `4.13` ve sonrası bir kaydırılarak yeniden numaralandı (Hub-and-Spoke artık 4.14, Üst Menü 4.25). ADR §2 ve README yığın bölümleri gerçek bağımlılıklara göre güncellendi.
- **Gelecek İşlemler İçin Not:**
  - Yeni çeviri anahtarı eklerken üç locale dosyasını birlikte güncelleyin; anahtar setleri `node` ile karşılaştırılabilir.
  - Yeni LEARNINGS kaydı bu başlığın hemen altına, yeni ADR bölümü bir sonraki boş numarayla eklenir.

### 2026-10-11 - Operasyonel Ekranlar: Tutarlı Sayfa Dış Boşlukları (Margin / Padding) ve Dokunmatik Yerleşim
- **Öğrenilen / Karşılaşılan Durum:**
  - `OperationalLayout` içerisinde `.operational-main-content` ana ekran (`/home`) Kiosk sol durum paneli (`HomeStatusPanel`) sol kenara sıfır otursun diye `padding: 0` olarak tasarlanmıştı.
  - Bu sebeple modül ekranları olan `/tables`, `/pos`, `/kds`, `/orders` ve `/cash-sessions` kendi içinde yeterli dış boşluk tanımlamadığında başlıklar, kartlar, filtreler ve tablolar ekranın sağ ve sol kenarlarına sıfır yapışarak görsel nefes payını ve dokunmatik ergonomiyi yitiriyordu.
  - `/pos` terminal ekranında sıfır padding sebebiyle aksiyon rayı sol kenara, menü kategorileri sağ kenara ve toplam tutar alanı alt kenara sıfır yapışıyordu.
  - `/kds` mutfak ekranında `min-h-screen` kullanımı, üstteki 68px `OperationalHeader` ile birleştiğinde sayfada istenmeyen dikey kaydırma çubuğu ve ekran taşması yaratıyordu.
- **Kritik Detay / Çözüm:**
  - **Genel Operasyonel Sayfa Kapsayıcısı (`.operational-page-container`):** `TableManagementView`, `OrderListView`, `CashSessionView` ve `OrderDetailView` bileşenlerine duyarlı `padding: 1.25rem 1.5rem 2.5rem 1.5rem` (mobilde `0.75rem 0.75rem 2rem 0.75rem`) tanımlanarak kenara yapışma sorunu çözüldü.
  - **POS Kapsayıcısı (`.pos-terminal-container`):** `height: calc(100vh - 68px)` (mobilde `60px`) ve `padding: 0.75rem 1rem` (mobilde `0.5rem`) ile aksiyon rayı, açık sipariş şeridi ve menü sütunu kenarlardan dengeli boşluk kazandı; dikey scroll taşması önlendi.
  - **KDS Kapsayıcısı (`.kds-view-container`):** `height: calc(100vh - 68px)` ve `padding: 1rem 1.25rem` ile mutfak ekranı tam viewport uyumuna kavuşturuldu.
- **Gelecek İşlemler İçin Not:**
  - Dokunmatik operasyonel kabuğa yeni bir modül sayfası eklendiğinde `.operational-main-content`'in `padding: 0` olduğu unutulmamalı ve sayfa kökünde mutlaka `.operational-page-container` veya ilgili terminal sınıfı kullanılmalıdır.


### 2026-10-11 - POS Ekranı Modüler Refactor: Katalog Tek Kaynağı ve Sessiz Hata Temizliği (FED-202)
- **Öğrenilen / Karşılaşılan Durum:**
  - `PosTerminalView.tsx` 620+ satıra ulaşarak aşırı büyümüştü ve katalog verilerini (kategoriler, ürünler, masalar) hem `usePosCatalog` hook'u içinde hem de bileşenin kendi içinde mükerrer olarak iki kez yüklüyordu.
  - `usePosCatalog`, `usePosActions` ve `usePosOrder` kancalarında ağ veya yetki hatası oluştuğunda `.catch(() => [])` veya `.catch(() => ({ items: [], totalCount: 0 }))` ile sahte boş diziler dönülüyor ve hatalar kullanıcıdan gizleniyordu.
  - POS'ta katalog kancası ile sipariş kancası arasında döngüsel bir bağımlılık mevcuttu: `usePosCatalog` sepete ekleme aksiyonunu (`onAddToCart`) beklerken, `usePosOrder` da ürün listesini (`products`) ve masaları (`tables`) bekliyordu.
  - Satış kanalı (`SalesChannel`) değiştiğinde ürün fiyatlarının güncellenmesi için `selectedSalesChannel` parametresi hem katalog kancasına hem de sipariş kancasına tam senkronize aktarılmalıdır.
- **Kritik Detay / Çözüm:**
  - **Katalog Tek Kaynak (Single Source of Truth):** `PosTerminalView.tsx` içindeki mükerrer state'ler ve `fetchPosData` kopyası temizlendi. Katalog tek kaynak (`usePosCatalog`) haline getirildi.
  - **Döngüsel Bağımlılığın Kırılması:** `addToCartRef = useRef(...)` köprüsü kurularak `usePosCatalog`'a referans üzerinden güvenli çağrı sağlandı; render döngüsü veya sırası kilitlenmesi önlendi.
  - **Satış Kanalı Senkronizasyonu:** `selectedSalesChannel` view seviyesinde yönetilerek hem `usePosCatalog`'a hem `usePosOrder`'a bağlandı. Sipariş seçimi değiştiğinde veya kullanıcı kanalı değiştirdiğinde iki yönlü senkronizasyon (`useEffect` ve `onSalesChannelChange`) sağlandı.
  - **Sıfır Sessiz Hata:** Tüm `.catch(() => [])` ve `err?.message` blokları kaldırılarak `parseApiError(err)` ve `showNotification(..., 'error')` ile standart hata gösterimine bağlandı.
  - **Bileşen Ayrıştırması:** View boyutu 625 satırdan 297 satıra indirilerek <300 satır kuralı sağlandı. `usePosOperationalHeader` (üst bar senkronizasyonu), `PosAlertBanner` (toast ve bayatlık uyarıları), `PosLayoutGrid` (kırılıma duyarlı 3 düzen) ve `toOrderDtoForDrawer` ayrıştırıldı.
- **Gelecek İşlemler İçin Not:**
  - Kapsamlı hook kullanan ekranlarda birden fazla hook birbirinin state'ine ihtiyaç duyduğunda state'leri iki ayrı yerde kopyalamak yerine tek bir veri akışı ve `useRef` köprüsü tercih edilmelidir.

### 2026-10-11 - Yönetim Koruması: Ortak Rota Grubu (/profile, /403, /lock) ve beforeLoad Güvenliği (FED-201)
- **Öğrenilen / Karşılaşılan Durum:**
  - `getRouteWorkspaceGroup` fonksiyonu bilinmeyen her rotayı varsayılan olarak `management` kabul ettiği için `/profile` ve `/403` sayfaları da yönetim alanı sayılıyordu. Bu sebeple yönetim yetkisi olmayan personel kendi kullanıcı profiline giremiyor veya yetkisizlik sayfasını göremeden `/home` rotasına fırlatılıyordu.
  - Korumayı React bileşeni içinde `useEffect` ile yürütmek sayfa yüklendikten sonra yönlendirme yaptığı için kısa süreli boş ekran veya yetkisiz içerik parlamasına (flash of unauthorized content) sebep oluyordu.
  - TanStack Router'da `redirect({ to: '/home' })` fırlatıldığında dönen nesnenin `options.to` alanı hedef rotayı tutar (`err.options.to === '/home'`).
- **Kritik Detay / Çözüm:**
  - `WorkspaceGroup` tipine `'common'` eklendi; `/profile`, `/403` ve `/lock` yolları `COMMON_ROUTES` setiyle ortak grup olarak tanımlandı.
  - TanStack Router `beforeLoad` kapısına `requireWorkspaceManagementGuard` eklendi; yetkisiz kiracı kullanıcısı yönetim sayfasına erişmeye çalıştığında sayfa hiç çizilmeden doğrudan `throw redirect({ to: '/home' })` ile yönlendirildi.
  - `ProtectedLayoutContent` içindeki `isManagementWorkspace = getRouteWorkspaceGroup(pathname) === "management"` kontrolü ortak sayfaları muaf tuttu ve savunmacı ikinci katman olarak korundu.
  - Çoklu dil sözlüklerine (`tr`, `en`, `ru`) eksik `Forbidden` anahtarları işlendi.
- **Gelecek İşlemler İçin Not:**
  - Gelecekte eklenecek kullanıcı bazlı kişisel ekranlar (ör. bildirimler, kişisel tercihler) `common` çalışma grubu altında tanımlanmalıdır.

### 2026-10-11 - Lojistik Mal Kabul El Terminali, Barkod ve Dokunmatik Ergonomi (FED-208)
- **Öğrenilen / Karşılaşılan Durum:**
  - Depo personeli mal kabul yaparken masaüstü klavyesi yerine el terminali veya parmakla dokunmatik ekran kullanmaktadır.
  - Barkod okuyucunun gönderdiği klavye olayları input odağındayken input'a akmalı, boş alandayken satırı otomatik bulup adedi artırmalıdır.
  - React 18/19 ve Testing Library testlerinde `window.dispatchEvent(new KeyboardEvent('keydown', ...))` çağrıları `act(...)` ile sarılmadığında re-render flush edilmediğinden state güncellemeleri anında yansımayabilir.
  - `vi.useFakeTimers()` kullanımı RTL'in asenkron `waitFor` ve `findByText` mekanizmalarını dondurabileceğinden, `useBarcodeScanner` testlerinde senkron tuş gönderimi (`for ... window.dispatchEvent`) ve `act` sarmalaması tercih edilmelidir.
- **Kritik Detay / Çözüm:**
  - `useBarcodeScanner` ile `minChars: 3` eşiği verilerek malzeme kodu veya malzeme adı üzerinden eşleşme kuruldu. Eşleşen satır otomatik seçilip miktarı +1 artırıldı ve toast bildirimi verildi.
  - Her satıra dokunmatik `TouchNumpad` açma butonu eklendi; modal `initialValue` prop'u değiştiğinde iç string state'ini senkronize edecek şekilde güncellendi.
  - Mobilde özet kartlar daraltılarak arama ve liste ilk ekrana çıkarıldı (`isMobileStatsExpanded`).
  - Gönderilmiş sipariş yokken modal içine `/purchase-orders` yönlendirme butonu (`go-to-purchase-orders-btn`) eklendi.
  - Tüm metinler `tr`, `en`, `ru` sözlüklerine eklendi ve koyu tema sınıfları tamamlandı.
- **Gelecek İşlemler İçin Not:**
  - Sayım (`StockCountView`) ve Transfer (`StockTransferView`) ekranlarında da barkod ve dokunmatik numpad entegrasyonu aynı standart desenle (`useBarcodeScanner` + `TouchNumpad`) uygulanmalıdır.

### 2026-10-11 - Lojistik Navigasyon, Kutu Filtrelemesi, Kiosk Başlatıcı ve Mobil Üst Bar Sözleşmesi (FED-207)
- **Öğrenilen / Karşılaşılan Durum:**
  - Depo personeli ve mal kabul görevlileri ana ekranda (`/home`) lojistik ekranlarına (`/goods-receipts`) ulaşacak bir kısayola sahip değildi; çünkü `OPERATIONAL_LAUNCHER_TILES` yalnızca restoran/POS operasyonlarını (masalar, kds, kasa vb.) kapsıyordu.
  - `LogisticsHeader.tsx` sekmeleri statik bir liste üzerinden render ediliyordu; yalnızca tedarikçi iade için izin kontrolü vardı, diğer 7 sekmede izin ve kutu filtresi (`availableInBox`) yoktu. Bu nedenle şube kutusunda (`isBoxEnvironment() === true`) desteklenmeyen ekranlar (ör. Sipariş Önerileri) sekmelerde gösteriliyordu.
  - "Yönetim" butonu izinsiz personele de gösteriliyordu; tıklandığında `ManagementAccessGuard` kullanıcıyı `/home`'a atıyor, kafa karıştırıcı bir deneyim yaratıyordu.
  - "POS Satış" butonu operasyonel Hub-and-Spoke modelini atlayıp doğrudan `/pos`'a gidiyordu.
  - `index.css`'te `.logistics-top-header` için `flex-wrap: wrap` kullanıldığı için 1024px ve mobil ekranlarda sekmeler alt satırlara dökülüyor, telefon ekranında bar yüksekliği 150px'in üzerine çıkıyordu.
  - `BranchConnectionBadge`, `ThemeToggle` gibi interaktif ikon butonlarında ekran okuyucular için `aria-label` eksikti.
- **Kritik Detay / Çözüm:**
  - **Ana Ekran Lojistik Başlatıcısı:** `OPERATIONAL_LAUNCHER_TILES` listesine `id: 'logistics'`, `path: '/goods-receipts'`, `titleKey: 'LogisticsTileTitle'`, `defaultTitle: 'Depo & Mal Kabul'` ve `requiredAnyPermissions: PERMISSION_LOGISTICS_ANY` ile 7. kart eklendi. `tr.json` ve `en.json` dosyalarına yerelleştirme anahtarları işlendi.
  - **Dinamik Sekme ve Kutu Filtresi:** `LogisticsHeader.tsx` bileşeninde sekmeler `NAVIGATION_MODULES` içerisindeki `requiredPermission`, `requiredAnyPermissions` ve `availableInBox` meta verileriyle dinamik filtrelendi. Şube kutusunda yayınlanmayan bulut sekmeleri (`availableInBox: false`) kutuda gizlendi; kullanıcının ABP yetkisi olmayan sekmeler DOM'dan kaldırıldı.
  - **Rol Güvenliği:** "Yönetim" düğmesi `PERMISSION_WORKSPACE_MANAGEMENT` yetkisine bağlandı; yetkisiz personele render edilmedi.
  - **Hub-and-Spoke Yönlendirmesi:** POS butonu `/home` rotasına yönlendirildi ve erişilebilir ismi güncellendi.
  - **Duyarlı Üst Bar Sözleşmesi:** `index.css` dosyasında `.logistics-top-header` `flex-wrap: nowrap`, `.logistics-tabs-nav` `flex: 1`, `min-width: 0` ve gizli kaydırma çubuğu ile düzenlendi. 1024px'te tek satır kalması sağlandı. `@media (max-width: 640px)` sorgusuyla telefonda bar yüksekliği `max-height: 64px; height: 56px;` ile sınırlandırıldı.
  - **Erişilebilirlik:** `BranchConnectionBadge`, `ThemeToggle` ve `LogisticsHeader` içindeki tüm interaktif elemanlara ve sekme linklerine erişilebilir adlar (`aria-label`) eklendi.
  - **Test Süiti:** `LogisticsHeaderContract.test.tsx` (12 test) ile ana ekran kartı, yönetim butonu güvenliği, POS home rotasyonu, sekme izin/kutu filtreleri ve CSS sözleşmesi %100 doğrulandı.
- **Gelecek İşlemler İçin Not:**
  - Yeni bir kabuk (shell) veya üst bar geliştirilirken asla `flex-wrap: wrap` ile alt satıra dökülme yapılmamalı; sekmeler `flex: 1; min-width: 0; overflow-x: auto;` kalıbıyla yatay kaydırılabilir tasarlanmalıdır.
  - İkon içeren veya mobilde metni gizlenen (`hidden sm:inline`) tüm butonlara mutlak surette `aria-label` tanımlanmalıdır.

### 2026-10-11 - Dokunmatik Test Güvenliği: Gerçek Tarayıcı, Şema Uyumlu Mock'lar ve CI Tip Denetimi (FED-206)
- **Öğrenilen / Karşılaşılan Durum:**
  - `src/__tests__/touch/touchTestUtils.ts` içindeki `cls.includes('touch-')` kuralı nedeniyle, adında sadece `touch-` geçen (örn. `touch-none`, `touch-manipulation`) veya boyutsuz olan elemanların 48px dokunmatik kontrolünden sahte olarak geçtiği görüldü. JSDOM ortamında CSS düzen motoru ve horizontal overflow hesaplanamadığı için telefonda üst barın 70px yatay taşması fark edilmedi.
  - FED-196'da olduğu gibi test mock'larına backend'in döndürmediği alanlar (`isActive`, `isAvailableInMenu`) eklendiğinde, vitest testleri yeşil geçiyor fakat gerçek API ile çalışırken arayüz patlıyordu.
  - Vitest derleme zamanı tip hatalarını denetlemediği için (`TouchTargetSize.test.tsx` veya `OperationalThemeTokens.test.tsx`), eksik prop veya DTO alanları gözden kaçabiliyordu.
- **Kritik Detay / Çözüm:**
  - **Sahte Sınıf Bypass'ı Kaldırıldı:** `touchTestUtils.ts` dosyasından `cls.includes('touch-')` kontrolü kaldırıldı; yalnızca kesin dokunmatik boyut sınıfları (`min-h-[48px]`, `h-12`, `size-12`, `min-h-12` vb.) ve inline `minHeight >= 48px` geçerli kılındı.
  - **Yatay Taşma Doğrulaması:** `assertNoHorizontalOverflow(container, viewportWidth)` yardımcısı eklendi; inline veya Tailwind pikselleriyle viewport dışına taşan alt elemanlar otomatik olarak yakalanır hale getirildi.
  - **Gerçek Tarayıcı Testleri (Playwright):** `@playwright/test` entegre edilerek `playwright.config.ts` ve `e2e/touch-targets-overflow.spec.ts` oluşturuldu. 375px (mobil), 800px (tablet) ve 1280px (terminal) genişliklerinde Chromium motorunda gerçek piksel boyutu (`boundingBox`) ve sıfır yatay taşma (`scrollWidth <= innerWidth`) doğrulandı.
  - **API Mock Şema Doğrulayıcısı:** `src/__tests__/utils/apiMockValidator.ts` ve `ApiMockSchemaValidation.test.ts` oluşturuldu. Gerçek DTO'da (`ProductLookupDto`) bulunmayan sahte alanlar eklendiğinde testin `SchemaMismatchError` fırlatması garanti altına alındı.
  - **`tsc -b` CI Entegrasyonu:** `package.json` script'lerine `"typecheck": "tsc -b"` ve `"test": "tsc -b && vitest run"` eklendi; `.github/workflows/ci.yml` GitHub Actions pipeline'ı devreye alındı.
- **Gelecek İşlemler İçin Not:**
  - Dokunmatik boyut ve taşma testleri yalnızca jsdom sınıf denetimine bırakılmamalı; kritik duyarlı ekranlar için Playwright gerçek tarayıcı testleri koşulmalıdır.
  - Test mock'ları yazılırken interface tipleri gevşetilmemeli (`as any` kullanılmamalı), daima şema uyumlu mock fabrikaları tercih edilmelidir.

### 2026-10-11 - Operasyonel Ana Ekran Mockup Uyumu, Başlık Yerelleştirmesi ve Saat Tipografisi (FED-205)
- **Öğrenilen / Karşılaşılan Durum:**
  - Ana Ekran Kiosk fırlatıcı kart başlıkları menü modül adlarından (`Tables`, `KitchenDisplay`, `OrdersList`) beslendiğinde, `tr.json` dosyasında bu anahtarlar "Masa Düzeni & Salon", "Mutfak Ekranı (KDS)", "Siparişler & Geçmiş" gibi uzun ERP başlıklarına karşılık geliyordu. Bu durum kart başlıklarının 2 satıra kırılmasına, kart yüksekliklerinin ve ızgara hizalamasının bozulmasına yol açıyordu.
  - Mockup tasarımında fırlatıcı kart ikonları tek bir ana renk tonundayken, arayüzde 5 farklı `variant` rengi (`success`, `warning`, `purple`, `danger`) kullanılmış ve görsel karmaşa oluşmuştu.
  - Canlı saat terminal görünümünde `font-mono` ile render edildiği için mockup'taki zarif, ince Inter font hiyerarşisiyle uyuşmuyordu.
- **Kritik Detay / Çözüm:**
  - **Ayrık Yerelleştirme Anahtarları:** `src/config/navigation.ts` içindeki `OPERATIONAL_LAUNCHER_TILES` konfigürasyonuna menü adlarından bağımsız `TablesTileTitle` ("Masalar"), `QuickSaleTileTitle` ("Hızlı Satış"), `DeliveryTileTitle` ("Paket Sipariş"), `KdsTileTitle` ("Mutfak"), `OrdersTileTitle` ("Siparişler"), `CashSessionsTileTitle` ("Kasa") anahtarları eklendi ve `tr.json` / `en.json` dosyalarına işlendi.
  - **Başlık Taşırma ve Hizalama Koruması:** `TouchTile.tsx` bileşeninde başlık konteynerine `min-w-0` ve başlık span'ına `truncate block` eklenerek metin ne kadar uzun olursa olsun tek satırda kalması ve grid hizasını asla bozmaması sağlandı.
  - **Tek Ana Renk Tonu:** Tüm 6 fırlatıcı kart konfigürasyonunun `variant` değeri `'primary'` olarak standartlaştırıldı; ikon kutuları tek ana renk tonunda (`#0284C7`) tutarlı kılındı.
  - **Saat Tipografisi:** `HomeStatusPanel.tsx` terminal görünümündeki saatten `font-mono` kaldırıldı; Inter font ailesiyle uyumlu `font-sans`, `font-extralight`, `tracking-tight` ve sabit basamak hizalı `tabular-nums` uygulandı.
  - **Test Süiti:** `OperationalHomeMockupAlignment.test.tsx` (7 test) ve `navigation.launcher.test.ts` (6 test) ile kısa adların geldiği, menü adlarının render edilmediği, ikon tonlarının tekliği ve saat font sınıfları otomatik olarak kanıtlandı.
- **Gelecek İşlemler İçin Not:**
  - Kiosk/fırlatıcı kartlarında genel menü veya rota başlık anahtarları (`Tables`, `OrdersList`) doğrudan kullanılmamalı; kart ergonomisi için daima kısa ve özel `*TileTitle` anahtarları tercih edilmelidir.

### 2026-10-11 - Dokunmatik Tema Token'ları ve Koyu Tema Durum Sözleşmesi (FED-204)
- **Öğrenilen / Karşılaşılan Durum:**
  - Canlı koyu temada POS ve Ana Ekran bileşenlerinde kritik görsel regresyonlar tespit edildi:
    1. POS'ta taslak siparişte "İptal" butonu pembe leke olarak kalıyordu (`disabled:opacity-40` ile `bg-rose-50`).
    2. Seçili kategori ("Tümü") dikey rayda seçili görünmüyordu; çünkü `index.css` içindeki `html.dark [data-testid^="category-btn-"]` seçicisi `background-color: #111827 !important` ile `.active` stillerini eziyordu ve "Tümü" rengi sabit `#64748B` verilmişti.
    3. Ana ekranda "Yönetim paneli" butonunun dolgusu kayboluyordu; çünkü `index.css`'teki `html.dark [class*="bg-slate-100"]` substring kuralı butonun `dark:bg-slate-100` sınıfını da yakalayıp `#111827 !important` yapıyordu.
    4. Bağlantı noktaları ve durum etiketleri ("Kapanmış") bordersız ve zeminle aynı tonlarda olduğundan koyu temada görünmez hale geliyordu.
  - Kök neden analizi: POS bileşenlerinde 92 inline stil ve 68 sabit hex renk kodu vardı (`PosModals.tsx`'te 54 adet). Bu kodlar açık temada yazılıp koyu mod için brute-force `!important` kurallarıyla yamandığı için cascading kural çatışmaları doğmuştu.
- **Kritik Detay / Çözüm:**
  - **`PosModals.tsx`:** 54 sabit hex rengi ve tüm inline stiller temizlendi. Varyant, modifier, ikram, zayi ve iptal dialog'ları Tailwind ve semantic `dark:` sınıflarına taşındı.
  - **`PosOpenOrders.tsx`:** Inline stiller temizlendi; seçili sipariş kartı açık ve koyu temada belirgin `border-2 border-emerald-600 dark:border-emerald-500` ve `bg-emerald-50 dark:bg-emerald-950/50` sınıflarına kavuşturuldu; 48px dokunmatik boyut sağlandı.
  - **`PosTicketPanel.tsx`:** Rozetlerdeki sabit hex kodları (`#eff6ff`, `#fff7ed` vb.) kaldırılarak semantic token sınıflarına (`badge.className`) geçirildi; `.btn-pos-trash` ve satır aksiyon butonlarındaki inline stiller kaldırıldı.
  - **`PosActionRail.tsx`:** İptal butonunun `disabled` durumu nötr pasif sınıflara (`disabled:bg-slate-100 dark:disabled:bg-slate-800/40 disabled:text-slate-400 dark:disabled:text-slate-600`) bağlandı; tehlikeli durum ancak sipariş kaydedildiğinde görünür kılındı.
  - **`CategoryRail.tsx` & `src/index.css`:** "Tümü" seçeneği `var(--cat-1)` token'ına bağlandı; dikey aktif kategori koyu modda `#0284C7` birincil token'ı ile belirginleştirildi; `index.css`'teki `[data-testid^="category-btn-"]` seçicisine `:not(.active)` istisnası eklendi.
  - **`HomeStatusPanel.tsx` & `OperationalHomeView.tsx`:** "Kapanmış" durumuna net sınır (`border border-slate-300 dark:border-slate-600`) ve kontrast zemin (`bg-slate-200/90 dark:bg-slate-800`) eklendi; Yönetim Paneli butonu açıkta `bg-slate-900`, koyuda `dark:bg-emerald-600` dolgulu aksiyon butonuna dönüştürüldü; `index.css`'teki `[class*="bg-slate-100"]` kuralı `:not([class*="dark:"])` ile sınırlandırıldı.
  - **`OperationalConnectionBadge.tsx`:** Buton `min-h-[48px]` dokunmatik standardına yükseltildi; noktalar 12px (`w-3 h-3`) boyuta, `ring-2` ve parıltı (`shadow-[0_0_8px_...]`) efektine kavuşturuldu.
  - **Test Doğrulaması (`OperationalThemeTokens.test.tsx`):** Sabit renk kodu kalmadığını, seçili, pasif ve tehlikeli durumların açık ve koyu temada kontrast sözleşmesini doğrulayan 13 yeni birim test eklendi (toplam 84 test %100 geçti).
- **Gelecek İşlemler İçin Not:**
  - CSS'te `[class*="..."]` gibi genel substring attribute selector'ları yazarken `dark:` prefix'li sınıfların yanlışlıkla ezilmemesi için daima `:not([class*="dark:"])` kullanılmalıdır.
  - Dokunmatik operasyon ekranlarında inline style ile statik renk verilmemeli, daima CSS değişkenleri (`--touch-*`, `--cat-*`) veya Tailwind semantic renkleri kullanılmalıdır.

### 2026-10-11 - Dokunmatik ve Kırılım Test Paketi (FED-195)
- **Öğrenilen / Karşılaşılan Durum:**
  - JSDOM ortamında CSS Container Query'ler (`@container`) ve Tailwind `@media` sınıfları hesaplanmadığından, operasyonel ekranların (`OperationalHomeView`, `PosTerminalView`) duyarlı düzenlerinin (`terminal`, `tablet`, `phone`) doğru render edilmesi için JavaScript seviyesinde `useTouchBreakpoint()` ile koşullu render şarttı.
  - Dokunmatik operasyon ekranlarında (`/home`, `/pos`) interaktif tüm buton ve linklerin en az 48px dokunma alanına (`min-h-[48px]`, `h-12` vb.) sahip olduğunu otomatik denetleyen ve kuralı ihlal eden elemanları listeleyen bir test yardımcısına (`assertTouchTargetSizes`) ihtiyaç vardı.
  - Rol matrisinde kritik güvenlik kuralı: Kasiyer veya Garson gibi yetkisiz kullanıcılar için İkram, Zayi, İptal, İade veya İskonto gibi butonlar **kesinlikle disabled render edilmemeli**, DOM'da hiç bulunmamalıdır (`null` / şartlı render).
  - İade (`refund`) aksiyonunda yanlışlıkla `fallbackPermission: 'Order.Orders.View'` tanımlandığı tespit edildi; sipariş görüntüleme yetkisine sahip bir garsonun veya kasiyerin finansal iade yapması bu test sayesinde engellenerek yetki güvenliği sağlandı.
  - Yönetim çalışma alanına (`/dashboard`, `/products`) doğrudan erişim teşebbüsünde: `PERMISSION_WORKSPACE_MANAGEMENT` izni olmayan kiracı kullanıcıları otomatik `/home` rotasına yönlendirilmeli ve içerik render edilmemeli; yetkili kiracı ve host kullanıcıları ise muaf tutulmalıdır.
- **Kritik Detay / Çözüm:**
  - **`touchTestUtils.ts`:** `assertTouchTargetSizes` yardımcısı oluşturuldu; `getBoundingClientRect`, inline stiller ve Tailwind dokunmatik boyut sınıfları taranarak <48px olan butonlar detaylı hata ile yakalandı. `setViewportWidth` ile 390px, 800px, 1280px simülasyonları sağlandı.
  - **`OperationalHomeView.tsx`:** `useTouchBreakpoint()` entegre edilerek `home-terminal-layout`, `home-tablet-layout` ve `home-phone-layout` blokları şartlı render'a bağlandı.
  - **Dört Kapsamlı Test Paketi (`src/__tests__/touch/`):**
    1. `TouchTargetSize.test.tsx` (9 test): Negatif ihlal yakalama (32px/40px butonlar), pozitif 48px doğrulamaları, `PosActionRail`, `PosMobileCartBar` ve `OperationalHomeView` dokunmatik hedefleri.
    2. `OperationalBreakpoints.test.tsx` (6 test): 390px, 800px ve 1280px genişliklerinde ana ekran ve POS düzen bloklarının (`pos-terminal-layout`, `pos-tablet-layout`, `pos-phone-layout`, `pos-mobile-cart-bar`) doğrulanması.
    3. `RolePermissionMatrix.test.tsx` (6 test): Müdür, Kasiyer ve Garson rolleri için ana ekran kartları ve POS aksiyonlarının görünürlük ve unmounted kontrolü.
    4. `ManagementAccessGuard.test.tsx` (5 test): İzinsiz kiracı (`/home`'a yönlendirme), yetkili kiracı ve host (muafiyet) rota erişim korumaları.
- **Gelecek İşlemler İçin Not:**
  - Yeni bir operasyonel buton veya dokunmatik ekran geliştirildiğinde mutlaka `min-h-[48px]` kuralı uygulanmalı ve `src/__tests__/touch/TouchTargetSize.test.tsx` ile regresyon kontrolü yapılmalıdır.

### 2026-10-10 - POS Sipariş Ekranı: Terminal, Tablet ve Telefon Düzenleri (FED-194)
- **Öğrenilen / Karşılaşılan Durum:**
  - Farklı ekran boyutlarında (Terminal: ≥1024px, Tablet: 600–1023px, Telefon: <600px) POS sipariş akışı radikal olarak farklı ergonomik düzenlere ihtiyaç duyuyordu.
  - Terminalde 4 kolonlu geniş yerleşim (92px sol aksiyon rayı, 360px adisyon, 4 sütunlu ürün ızgarası, 184px sağ dikey menü rayı) idealken; tablette dikey raylar yatay chip şeridine ve adisyon üzeri 4 sütunlu 56px aksiyon ızgarasına dönüşmeli; mobilde ise sabit 64px alt sepet çubuğu (`PosMobileCartBar`) ve tam sayfa `BottomSheet` gerekiyordu.
  - Rol ve yetki kuralı: İptal, ikram, zayi, indirme, devir gibi hassas aksiyonlar yetkisi olmayan kullanıcılar için DOM'da kesinlikle yer almamalı (asla disabled render edilmemeli). Gönderilmiş satırı azaltmak eksi (`−`) butonunda iptal izni (`Order.Orders.Void`) yoksa engellenmeli ve hata bildirimi fırlatılmalıdır.
- **Kritik Detay / Çözüm:**
  - **`useTouchBreakpoint` Hook'u (`src/hooks/useTouchBreakpoint.ts`):** `phone` (<600px), `tablet` (600–1023px) ve `terminal` (≥1024px) kırılımlarını reaktif `window.innerWidth` ve `resize` dinleyicisi ile sağladı.
  - **Dinamik Status Bar (`OperationalHeaderContext`):** Operasyonel header başlığı ve alt başlığı mevcut aktif siparişe göre dinamik senkronize edildi (Örn. *"Masa 12"* / *"Salon · 4 kişi"*, *"Paket #P-0418"*, *"Gel-Al #G-0231"*).
  - **Modüler Aksiyon Bileşenleri:**
    - `PosActionRail.tsx`: Hem dikey ray (`variant="rail"`, 92px) hem de tablet adisyon üstü ızgara (`variant="grid"`, 4-col 56px) varyantlarını yönetti. `isGranted` kontrolü ile yetkisiz butonlar DOM'dan tamamen gizlendi.
    - `PosMobileCartBar.tsx`: Mobilde tek parmakla erişilebilir 64px sabit alt sepet çubuğu, rozet sayısı ve toplam tutarı gösterir; tıklandığında `BottomSheet` açar.
  - **Test Doğrulaması:** 15 mevcut POS entegrasyon testi korundu; 7 yeni duyarlı düzen ve yetki testi (`PosResponsiveLayouts.test.tsx`) eklenerek toplam 22 test sıfır regresyonla başarıyla geçti.
- **Gelecek İşlemler İçin Not:**
  - Telefon düzeninde klavye açıldığında sepet barının klavye üzerinde kalması için `visualViewport` API entegrasyonu düşünülebilir.

### 2026-10-10 - PosTerminalView'in Modüler Hook ve Bileşen Mimarisine Refactor Edilmesi (FED-193)
- **Öğrenilen / Karşılaşılan Durum:**
  - `PosTerminalView.tsx` dosyası ~2552 satıra ulaşarak aşırı büyümüş (God Component); sepet hesaplamaları, USB barkod okuma, kategori/ürün filtreleri, satır operasyonları (mutfak, ikram, zayi, iptal) ve servis bağlamı onayları tek bir dosyada birbirine dolanmıştı.
  - Bileşen ve hook'lara ayırırken en kritik gereksinim, mevcut testlerdeki `data-testid` hiyerarşisi ve prop kontratlarının sıfır davranışsal/görsel regresyon ile korunmasıydı.
- **Kritik Detay / Çözüm:**
  - **Katmanlı Hook Mimarisi (`src/views/pos/hooks/`):**
    - `usePosCatalog`: Kategori listesi, arama filtresi, varyant/modifier seçim modalleri, USB barkod okuyucu ve telemetri sayacını yönetir.
    - `usePosOrder`: Aktif/taslak sipariş listesi (`activeOrders`), salon/gel-al/paket servis türü, masa ataması, satış kanalı ve sepete satır ekleme/miktar güncelleme mantığını yönetir.
    - `usePosActions`: Siparişi taslaktan açma (`create`), mutfağa iletme (`fireLines`), doğrudan teslim, hazır satırı teslim etme (`markLinesDelivered`), ikram (`compLine`), zayi (`wasteLine`), iptal (`voidLine`) ve ödeme drawer'ı tetikleyicilerini yönetir.
  - **Modüler UI Bileşenleri (`src/views/pos/components/`):**
    - `PosOpenOrders.tsx`: Üst yatay şerit açık sipariş kartları ve "+ Yeni Sipariş" butonu.
    - `PosTicketPanel.tsx`: Sol adisyon paneli, servis türü seçici, satış kanalı, masa seçici, satır listesi ve sipariş aç / mutfağa gönder / ödeme butonları.
    - `PosProductGrid.tsx`: Orta ürün kartları ızgarası, hızlı arama, USB barkod hazır rozeti ve sağ kategori çekmecesi.
    - `PosModals.tsx`: Servis bağlamı onay diyaloğu, doğrudan teslim onayı, varyant seçimi, modifier seçimi, ikram, zayi ve iptal modallerini yönetir.
  - **Orkestratör İndirgemesi:** `PosTerminalView.tsx` 2552 satırdan **~450 satırın** altına ve temiz bir orkestratöre dönüştürüldü; iş mantığı ve görsel yapısı tamamen ayrıştırıldı.
  - **Test Doğrulaması:** Mevcut 15 Vitest entegrasyon testi sıfır regresyonla yeşil kaldı; yeni hook'lar (`usePosCatalog`, `usePosOrder`, `usePosActions`) için 10 adet birim testi yazılarak toplam **25/25 test** başarıyla geçti.
- **Gelecek İşlemler İçin Not:**
  - POS ekranına yeni bir satır aksiyonu veya modal eklendiğinde doğrudan `usePosActions` ve `PosModals` genişletilmeli; orkestratör dosyasına state yığılmamalıdır.

### 2026-10-10 - Operasyon Ana Ekranı (/home) ve Hub-and-Spoke Status Bar (FED-192)
- **Öğrenilen / Karşılaşılan Durum:**
  - Operasyon personeli için tek tip sekmeli header yerine; giriş yapıldığında karşılaşılan, saat/tarih, canlı şube metrikleri ve modül kartlarını barındıran kiosk ana ekranı (`/home`) ve geri dönüşü sağlayan (`←`) hub-and-spoke status bar mimarisine ihtiyaç vardı.
  - POS terminaline doğrudan "Hızlı Satış" (`TakeAway`) ve "Paket Sipariş" (`Delivery`) butonlarından tıklandığında servis türünün (`serviceType`) seçili gelmesi gerekiyordu.
  - Servis hatalarında veya yükleme gecikmelerinde arayüzde sahte/mock veri kullanımını engellemek ve "—" güvenli durumunu korumak gerekiyordu.
- **Kritik Detay / Çözüm:**
  - **Status Bar (`OperationalHeader`):** Eski sekmeler (`OPERATIONAL_TABS`) kaldırıldı. Rota `/home` iken Logo ("G" kutusu), "GustoERP" ve Şube seçici (`OrganizationUnitSelector`); spoke rotalarında (`/pos`, `/tables` vb.) ise `←` geri butonu + Modül başlığı ve alt başlığı gösterildi. Sağ tarafa iki noktalı bağlantı göstergesi (`OperationalConnectionBadge`), kullanıcı chip'i (avatar harfleri, isim, "Değiştir") ve kilit butonu (`/lock`) yerleştirildi.
  - **Fırlatıcı Kartları (`OPERATIONAL_LAUNCHER_TILES`):** `src/config/navigation.ts` içinde 6 ana operasyonel kart tanımlandı (`Masalar`, `Hızlı Satış`, `Paket Sipariş`, `Mutfak`, `Siparişler`, `Kasa`). İzin ve ortam filtreleri uygulandı.
  - **POS Query Param Desteği:** `PosTerminalView.tsx` bileşeninde `parseInitialServiceType` ile URL query parametresindeki `serviceType=TakeAway` ve `serviceType=Delivery` değerleri karşılandı; taslak sipariş ve servis filtre state'i bu parametreyle başlatıldı.
  - **Metrik Yönetimi (`useOperationalLauncherMetrics`):** `businessDayService`, `cashSessionService`, `orderService` ve `tableService` üzerinden periyodik (20sn) veri çekildi. `parseApiError` ile hata loglandı, sahte veri fallback'i yapılmadı.
  - **3 Kırılımlı Kiosk Düzeni:** Terminal (≥1024px) sol 330px durum paneli + sağ 3 sütun; Tablet (600-1023px) üst şerit + 3 sütun kartlar; Telefon (<600px) kompakt 44px saat + 2x2 durum + 2 sütun kartlar.
- **Gelecek İşlemler İçin Not:**
  - Getir, Yemeksepeti ve Trendyol entegrasyon bildirim paneli altyapısı geldiğinde ana ekrana entegre edilecektir.

### 2026-10-10 - Yönetim Çalışma Alanına Yetkiyle Giriş (FED-190)
- **Öğrenilen / Karşılaşılan Durum:**
  - Operasyon personelinin (garson, kasiyer) yönetim ve arka ofis ekranlarına (`/dashboard`, `/products`, `/reports/*`, `/admin/*`) doğrudan URL girerek veya arayüz kısayollarıyla erişimini sınırlamak gerekiyordu.
  - Açılış (`/`) yönlendirmesinde şube kutusu ortamı (`isBoxEnvironment()`) ve kiracı rol durumuna göre hedef rotanın dinamik belirlenmesi gerekiyordu.
  - Operasyon kabuğundaki (`OperationalHeader`) ERP Sidebar flyout çekmecesi kaldırılmalı, operasyon ve yönetim kabukları arasındaki geçiş hub-and-spoke (`/home`) rotasına bağlanmalıydı.
- **Kritik Detay / Çözüm:**
  - **`PERMISSION_WORKSPACE_MANAGEMENT` Sabiti:** `src/config/navigation.ts` içinde `"Shared.Workspaces.Management"` olarak tanımlandı ve dışa aktarıldı.
  - **Lokalizasyon:** `src/locales/` (`tr`, `en`, `ru`) dosyalarına `Permission:Workspaces` ve `Permission:Workspaces.Management` karşılıkları eklendi.
  - **Korumalı Rota ve Açılış Kuralı (`src/router.tsx`):**
    - `ProtectedLayoutContent` içinde `getRouteWorkspaceGroup(pathname) === 'management'` olan ve Host olmayan kiracı kullanıcılarında `!can(PERMISSION_WORKSPACE_MANAGEMENT)` tespit edildiğinde kullanıcı otomatik `/home` rotasına yönlendirildi.
    - Açılış (`indexRoute` - `/`): Host → `/host`, Şube Kutusu → `/home`, Yönetim yetkisi olan kiracı → `/dashboard`, diğer kullanıcılar → `/home`.
    - TanStack Router ağacına geçici `/home` rotası eklendi (FED-192'ye zemin hazırladı).
  - **Kabuk Temizliği:** `OperationalHeader` içindeki Sidebar flyout menüsü ve "Yönetim Paneli" butonu kaldırıldı. `ManagementLayout` içindeki "Satışa Geç" butonu `/home` hedefine güncellendi.
  - **Test Doğrulaması:** `src/__tests__/router.workspace.test.tsx` ve `src/components/layout/__tests__/WorkspaceShell.test.tsx` testleri izinli, izinsiz ve host kullanıcı senaryolarını doğruladı.
- **Gelecek İşlemler İçin Not:**
  - FED-191'de `/daily-operations` ve kalan rapor rotaları yönetim grubuna taşınacak, ardından FED-192'de operasyon ana ekranı (`/home`) tam hub-and-spoke düzeni ve alt bar yönetim butonu ile donatılacaktır.

### 2026-10-10 - Dokunmatik Bileşen Seti (FED-189)
- **Öğrenilen / Karşılaşılan Durum:**
  - Ana ekran (FED-190) ve POS terminali (FED-191) gibi operasyonel ekranların mockup'taki dokunmatik ergonomiyi karşılaması için ortak, veri çekmeyen (dumb/pure), prop tabanlı bir bileşen setine ihtiyaç vardı.
  - Kategorilerin dikey (terminal 58px) ve yatay chip (telefon/tablet 48px) görünümleri arasında geçiş yapması gerekiyordu.
  - Mobilde adisyon veya filtreler için ekranın %90'ını kaplayan, Escape ve overlay tıklamasıyla kapanan, transform animasyonlu bir BottomSheet gerekliydi.
- **Kritik Detay / Çözüm:**
  - **`src/components/touch/` Dizin Yapısı:**
    1. **`TouchTile`:** Ana ekran panelleri için %13 arka plan opaklıklı ikon kutusu, sağ üst kırmızı sayaç rozeti (`badgeCount`), minimum yükseklik kırılımları (telefon 140px, tablet 168px, terminal 196px) ve `:active` ölçekleme.
    2. **`TouchButton`:** 48px (`md`) ve 64px (`lg`) boyutlarında; `primary` (yeşil), `secondary`, `danger`, `ghost` varyantları; `badgeCount` desteği ("Mutfağa Gönder (3)"); disabled durumunda %45 opaklık ve `pointer-events: none`.
    3. **`BottomSheet`:** Mobilde alttan açılan slide-up panel, tutma çubuğu (drag handle), `Escape` tuşu ve arka plan overlay dinleyicisi, focus trap ve `max-h-[90vh]` taşma koruması.
    4. **`CategoryRail`:** Dikey listede 58px, yatay chip şeridinde 48px; `orientation="auto"` ile CSS tabanlı duyarlı geçiş; `--cat-1` ... `--cat-6` kategori renk token'larıyla nokta gösterimi.
    5. **`QuantityStepper`:** Satır içi 44px dokunmatik `−` ve `+` butonları, kalın ve sabit genişlikli monospace rakam (`tabular-nums`), min/max sınır korumaları.
  - **CSS Token'ları:** `--cat-1`'den `--cat-6`'ya tema renkleri `:root`, `.operational-shell` ve `.dark` içinde tanımlandı.
  - **Test Kapsamı:** Tüm 5 bileşen için Vitest + Testing Library testleri (`26 test`) yazıldı; mock veri olmadan prop doğrulamaları, disabled kontrolleri, klavye ve tıklama senaryoları doğrulandı.
- **Gelecek İşlemler İçin Not:**
  - POS satış ekranı ve ana operasyon görünümü geliştirilirken doğrudan `@/components/touch` altındaki bu bileşenler kullanılmalı; inline buton veya özel card CSS'i yazılmamalıdır.

### 2026-10-10 - Dokunmatik Tasarım Temeli: Token'lar ve Operasyon Kabuğu CSS'i (FED-188)
- **Öğrenilen / Karşılaşılan Durum:**
  - Operasyon kabuğundaki (`.operational-shell`) butonların 38px–42px bandında kalması, dokunmatik kiosk/tablet ekranlarında parmak hedeflerinin ıskalanmasına ve kullanım zorluğuna neden oluyordu.
  - Cihazlarda fare işaretçisi olmadığından `:hover` stilleri ya "yapışkan" (sticky) kalıyor ya da tooltip (`title=`) içindeki kritik bilgiler kayboluyordu.
  - Mobil tarayıcılarda hızlı çift dokunuşta 300ms tap delay / zoom gecikmesi oluşuyor ve sayfayı aşağı çekerken sayfa yenileme (pull-to-refresh) tetiklenebiliyordu.
- **Kritik Detay / Çözüm:**
  - **Dokunmatik Token Sistemi:** `.operational-shell` kapsamında `--touch-min: 48px`, `--touch-primary: 64px`, `--touch-gap: 12px`, `--touch-radius: 12px` token'ları ve açık/koyu tema türetilmiş yüzey değişkenleri tanımlandı.
  - **Kabuk Geneli Koruma Kuralları:** `touch-action: manipulation` ile çift dokunma zoom gecikmesi kaldırıldı. `overscroll-behavior: contain` ile aşağı çekme sayfa yenilemesi engellendi.
  - **Basılma Geri Bildirimi (`:active`):** Tıklanabilir tüm elemanlara `transform: scale(0.97)` ve aktif yüzey rengi geri bildirimi verilerek nativ uygulama dokunma hissi sağlandı. `prefers-reduced-motion` altında ölçekleme nötrlendi.
  - **Hover İzolasyonu:** Operasyonel buton ve sekmelerin `:hover` stilleri `@media (hover: hover)` sorgusu altına taşınarak dokunmatik ekranlarda yapışkanlık önlendi.
  - **Container Query Ekran Kökü:** Ekran kökünde `container-type: inline-size; container-name: operational-shell;` tesis edildi. Telefon (<600px), tablet (600-1023px) ve terminal (>=1024px) kırılımları için tab ve buton duyarlılıkları oluşturuldu.
  - **Üst Bar Dokunmatik Boyutları:** `.operational-tab-btn`, `.operational-icon-btn`, `.operational-menu-toggle-btn` ve `.operational-switch-mode-btn` ile birlikte `OperationalHeader` içindeki tüm etkileşimli öğeler asgari 48px dokunma alanına çıkarıldı; ikonlar görsel denge için 20px/22px seviyesine yükseltildi.
- **Gelecek İşlemler İçin Not:**
  - FED-187 epici altındaki sonraki hikayelerde (FED-189 POS Terminali, FED-190 KDS vb.), ekran içi kart ve butonlar doğrudan `var(--touch-min, 48px)` ve `var(--touch-primary, 64px)` değişkenlerini kullanmalı; `@container operational-shell (...)` sorgularıyla esnetilmelidir.

### 2026-10-09 - Ekran Grupları (Workspace Contexts) ve Dinamik Dokunmatik Shell
- **Öğrenilen / Karşılaşılan Durum:**
  - Tek bir sabit `ProtectedLayout` kullanıldığında, POS (`/pos`) ve mutfak KDS (`/kds`) gibi dokunmatik ekranlar sol taraftaki 260px'lik masaüstü `Sidebar` ve üstteki standart ERP header'ı yüzünden alan kaybediyor, parmakla kullanım ergonomisi zayıflıyordu.
  - Aynı projeyi hem yerel Şube Kutusu (BranchBox - dokunmatik terminaller), hem Bulut (ofis/genel merkez), hem de Host yönetimi kullandığından sabit layout modeli operasyonel verimsizlik yaratıyordu.
- **Kritik Detay / Çözüm:**
  - **3 Çalışma Alanı Grubu (`WorkspaceGroup`):** `operational` (POS, KDS, Masalar, Siparişler, Kasa), `logistics` (Mal Kabul, Satın Alma, Sayım, Transfer), `management` (Dashboard, Ürünler, Raporlar, Admin, Host).
  - **Dinamik Kabuk (`WorkspaceShell`):** `ProtectedLayoutContent` içinde rotayı kırıp baştan kurmak yerine tek bir dinamik orkestrasyon kabuğu (`WorkspaceShell`) kuruldu. TanStack Router'ın tüm mevcut route ve guard tanımları %100 korundu.
  - **Operasyonel Dokunmatik Üst Bar (`OperationalHeader`):** Sol sidebar olmadan tam ekran (%100vw, %100vh), Kiosk tam ekran geçiş butonu (`requestFullscreen`), büyük dokunmatik sekmeler (min 42-48px), kilit ve isteğe bağlı sol yönetim çekmecesi (Flyout Drawer) sunuldu.
  - **Kutu Açılış Yönlendirmesi:** Şube kutusunda (`isBoxEnvironment() === true`), giriş sonrası varsayılan açılış doğrudan `/pos` (operasyonel tam ekran dokunmatik mod) olarak ayarlandı.
  - **Modlar Arası Çift Yönlü Geçiş:** Yönetim modunda üst header'da parlak "POS Satış Moduna Geç" düğmesi (`management-launch-pos-btn`), operasyonel modda ise "Yönetim Paneli" düğmesi ile iki dünya arasında tek tıkla geçiş sağlandı.
  - **Test İzolasyonu:** `WorkspaceShell` testlerinde `Sidebar` ve `ThemeContext` mocklanarak JSDOM'daki karmaşık context bağımlılıkları izole edildi; test yürütme süresi 90ms seviyesine düşürüldü.
- **Gelecek İşlemler İçin Not:** Yeni bir operasyonel veya lojistik rota eklendiğinde `src/config/navigation.ts` içindeki `OPERATIONAL_ROUTES` veya `LOGISTICS_ROUTES` kümelerine eklenmesi yeterlidir; `getRouteWorkspaceGroup` ve `WorkspaceShell` otomatik olarak doğru kabuğu seçecektir.

### 2026-10-03 - Şube Kutusu Listesi ID Bilgisi Eksikliği ve Kiracı Adı Çözümlemesi (FED-186)
- **Öğrenilen / Karşılaşılan Durum:**
  - Host şube kutusu listesinde (`/app/host/branch-boxes`), `boxId`, `tenantId` ve `organizationUnitId` GUID'lerinin bulunmaması teknik destek ve cutover operasyonlarında hata ayıklamayı zorlaştırıyordu.
  - Backend `BranchBoxDtoFactory.cs` (satır 45-65) `dto.OrganizationUnitName`'i doldururken `dto.TenantName` alanını hiç doldurmamaktaydı; bu nedenle `box.tenantName` frontend'e daima `null`/`undefined` gelmekte ve ekranda sadece jenerik `"Kiracı"` metni görünmekteydi.
- **Kritik Detay / Çözüm:**
  - **Ortak `CopyableIdBadge` Bileşeni:** GUID'lerin arayüzde yer kaplamadan okunabilir ve tek tıkla kopyalanabilir olması için `CopyableIdBadge` bileşeni geliştirildi (`src/components/common/CopyableIdBadge.tsx`). Bileşen varsayılan olarak kısaltılmış id (`12345678...`) ve prefix gösterirken, tıklandığında `navigator.clipboard.writeText` ile panoya kopyalar, yeşil `Kopyalandı!` geri bildirimi verir ve 2 saniye sonra otomatik olarak eski haline döner. `showFull` veya `badgeStyle` modları detay çekmeceleri için desteklenmektedir.
  - **İstemci Tarafı Kiracı Adı Çözümlemesi (`tenantMap`):** Host portalında zaten filtreleme amacıyla `tenantManagementService.getTenants({ maxResultCount: 200 })` çağrıldığından, `tenants` listesinden `tenantMap: Record<string, TenantDto>` oluşturuldu. `box.tenantName || (box.tenantId ? getTenantDisplayName(tenantMap[box.tenantId]) : null)` zinciri ile kiracı adı %100 doğrulukla arayüze ve detay çekmecesine yansıtıldı.
  - **Çoklu GUID Arama Desteği:** `HostBranchBoxPortalView` ve `BranchBoxPortalView` arama filtrelerine `box.id`, `box.tenantId` ve `box.organizationUnitId` alanları dahil edildi. Böylece operatörler doğrudan bir cihaz veya kiracı GUID'sini arama çubuğuna yapıştırarak ilgili kutuya anında erişebilir.
  - **Sistem Kimlik Bilgileri Kartı (System Identifiers):** Hem Host Geçiş Çekmecesi (`CutoverExecutionDrawer.tsx`) hem de Kiracı Şube Kutusu Çekmecesine (`BranchBoxDetailDrawer.tsx`) kopyalanabilir tam GUID'leri içeren "Sistem Kimlik Bilgileri" kartı eklendi.
  - **Defensive Programming (`getTenantDisplayName`):** `tenantManagementService.ts` dosyasındaki `getTenantDisplayName(tenant)` fonksiyonuna `tenant` undefined/null kontrolü eklendi; böylece henüz kiracı listesi yüklenmemiş veya eşleşmeyen kiracı id'lerinde `TypeError` patlaması kesin olarak önlendi.
- **Gelecek İşlemler İçin Not:** Backend tarafında `BranchBoxDtoFactory` güncellenip `dto.TenantName` doğrudan doldurulsa dahi, frontend `tenantMap` fallback mekanizması sayesinde geriye ve ileriye dönük tam uyumluluk sağlanmıştır.

### 2026-10-02 - Şube Kutusu, Terminal ve Çevre Birimleri Yönetim & Sağlık Ekranı (FED-179 / REST-281)
- **Öğrenilen / Karşılaşılan Durum:**
  - FED-179 başlangıçta hem kutu geçişini hem cihazları tek bir hikayede toplamıştı; ancak kutu geçiş ve telemetri operasyonları ADR 2026-09-12 ile kiracı (`FED-182`) ve host (`FED-183`, `FED-184`, `FED-185`) portallarına ayrılmıştı.
  - FED-179'un çekirdeğinde kalan `HardwareTerminal`, `Device` ve `DeviceCommand` modelleri için şube yöneticisine yönelik cihaz yönetim ve test ekranı (`/admin/devices` -> `BranchDevicesView`) geliştirildi.
- **Kritik Detay / Çözüm:**
  - **Çevrimdışı Olmak Bozuk Olmak Değildir:** Şube kutusunun buluta ulaşamaması (`isOnline: false`), şubedeki yerel satışın durduğu veya donanımın bozulduğu anlamına gelmez. Bu durum hata rozeti (kırmızı) yerine operasyonel bilgilendirme rozeti (mavi/nötr: "Çevrimdışı - Yerel Satış Aktif") olarak sunuldu.
  - **Bayat Veri Yaşı:** Buluttan okunan cihaz ve heartbeat telemetrilerinin son görülme anları (`lastSeenAt`, `lastHealthAt`) göreli yaş formatlayıcısıyla ("5 dakika önce") sunuldu; 10 dakikayı aşan telemetriler sarı "Bayat" rozeti ile işaretlendi.
  - **Pasif Cihaz Güvenliği:** `isEnabled: false` durumundaki cihazların kuyrukta yeni komut alması arayüzde engellendi; test komutu butonu devre dışı bırakıldı.
  - **Test Komutu Yaşam Döngüsü & Polling:** Cihaza gönderilen test fişi / çekmece testi / ödeme simülatörü istekleri `DeviceCommand` kuyruğuna yazılır; `deviceService.sendTestCommand` ve ardından `getCommand` polling ile `Pending` -> `Claimed` -> `Succeeded` / `Failed` aşamaları modal üzerinde canlı olarak görselleştirildi.
  - **PageHeader Icon Zorunluluğu:** Ortak `PageHeader` bileşeni `icon` prop'u zorunlu bir Lucide bileşeni beklediğinden (eksikliğinde render çökmesine yol açar), `Printer` ikonu verilerek tip güvenliği sağlandı.
- **Gelecek İşlemler İçin Not:** REST-281 backend tarafında `DeviceController` ve `HardwareTerminalController` uç noktaları `apiClient` ile birebir eşlenmiştir; eklenen servis ve DTO'lar backend ile %100 tip uyumludur.

### 2026-09-24 - Host Ayar Yönetimi Portalı, SettingDefinitionProvider Keşfi ve Ayar Güncelleme (FED-181)
- **Öğrenilen / Karşılaşılan Durum:** Host yöneticileri için merkezi ayar yönetim ekranında tüm ayarların güncellenebilmesi ve backend'de `SettingDefinitionProvider`'dan türeyen tüm sağlayıcı sınıflarının, kullandıkları `Settings` sınıflarının ve ayarların bağlamlarına göre gruplanarak UI'a yansıtılması sağlandı.
- **Kritik Detay / Çözüm:**
  - **Tespit Edilen 9 `SettingDefinitionProvider` ve `Settings` Sınıfı:**
    1. `ProductSettingDefinitionProvider` ➔ `ProductSettings` (`Product.MinimumProfitMarginPercentage`, `Product.DefaultCurrency`, `Product.DefaultTaxRatePercentage`)
    2. `RecipeSettingDefinitionProvider` ➔ `RecipeSettings` (Gelecek reçete parametreleri için altyapı)
    3. `InventorySettingDefinitionProvider` ➔ `InventorySettings` (`AllowNegativeStock`, `DefaultWasteRate`, `RejectSaleWithoutRecipe`, `PriceDeviationWarningThreshold`, `ConsumptionLookbackDays`, `SafetyStockDays`, `DefaultLeadTimeDays`, `ExpirationWarningDays`, `CaptureFrozenConsumptionPlans`, `UseFrozenConsumptionPlans`)
    4. `OrderSettingDefinitionProvider` ➔ `OrderSettings` (`LongOpenOrderThresholdMinutes`, `LongDineInSessionThresholdMinutes`, `OrderNumberFormat`)
    5. `SharedSettingDefinitionProvider` ➔ `SharedSettings` (`CurrentOrganizationUnitId`, `TipsCountTowardCash`, `KitchenPrepTimeThresholdMinutes`, `MaxPinUnlockAttempts`)
    6. `OnboardingSettingDefinitionProvider` ➔ `OnboardingSettings` (`Status`, `CurrentStep`, `InviteTokenHash`, `InviteExpiresAt`, `InviteConsumedAt`)
    7. `SyncSettingDefinitionProvider` ➔ `SyncSettings` (`CutoverAuthorizationLifetimeInHours`, `ConfigurationSyncEnabled`, `DefinitionSyncEnabled`, `CatalogChangeFeedEnabled`, `IdentityChangeFeedEnabled`, `InventoryCommandRoutingEnabled`)
    8. `DevicesSettingDefinitionProvider` ➔ `DevicesSettings` (`RequireBootstrapBeforeActivation`, `ChannelHealth.Enabled`, `Rollout.Enabled`, `Rollout.MaintenanceWindowStart/End`, `Certificates.Enabled`, `ChannelHealth.*.StaleThresholdMinutes`)
    9. `LocalizationSettingProvider` ➔ `LocalizationSettingNames` (`Abp.Localization.DefaultLanguage`)
  - **`isVisibleToClients: false` Ayarlarının Görünür Kılınması:** `/abp/application-configuration` yalnızca `isVisibleToClients: true` olan ayarları döndüğünden, yönetim parametresi niteliğindeki (`Sync.*`, `Devices.*`, vb.) kritik host ayarları [`hostSettingsMetadata.ts`](file:///c:/Users/Talip/source/repos/restaurant-web-ui/src/api/services/host/hostSettingsMetadata.ts) meta veri kayıt kütüğüyle harmanlanarak birleştirildi.
  - **Dinamik Ayar Güncelleme (`updateHostSetting`):** "Tüm Host Ayarları" sekmesindeki her ayar için `EditHostSettingModal` eklendi. `Product.*` ayarları `PUT /api/products/settings`'e, `Inventory.*` ayarları `PUT /api/inventory/settings`'e, `Abp.Timing.TimeZone` `POST /api/setting-management/timezone`'a, `Abp.Mailing.*` `POST /api/setting-management/emailing`'e yönlendirildi.
  - **Bağlam & Modül Grupları Sekmesi:** 12 bağlam grubu (Ürün, Envanter, Reçete, Sipariş, Ortak Operasyon, Onboarding, Senkronizasyon, Cihazlar, Lokalizasyon, E-posta, Zaman Dilimi, Güvenlik) için özel kart görünümü ve sağlayıcı/sınıf bilgileri sunuldu.
- **Gelecek İşlemler İçin Not:** Yeni bir modül veya ayar sınıfı eklendiğinde `hostSettingsMetadata.ts` kütüğüne eklenmesi, UI'da doğrudan tip güvenliği, doğrulama aralığı ve uygun giriş bileşeni (Switch, Number, Select) sağlamaktadır.

### 2026-09-19 - Host BranchBox Filo Yazılım Dağıtımı ve Kademeli Dağıtım Portalı (FED-185 / REST-331)
- **Öğrenilen / Karşılaşılan Durum:** REST-331 sözleşmesiyle host operatörlerinin tüm kiracıların şube kutularına imzalı yazılım sürümleri (BranchBox signed release ZIP, max 512 MiB) yüklemesi, kademeli halka dağıtım planları (Canary -> Early -> General) oluşturması, otomatik eşik (failure threshold %) denetimlerini izlemesi ve uyum raporu alması sağlandı.
- **Kritik Detay / Çözüm:**
  - **Re-render Döngüsü ve Memory Leak Önleme:** `useLocalization()` hook'unun döndürdüğü `l` fonksiyonu referans olarak `useCallback` dependency array'ine eklendiğinde re-render döngülerine (ve vitest testlerinde heap out-of-memory hatasına) yol açabildiği tespit edildi. Veri yükleme fonksiyonlarında (`loadData`) `l` bağımlılığı kaldırılmalı ve dil dönüşümleri `parseApiError` çağrılarında nötr hata metni fallback'iyle kullanılmalıdır.
  - **Zorunlu Gerekçe (Audit Reason) Kuralı:** REST-331 kuralı gereğince `resumePlan`, `cancelPlan`, `withdrawRelease`, `setBoxDesiredState` ve `clearBoxDesiredState` işlemlerinde `reason` alanı zorunludur ve backend tarafından denetim günlüğüne (`BranchBoxRolloutAuditLog`) işlenir. Ortak `RolloutReasonModal` bileşeni ile bu akış standartlaştırıldı.
  - **Halka İlerleme ve Otomatik Durdurma (Halted):** Başarısızlık oranı (`failed / (assigned - cancelled) * 100`) eşiği aştığında backend planı otomatik olarak `Halted` (4) durumuna alır. Bu durum `Paused`'dan (3) farklıdır; `Paused` durumundaki bir plan doğrudan sürdürülebilirken `Halted` planı sürdürmek zorunlu gerekçe gerektirir.
  - **Elle Kurulmalı (No-Agent) Kutuların Belirlenmesi:** Uyum raporunda (`/api/host/devices/rollouts/compliance`), `canSelfUpdate === false` olan eski veya ajan bulunmayan kutular sarı/amber uyarı rozetiyle vurgulanarak operatörün şubeye gidip elle kurulum yapması gerektiği açıkça belirtilir.
  - **Doğrudan Sürüm Atama vs. Plan Hedefi:** Şube kutusu detayında veya kutu listesinde kutunun mevcut halkası (`BranchBoxRingBadge`), raporlanan yazılım sürümü (`reportedVersion`) ve hedef durumu (`BranchBoxSoftwareUpdateStateBadge`) gösterilir. Operatör acil durumlarda `assignRelease` veya `clearDesiredState` ile plan dışı müdahalede bulunabilir.
- **Gelecek İşlemler İçin Not:** REST-331 host yetki grubu `Devices.Host.BranchBoxRollouts` (`ManageReleases`, `ManagePlans`, `AssignBoxes`) ile korunur. Form elemanlarında erişilebilirlik (`htmlFor` ve `id`) eksiksiz tanımlanmalıdır.

### 2026-09-18 - BranchBox Kanal Sağlığı Görünümü (FED-184 / REST-330)
- **Öğrenilen / Karşılaşılan Durum:** REST-330 ile kutuların 8 senkronizasyon kanalının (Catalog, Identity, Configuration, Definitions, StockCommands, SoftwareRollout, CertificateRotation, BootstrapRecovery) durumunu ve geride kalma farkını (sequence lag) bildiren kanal sağlığı telemetrisi eklendi.
- **Kritik Detay / Çözüm:**
  - **`worstState` Rozet Kuralı:** Liste ekranlarında (`BranchBoxPortalView` ve `HostBranchBoxPortalView`) 8 kanalın tümünü tabloya sığdırmak yerine kutu başına backend'in `Min` ile hesapladığı `worstState` rozeti tek bir sütunda sunuldu (`Blocked > Failed > Stale > CatchingUp > Healthy`). `Unknown` durumu genel rozeti bozmaz.
  - **`isEnabled` Bayrağı Koruması:** Kiracı endpoint'inde `isEnabled === false` ise kanal sağlığı bölümü ve rozet sütunu gizlenmeli ya da nötr bilgilendirme kartı gösterilmelidir; sahte hata veya arıza gösterilmemelidir. Host endpoint'inde ise `isEnabled` her zaman `true`'dur ve `tenantId` filtresi desteklenir.
  - **`fullResyncRequired` ve `isDisabled` Ayrıştırması:** `fullResyncRequired` bayrağı kanal durumu "Healthy" olsa dahi ayrı bir uyarı rozetiyle vurgulanmalıdır. Rollout ile kapalı kanallar (`isDisabled: true`) ise arıza gibi değil, nötr "Kiracıda Kapalı" etiketiyle sunulmalıdır.
  - **Kanal Geçmişi Modalı:** Kanalın durum/hata geçişleri (`BranchBoxChannelHealthHistoryDto`) için sayfalı ve kanala göre filtrelenebilen `BranchBoxChannelHistoryModal` bileşeni tasarlanarak hata kodu, özet, dead-letter ve korelasyon kimliği (kopyalanabilir) sunuldu.
  - **Mock ve Test Güvenliği:** Unit testlerde automock (`vi.mock`) kullanıldığında yeni eklenen servis fonksiyonları (`getChannelHealth`) undefined dönebileceğinden, çağıran bileşenlerde `typeof service.getChannelHealth === 'function'` ve `Promise.resolve(...)` koruması uygulandı.
- **Gelecek İşlemler İçin Not:** Kanal telemetrisi okuma bazında sunucuda dinamik hesaplanır; arayüzde mock veri veya sahte durum hesaplama yapılmamalı, daima backend'in hesapladığı `state` ve `worstState` alanları tüketilmelidir.

---

### 2026-09-12 - Host Geçiş Ekranında Paket Hazırlama (Prepare) Çok Kiracılı Filtresi
- **Öğrenilen / Karşılaşılan Durum:** Host kullanıcısı (`CurrentTenant.Id == null`) `/app/host/branch-boxes` ekranında kiracıya ait bir kutu için "Paketi Hazırla" veya "Yeniden Paket Üret" (`POST /api/host/sync/bootstrap/prepare`) butonuna bastığında `EntityNotFoundException: There is no such an entity. Entity type: Restaurant.Devices.Entities.BranchBox, id: ...` 404 hatası alıyordu.
- **Kritik Detay / Çözüm:** `BranchBootstrapPackageBuilder.BuildAsync` ve `BranchCutoverAbortService.AbortAsync` metodlarında kutu yüklenirken yalnızca `IMultiOrganizationUnit` filtresi kapatılmış, ancak `IMultiTenant` filtresi kapatılmamıştı. Host isteğinde `TenantId` null olduğundan EF Core otomatik olarak `WHERE TenantId IS NULL` filtresi uyguluyor ve kiracıya ait kutuyu bulamıyordu. Çözüm olarak:
  - `BranchBootstrapPackageBuilder.BuildAsync` ve `BranchCutoverAbortService.AbortAsync` içinde `_boxRepository.GetAsync` çağrısı hem `_dataFilter.Disable<IMultiTenant>()` hem de `_dataFilter.Disable<IMultiOrganizationUnit>()` içine alındı, ardından `_currentTenant.Change(box.TenantId)` ve `_dataFilter.Disable<IMultiOrganizationUnit>()` bağlamına geçildi.
  - `HostBranchBootstrapAppService.GetCutoverReadinessAsync` içine de `_dataFilter.Disable<IMultiOrganizationUnit>()` eklendi.
- **Gelecek İşlemler İçin Not:** Host tarafından yürütülen ve kiracıya ait entity'leri id üzerinden okuyan tüm metodlarda, önce hem `IMultiTenant` hem `IMultiOrganizationUnit` devre dışı bırakılarak kayıt bulunmalı, hemen ardından `CurrentTenant.Change(entity.TenantId)` ve `IMultiOrganizationUnit` devre dışı bırakılarak operasyon icra edilmelidir (bkz. `HostBranchBoxAppService.WithBoxAsync`).

### 2026-09-12 - Host Geçiş Ekranında Kiracı Onayını Okuma
- **Öğrenilen / Karşılaşılan Durum:** Host geçiş paneli kiracıya ait `/api/sync/cutover-authorizations/...` rotasını kullandığında `Devices.BranchBoxes` izni istenir. Bu izin yalnız `MultiTenancySides.Tenant` için tanımlı olduğundan Host'a rol atamasıyla verilemez ve istek 403 olur.
- **Kritik Detay / Çözüm:** Onay verme ve geri alma kiracı yüzeyinde bırakıldı; Host'a yalnız `Devices.Host.BranchBoxes` ile korunan `/api/host/sync/cutover-authorizations/...` salt-okunur rotası açıldı. Host UI bu rotayı `hostBranchBoxService` üzerinden çağırır.
- **Gelecek İşlemler İçin Not:** Host ekranları kiracıya özel servis rotalarını ortak okuma amacıyla yeniden kullanmamalı; veri aynı olsa bile host/kiracı API yüzeyleri ve çok kiracılı sorgu bağlamları ayrı tutulmalıdır.

### 2026-09-12 - BranchBox Host Portalı: Kutu Envanteri, Telemetri ve Geçişi Yürütme (FED-183)
- **Öğrenilen / Karşılaşılan Durum:** "Host yürütür, kiracı izin verir" (ADR 2026-09-12) ilkesinin host tarafı tamamlandı. Host kullanıcısı (`TenantId == null`) doğrudan kiracı uç noktası olan `/api/devices/branch-boxes` (`BranchBoxController`) uç noktalarını çağırdığında ABP framework 403 ("Bu işlem için yetkiniz bulunmamaktadır") hatası fırlatır; çünkü bu uç noktalar `MultiTenancySides.Tenant` filtresine ve `Devices.BranchBoxes.*` iznine tabidir.
- **Kritik Detay / Çözüm:**
  - **Host Endpoints & Controller Ayrımı:** Host tarafı işlemler için özel olarak tasarlanan `HostBranchBoxController` (`/api/host/devices/branch-boxes`) ve `HostBranchBootstrapController` (`/api/host/sync/bootstrap`) backend uç noktalarını tüketen [`hostBranchBoxService.ts`](file:///c:/Users/Talip/source/repos/restaurant-web-ui/src/api/services/devices/hostBranchBoxService.ts) servisi oluşturuldu.
  - **Host Şube Kutusu Portalı Entegrasyonu:** `HostBranchBoxPortalView`, `RegisterBranchBoxModal`, `CutoverExecutionDrawer`, `EmergencyRevokeModal`, `CompleteRecoveryModal` ve `AbortCutoverModal` bileşenleri doğrudan `hostBranchBoxService` servisini kullanacak şekilde refactor edildi.
  - **Kiracı OU Yükleme:** Şube kutusu kaydında kiracı şubelerini listelerken `organizationUnitService.getAll({ tenantId: selectedTenantId })` üzerinden `__tenant` başlığı gönderildi.
  - **Kiracı Onayı Kilidi:** Kutunun kiracısından geçerli bir `CutoverAuthorizationDto.isOpen === true` onayı gelmediği sürece `Paketi Hazırla (Prepare)` ve `Aktive Et (Activate)` butonları kesinlikle devre dışı bırakıldı ve gerekçesi operatöre açıklandı.
  - **Tek Kullanımlık Kimlik Sırrı Güvenliği:** `EnrollmentTokenModal` içinde üretilen enrollment token yalnızca bir kez modalda gösterildi; modal kapatıldığında React state ve bellekten derhal temizlenerek sızıntı riski önlendi.
  - **Acil İptal (Emergency Revoke) Operatör Uyarısı:** Acil iptalin şubedeki satışı *anında durdurmadığı*, kutunun açık iş günü kapanana kadar satmaya devam edebileceği modalda güçlü bir şekilde vurgulandı. Şube `RecoveryRequired` durumuna geçirildiğinde kurtarma prosedürü tamamlanana kadar yeni kutu aktivasyonuna izin verilmedi.
- **Gelecek İşlemler İçin Not:** REST-321 ve REST-322 backend sözleşmeleriyle tam uyumlu olan bu portal, `Devices.Host.BranchBoxes.*` host yetki grubuyla korunur.

---

### 2026-09-12 - Ortam Parametresi (VITE_APP_ENV: Box vs Cloud) ve BranchConnectionContext İzolasyonu
- **Öğrenilen / Karşılaşılan Durum:** `/api/branchbox/status` uç noktası yalnızca yerel şube kutusunda (on-prem edge: `Restaurant.BranchBox`) mevcuttur; bulut sunucusunda (`Restaurant.Web` / `Restaurant.HttpApi.Host`) bulunmaz ve 404 döner. İstemcinin bulut ortamındayken bu uç noktaya istek atmaması gerekir.
- **Kritik Detay / Çözüm:**
  - `VITE_APP_ENV` (`'Box' | 'Cloud'`) ortam değişkeni tanımlandı (`src/config/env.ts` ve `src/vite-env.d.ts`).
  - `.env` ve `.env.example` dosyalarına varsayılan olarak `VITE_APP_ENV=Cloud` eklendi.
  - `BranchConnectionContext.tsx` içindeki bağlantı sorgulama ve interval polling mantığı yalnızca `isBoxEnvironment()` koşulunda çalışacak şekilde izole edildi. Cloud ortamında sıfır network yükü ve sıfır 404 hatası garanti altına alındı.
- **Gelecek İşlemler İçin Not:** Şube kutusuna deploy edilecek paket oluşturulurken veya şube kutusu terminal modunda build alınırken `VITE_APP_ENV=Box` olarak ayarlanmalıdır.

### 2026-09-24 - Host Ayar Yönetimi (Host Settings): ABP SettingDefinitionProvider Keşfi ve Modern UI Tasarımı (FED-181)
- **Öğrenilen / Karşılaşılan Durum:**
  - Host yönetici paneli için sistem geneli ayarların tek merkezden yönetileceği bir ekran bulunmuyordu.
  - Backend tarafında ABP Framework üzerinde `SettingDefinitionProvider`'dan türeyen 9 sağlayıcı sınıf (`ProductSettingDefinitionProvider`, `InventorySettingDefinitionProvider`, `RecipeSettingDefinitionProvider`, `OrderSettingDefinitionProvider`, `SharedSettingDefinitionProvider`, `OnboardingSettingDefinitionProvider`, `SyncSettingDefinitionProvider`, `DevicesSettingDefinitionProvider`, `LocalizationSettingProvider`) ve ilişkili statik ayar sınıfları mevcuttur.
  - Ayrıca platform seviyesinde `Volo.Abp.SettingManagement.EmailSettings`, `TimeZoneSettings` ve `IdentitySettingDefinitionProvider` yer almaktadır.
- **Kritik Detay / Çözüm:**
  - **Tasarım Dili ve Bileşen Uyumu:** İlk prototip ham HTML elementleri ve standart dışı tablolar içeriyordu. GustoERP tasarım diline uyum sağlamak üzere:
    - Sayfa geneline `<StatsGrid columns={4}>` ve `<StatCard>` entegre edilerek (Toplam Ayar, SMTP Durumu, Zaman Dilimi, Canlı Sunucu Saati) üst seviye operasyonel metrikler sağlandı.
    - Ham sekme butonları yerine erişilebilir, rozetli segmented pill tab navigasyonu (`role="tablist"`, `data-testid="tab-*"` ) kullanıldı.
    - "Tüm Host Ayarları" sekmesinde ham `<table>` yerine GustoERP ortak bileşeni olan `<DataTable<HostSettingItem>>` (`src/components/common/DataTable.tsx`) entegre edildi. Arama ve kategori filtreleri DataTable ile senkronize edildi.
    - "Bağlam & Modül Grupları" sekmesinde `HostFeaturesView` ve `AdminView` kart şablonuna uygun 2 kolonlu modüler kart mimarisi kuruldu.
    - "E-posta (SMTP)" ve "Zaman Dilimi" sekmelerinde canlı sunucu saati widget'ı, port rehberi ve interaktif form kartları uygulandı.
    - Ayar düzenleme akışı dinamik veri tiplerine (`boolean`, `select`, `number`, `time`, `string`) duyarlı `EditHostSettingModal` ile sağlandı.
  - **Backend Uç Nokta Yönlendirmeleri:** Ayar güncellemeleri ilgili modül API uç noktalarına (`/products/settings`, `/inventory/settings`, `/setting-management/timezone`, `/setting-management/emailing`) delege edildi.
- **Gelecek İşlemler İçin Not:**
  - Host ayarlarında yeni bir modül veya provider eklendiğinde `src/api/services/host/hostSettingsMetadata.ts` kaydına yeni bağlam grubu ve anahtar tanımları işlenmelidir.

---

### 2026-09-12 - BranchBox Kiracı Portalı: Geçiş Onayı, İptal ve Operasyonel Durum (FED-182)
- **Öğrenilen / Karşılaşılan Durum:** ADR 2026-09-12 kararı doğrultusunda BranchBox geçişlerinde "Host yürütür, kiracı izin verir" ilkesi geçerlidir. Kutuyu dükkâna kuran ve arızayı çözen host'tur; ancak dükkânın satışa ne zaman kapanacağına kiracı (şube müdürü) karar verir. Bu nedenle kiracı ekranında **aktivasyon düğmesi ve paket üretimi kesinlikle yer almaz** (FED-183 kapsamı); kiracı yalnızca geçişe onay verir, gerekirse onayını geri alır veya yarıda kalan geçişi iptal eder (`abort-cutover`).
- **Kritik Detay / Çözüm:**
  - **Onay Geri Alma vs. Geçişi İptal Etme:** Paket hazırlanmadan önce (`boundPackageId` null iken) onay serbestçe gerekçeli olarak geri alınabilir (`POST /api/sync/cutover-authorizations/{id}/revoke`). Paket hazırlandıktan veya aktarım başladıktan sonra şube cutover kilidi altındadır; bu aşamada geri alma yerine geçişi iptal etme işlemi (`POST /api/sync/bootstrap/abort-cutover`) sunulur. Bu işlem cutover kilidini kaldırıp şubeyi yeniden normal satışa açar.
  - **Operasyonel Özet:** Kiracıya teknik donanım telemetrisi (saat kayması, kuyruk derinliği, işletim sistemi vs.) yerine operasyonel özet (`Syncing` ilerleme sayaçları, uygulanan bölümler, açık işlemler kartı) sunulur. Aktarım `Failed` durumunda kiracıya teknik karmaşa yüklenmez; "Host yeni paket hazırlayacaktır" mesajı ve dükkânı yeniden açması için "Geçişi İptal Et" çıkış yolu sunulur.
  - **Re-render Performansı & Stabilite:** `BranchBoxPortalView` bileşeninde arama yapıldığında `useLocalization`'dan dönen `l` fonksiyonunun referans değişiminin veri yükleme (`loadBoxes`) döngüsünü tetiklememesi için `lRef = React.useRef(l)` deseni uygulanmıştır.
- **Gelecek İşlemler İçin Not:** Backend REST-322 uyumu kapsamında kiracının geçiş hazırlığını (`openOrderCount`, `openCashSessionCount`, `isBusinessDayOpen`) okuyabilmesi için `/api/sync/bootstrap/readiness/{boxId}` sözleşmesi korunmalıdır.

---

### 2026-09-09 - syncExceptionService Mock Verilerinin Kaldırılması ve API Entegrasyonu
- **Öğrenilen / Karşılaşılan Durum:** `syncExceptionService.ts` içerisinde backend REST-300 geliştirmesi öncesinden kalan statik `MOCK_SYNC_EXCEPTIONS` ve API istekleri başarısız olduğunda sessizce mock verilere dönen fallback (`try/catch`) blokları bulunuyordu. Bu durum backend hatalarının sessizce yutulmasına ve UI katmanının sahte veriler göstermesine yol açıyordu.
- **Kritik Detay / Çözüm:**
  - Servisteki `MOCK_SYNC_EXCEPTIONS`, `localMockData` ve `resetMockData` alanları tamamen kaldırıldı; servis doğrudan `apiClient` üzerinden ilgili uç noktalara (`/sync/exceptions`, `/sync/exceptions/:id`, `/sync/exceptions/:id/resolve`) bağlandı.
  - Bileşen testlerinin (`SyncExceptionManagementView.test.tsx` ve `SyncExceptionDetailDrawer.test.tsx`) bütünlüğünü korumak adına test verileri `src/views/admin/sync/__tests__/mockSyncExceptions.ts` test fixture dosyasına taşındı.
  - Servisin kendisi için `src/api/services/sync/__tests__/syncExceptionService.test.ts` altında uç nokta ve parametre doğrulama testleri eklendi.
- **Gelecek İşlemler İçin Not:** Üretim servisi dosyalarında geçici mock veriler tutulmamalı, mock veriler yalnızca test veya Storybook ortamlarında fixture olarak saklanmalıdır.

---

### 2026-09-09 - Rol İzin Matrisi Yetkilendirmesi ve Backend Uyumu (FED-182)
- **Öğrenilen / Karşılaşılan Durum:** ABP Identity modülünde bir rolün izin matrisini sorgulamak (`GET /permission-management/permissions?providerName=R&providerKey={roleName}`) ve güncellemek (`PUT`), `AbpIdentity.Roles.Update` değil `AbpIdentity.Roles.ManagePermissions` izniyle korunur. UI `/admin/roles` ekranında buton `canUpdate` kontrolüne bağlı tutulduğu için iki senaryoda tutarsızlık yaşanıyordu:
  1. `AbpIdentity.Roles.Update` yetkisi olup `AbpIdentity.Roles.ManagePermissions` yetkisi olmayan kullanıcılar butonu görüp tıkladığında backend'den 403 Forbidden ("Rol izinleri yüklenemedi") hatası alıyordu.
  2. Yalnızca `AbpIdentity.Roles.ManagePermissions` izni olan yetkili kullanıcılar ise butonu hiç göremiyordu.
- **Kritik Detay / Çözüm:**
  - `RoleManagementView` bileşeninde `canManagePermissions = isGranted("AbpIdentity.Roles.ManagePermissions")` yetki denetimi eklendi.
  - Tablo eylemlerindeki "İzin matrisini yönet" (Details) butonu `canManagePermissions` ile koşullandırıldı.
  - İzin matrisi çekmecesindeki (Drawer) "Değişiklikleri Kaydet", grup toplu seçim/kaldırma ve tekil izin onay kutuları `canManagePermissions` yetkisine göre savunmacı olarak devredışı bırakıldı (`disabled`).
- **Gelecek İşlemler İçin Not:** ABP Identity kaynaklarındaki yetkilendirmelerde her eylemin (Create, Update, Delete, ManagePermissions) ayrı granüler izni bulunduğu unutulmamalı ve UI eylemleri backend policy'leriyle bire bir eşleştirilmelidir.

---

### 2026-09-03 - POS USB Barkod Okuyucu ve Hızlı Satış Entegrasyonu (FED-178)
- **Öğrenilen / Karşılaşılan Durum:** USB klavye (wedge) modundaki donanım barkod okuyucular tarayıcıya çok yüksek hızda (< 50ms) tuş akışı ve `Enter` gönderir. Bu akışı normal kullanıcı klavye yazımından ayırmak için inter-keystroke interval eşiği (< 50ms) ve minimum karakter uzunluğu (min 6) kontrolü uygulanmalıdır.
- **Kritik Detay / Çözüm:**
  - **Odak Kuralı (Focus Guard):** Kullanıcı arama veya not gibi bir form alanına (`input`, `textarea`, `select`, `contenteditable`) odaklanmışken global dinleyici pasif kalmalı, karakterler alana normal akmalıdır.
  - **204 Eşleşmeme Durumu:** API'nin 204 dönmesi bir sistem hatası değildir; arayüz hata bildirimi (`error`) değil bilgilendirme (`info`) göstermelidir.
  - **Koli Adet Çarpanı:** Koli barkodlarında `Quantity` alanı sepete çarpanı kadar adet ekler (örn. 24'lü koli doğrudan 24 adet eklenir).
  - **Gizlilik / Telemetri:** Güvenlik ve gizlilik standartları gereğince ham barkod asla loglanmaz; yalnızca başarılı/başarısız tarama sayaçları tutulur.
  - **Double-submit Guard:** Barkod okuyucunun ardışık Enter basması veya uçuşta istek varken yeni tarama tetiklenmesi `ref` tabanlı kilitle engellenmelidir.
- **Gelecek İşlemler İçin Not:** Donanım klavye simülasyonları için yazılan hook'lar (`useBarcodeScanner`) sahte zamanlayıcılar (`vi.useFakeTimers`) ve focus durumlarıyla kapsamlı test edilmelidir.

---

### 2026-09-03 - Ürün Varyantı Barkod Yönetimi ve Backend Uyumu (FED-177 / REST-282)
- **Öğrenilen / Karşılaşılan Durum:** Backend REST-282 ile ürün varyantlarına çoklu barkod, koli adet çarpanı (`unitMultiplier`) ve pasifleştirme (`activate`/`deactivate`) desteği eklendi. Barkod sembolojisi değer uzunluğundan otomatik algılandığı için frontend'de tür seçimi varsayılan olarak gizlenip "Gelişmiş Seçenekler" altında sunuldu.
- **Kritik Detay / Çözüm:**
  - UPC-A ile EAN-13 normalizasyonu backend tarafından yönetildiğinden arayüzde özel bir normalizasyon mantığı kurulmadı; çakışma durumlarında `parseApiError` üzerinden `Product:DuplicateBarcode` mesajı doğrudan kullanıcıya yansıtıldı.
  - Asıl barkod (`isPrimary`) seçildiğinde diğer barkodların birincil durumu backend tarafından otomatik sıfırlanır; bu nedenle frontend'de karmaşık state yönetimi yerine işlem sonrası liste yenilendi.
  - Pasifleştirme ile silme arasındaki fark (pasif barkod satışta okunmaz ve değeri başka varyantta yeniden kullanılabilir) UI üzerinde rozet ve yardım metinleriyle belirginleştirildi.
  - `ProductVariantManagementDrawer` içerisindeki karmaşıklığı artırmamak adına `VariantBarcodeTab` müstakil bir alt bileşen olarak ayrıştırıldı.
- **Gelecek İşlemler İçin Not:** Varyant alt kaynaklarında (barkod, alerjen, bileşen vb.) her sekmenin kendi servis çağrıları ve hata yönetimini barındıran modüler bileşenlere bölünmesi drawer boyutunu ve test karmaşıklığını minimize eder.

---

### 2026-08-30 - Mimari Kayıtlar ve Öğrenme Protokolü Kurulumu
- **Öğrenilen / Karşılaşılan Durum:** Projede BFF mimarisi ve çerez tabanlı kimlik doğrulama kullanılmaktadır. API isteklerinde `localStorage` yerine tarayıcının `withCredentials` yeteneği ve `X-OrganizationUnitId` header'ı aktiftir.
- **Kritik Detay / Çözüm:** 
  - Backend tarafında 423 kodu oturum kilidi (`SESSION_LOCKED`), 428 kodu ise zorunlu kurulum/PIN adımları (`ONBOARDING_REQUIRED`, `PIN_REQUIRED`) için ayrılmıştır.
  - Hata yakalama mekanizmalarında doğrudan `error.message` basılmamalı, daima `parseApiError` utility fonksiyonu kullanılmalıdır.
  - `codebase-memory-mcp` üzerinde kod grafiği ve ADR güncel tutulmalıdır.
- **Gelecek İşlemler İçin Not:** Her işlem sonrası bu dosya (`docs/LEARNINGS.md`) güncellenmeli ve mimari değişiklikler `docs/ADR.md` ile senkronize edilmelidir.

---

### 2026-08-23 - `codebase-memory-mcp` Graf & İndeks Dinamikleri
- **Öğrenilen / Karşılaşılan Durum:** Proje boyutu büyüdükçe (10,000+ node) kod grafiği aramalarında (`search_graph`, `get_architecture`) fan-in analizi mimari dar boğazları ve en çok kullanılan bileşenleri (`useLocalization`, `parseApiError`, `Drawer`) hızlıca tespit etmektedir.
- **Kritik Detay / Çözüm:** Arka plandaki açık veritabanı kilitleri (`.db-shm`, `.db-wal`), MCP sunucu süreçleri sonlandırılmadan silinemez. İndeks temizleme gerektiğinde süreç yönetimi `delete_project` öncesi kontrol edilmelidir.
- **Gelecek İşlemler İçin Not:** Kod keşfi yaparken geleneksel grep aramalarından önce `codebase-memory-mcp` araçlarını (`search_graph`, `trace_path`, `get_code_snippet`) tercih et.

---

### 2026-08-11 - Kimlik Doğrulama & Dev Ortamı Proxy Yapısı (FED-160 & FED-163)
- **Öğrenilen / Karşılaşılan Durum:** React uygulaması production'da backend (`/app`) üzerinden sunulduğu için API istekleri göreli yollarla (`/api`) yapılır. Dev ortamında ise Vite proxy'si HTTPS sertifikası ile `https://localhost:44361`'e yönlendirir.
- **Kritik Detay / Çözüm:** `changeOrigin: false` yapılandırması sayesinde istemcinin `Host` başlığı korunur ve çok kiracılı (subdomain) çözümleme bozulmaz.
- **Gelecek İşlemler İçin Not:** Yeni servis eklenirken URL'lerin başına hardcoded backend host ekleme, `/api/...` şeklinde göreli servis path'leri kullan.

---

### 2026-10-10 - Rapor ve Günlük Operasyon Rotalarının Yönetim Grubuna Taşınması ve Rota Hiyerarşisi (FED-191)
- **Öğrenilen / Karşılaşılan Durum:**
  - `/daily-operations` sayfası dokunmatik operasyon kabuğu (`operational`) içerisinde yer alıyordu. Ancak iş günü başlatma/bitirme, gün sonu ve operasyonel mutabakatlar tablo/yönetim ağırlıklı işlemler olduğundan operasyonel hız odaklı dokunmatik kabukta kalabalık yaratıyordu.
  - Ayrıca `ROUTE_REGISTRY` içinde `/pos`'un `parentPath`'i `/reports` olarak kalmıştı; `/orders` başlığı liste yerine detay anahtarı (`OrderDetail`) kullanıyordu; `/orders/$id` üst yolu olarak `/orders` yerine `/pos`'u gösteriyordu; `/reports/cash-sessions` ise üst yol olarak `/reports` yerine `/pos`'a işaret ediyordu.
- **Kritik Detay / Çözüm:**
  - `getRouteWorkspaceGroup` ve `OPERATIONAL_ROUTES` içinden `/daily-operations` kaldırılarak varsayılan `management` grubuna geçirildi.
  - `NAVIGATION_MODULES` içindeki `pos-tables-module` altından `daily-operations` çıkarılıp `reports` modülü subItem'ları arasına taşındı.
  - `navigation.box.test.ts` içindeki `BOX_CRITICAL_PATHS` kuralı gözetilerek `/daily-operations`'ın şube kutusundaki görünürlüğü korundu (`availableInBox: false` eklenmedi).
  - `ROUTE_REGISTRY` üzerindeki tüm ebeveyn (`parentPath`), ebeveyn başlık ve başlık anahtarı (`titleKey`) tutarsızlıkları düzeltildi:
    - `/pos` -> `/home` (`OperationalHome`)
    - `/orders` -> `OrdersList` ("Siparişler & Geçmiş")
    - `/orders/$id` -> `/orders` (`OrdersList`)
    - `/daily-operations` -> `/reports` (`Reports`, `workspaceGroup: "management"`)
    - `/reports/cash-sessions` -> `/reports` (`Reports`)
  - `navigation.workspace.test.ts` güncellendi ve doğrulandı.
- **Gelecek İşlemler İçin Not:** Menü öğeleri taşınırken `navigation.box.test.ts` (`BOX_CRITICAL_PATHS` vs `CLOUD_ONLY_PATHS`) ve `navigation.admin.test.ts` testlerinin menü listesiyle sıkı bağlı olduğu unutulmamalıdır.


## Üst bar birleştirme: Operasyon ve Depo/Lojistik (HeaderUserMenu)
- `OperationalHeader` ve `LogisticsHeader` ortak `HeaderUserMenu` (Kilitle -> `sessionLockService.lock()` + `setSessionLocked(true)`, Kullanıcı Değiştir -> `/lock`, Çıkış -> `LogoutModal` + `logout()`) ve `OperationalConnectionBadge` kullanır.
- Bağlantı rozeti yalnızca ikon gösterir (Wifi/WifiOff + Server); durum `BranchConnectionContext`'ten gelir, `title` ile erişilebilirlik korunur.
- Operasyon üst barında sekme yoktur (FED-192); lojistik sekmeleri `logistics-tabs-nav` içinde kalır. Lojistik üst barından `LanguageSelector` ve eski `BranchConnectionBadge` kaldırıldı.
- Testlerde kilit/çıkış butonları menü kapalıyken DOM'da yoktur; önce `operational-user-chip` tıklanmalıdır.

### Grup geçişi ve ortak üst bar öğeleri
- Operasyon menüsü (`OperationalTabsNav`) `OPERATIONAL_LAUNCHER_TILES`'tan üretilir (Depo kutucuğu ve Paket Sipariş hariç; yalnız Masa, Hızlı Satış, Mutfak, Siparişler ve Kasa yer alır). `/home` hub'ında gösterilmez, telefonda gizlenir.
- Gruplar arası geçiş: Operasyon -> ilk görünür lojistik sekmesi (`useVisibleLogisticsTabs`), Lojistik -> ilk görünür operasyon sekmesi. Düğme sınıfı `operational-group-switch-btn` (eski testler `operational-switch-mode-btn`'in Operasyon üst barında olmamasını bekler).
- Tema (`ThemeToggle`), tam ekran (`FullscreenToggle`), kullanıcı menüsü ve bağlantı rozeti iki üst barda ortaktır; `/home`'a dönüş oku iki grupta da vardır (`operational-back-btn`).
- `OperationalHeader` testleri artık `usePermission` ve `ThemeContext` mock'u gerektirir.

---

### 2026-10-17 - Üst Menü Yapısal Düzenlemesi: Yönetim Paneli ve Ortak Operasyon/Depo Üst Menüsü
- **Öğrenilen / Karşılaşılan Durum:**
  - Yönetim paneli (`ManagementLayout`), `/home` ana ekranı, Operasyon (`operational`) ve Depo & Mal Kabul (`logistics`) ekranlarının üst menülerinde mükerrer/fazla öğeler ve yapısal farklılıklar bulunuyordu (`ManagementLayout` içinde POS Satış fırlatıcı ve bağlantı rozeti; `/home` üzerinde gereksiz grup geçiş butonu; Operasyon üst menüsünde Paket Sipariş sekmesi; Depo üst menüsünde farklı bileşen ağacı, Yönetim butonu ve fazladan Üretim/Tedarikçiler sekmeleri).
- **Kritik Detay / Çözüm:**
  - **1. Yönetim Paneli Üst Menüsü (`ManagementLayout.tsx`):** Yan menü (`Sidebar`) ile entegre yapısı korundu; üst bardan `POS Satış` (`management-launch-pos-btn`) ve `BranchConnectionBadge` kaldırıldı.
  - **2. Ortak POS & Depo/Mal Kabul Üst Menüsü (`OperationalHeader.tsx`, `OperationalTabs.tsx`, `LogisticsHeader.tsx`):**
    - `/home`, `operational` ve `logistics` ekranları tek bir ortak `OperationalHeader` bileşeni (`mode: 'home' | 'operational' | 'logistics'`) altında birleştirildi; `LogisticsHeader` doğrudan `<OperationalHeader mode="logistics" />` olarak delege edildi.
    - Ortak temel yapı (`/home`): Sol tarafta Logo + `GustoERP` başlığı + `OrganizationUnitSelector`; sağ tarafta `OperationalConnectionBadge`, `ThemeToggle`, `FullscreenToggle` ve `HeaderUserMenu`.
    - `/home` dışındaki tüm Operasyon ve Depo/Mal Kabul ekranlarında en solda `/home`'a dönen `operational-back-btn` yer alır.
    - **Operasyon grubu (`mode === 'operational'`):** Ortada 5 bağlantı (`Masa`, `Hızlı Satış`, `Mutfak`, `Siparişler`, `Kasa`), sağda `Depo & Lojistik` geçiş butonu (`operational-logistics-btn`).
    - **Depo & Mal Kabul grubu (`mode === 'logistics'`):** Ortada 6 bağlantı (`Mal Kabul Belgeleri`, `Satın Alma Siparişleri`, `Otomatik Sipariş Önerileri`, `Tedarikçiye İadeler`, `Stok Sayımı`, `Stok Transferleri`), sağda `Operasyon` geçiş butonu (`logistics-operations-btn`).
  - **3. Backend ABP Yetki Adı Uyumsuzluğu (`Procurement.GoodsReceipts.View`):** `navigation.ts` ve `OperationalTabs.tsx` içerisinde Mal Kabul Belgeleri için yanlışlıkla `"Warehouse.GoodsReceipts.View"` (backend'de karşılığı olmayan yetki) tanımlandığı tespit edildi. Backend `ProcurementPermissions.GoodsReceipts.View` (`"Procurement.GoodsReceipts.View"`), `InventoryPermissions.ProductionOrders.View` (`"Inventory.ProductionOrders.View"`) ve `InventoryPermissions.Suppliers.Default` (`"Inventory.Suppliers"`) ile birebir eşleştirilerek Mal Kabul Belgeleri sekmesinin gerçek oturumda gizlenmesi sorunu giderildi.
- **Gelecek İşlemler İçin Not:** Operasyon ve Depo/Mal Kabul üst barlarında ortak öğelere ekleme/değişiklik yapılırken yalnızca `OperationalHeader.tsx` güncellenmeli; grup bazlı sekmeler `OperationalTabs.tsx` içindeki `useVisibleOperationalTabs` ve `LOGISTICS_TABS` üzerinden yönetilmelidir.

