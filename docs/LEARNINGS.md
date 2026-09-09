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
