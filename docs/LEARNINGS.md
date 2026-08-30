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
