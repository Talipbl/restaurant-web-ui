# Mimari ve Kod Standartları Kuralları

## 1. Katmanlı Mimari ve Bağımlılık Kuralları
- **`src/views/` (Sayfalar):** Backend ile asla doğrudan ham HTTP çağrısı yapmaz. Tüm veri istekleri `src/api/services/` altındaki tipli servis fonksiyonları üzerinden yapılır.
- **`src/components/common/` (Ortak Bileşenler):** `DataTable`, `Drawer`, `PageHeader`, `Toast`, `ConfirmDialog`, `StatsGrid`, `StatCard` bileşenleri yeni ekranlar oluşturulurken tekrar tekrar kullanılmalıdır. Sıfırdan yeni tablo veya dialog yazmak yerine mevcut ortak bileşenler genişletilmelidir.
- **`src/context/` (Durum & ABP):** Yetki kontrolleri için `usePermission`, dil ve çeviriler için `useLocalization`, şube verisi için `useOrganizationUnit` kullanılmalıdır.

## 2. Kimlik Doğrulama ve BFF Standartları
- Kimlik doğrulama çerez tabanlıdır (`withCredentials: true`).
- Servis URL'lerinde asla sabit backend domain'i (`localhost:44361` vb.) hardcode edilmemeli, daima `/api/...` göreli yolları kullanılmalıdır.
- İstek başlıklarında organizasyon birimi (`X-OrganizationUnitId`) ve dil (`Accept-Language`) `apiClient` interceptor'ları tarafından otomatik eklenir.

## 3. Hata Yönetimi Standardı
- Tüm API hataları `src/utils/apiErrorHandler.ts` içerisindeki `parseApiError(error, fallbackMessage, t)` fonksiyonu ile yakalanmalıdır.
- Ham `error.message` kullanıcıya gösterilmemelidir. ABP backend validasyon hataları ve status kodları `parseApiError` üzerinden çözümlenmelidir.

## 4. Kod Keşfi ve Araç Önceliği
- Kod ve sembol ararken ripgrep/grep yerine öncelikle `codebase-memory-mcp` araçları (`search_graph`, `trace_path`, `get_code_snippet`, `get_architecture`) tercih edilmelidir.

## 5. Mock Veri Kullanım Kuralı (Mock Data Policy)
- **UI ve Servislerde Mock Veri Yasağı:** `src/views/`, `src/components/`, `src/api/services/` ve genel uygulama kodunda statik mock veri dizileri, sahte objeler veya backend hatası durumunda sahte veri dönen `try/catch` fallback yapıları kesinlikle yasaktır.
- **Yalnızca Test Kapsamı:** Mock veriler sadece birim ve entegrasyon testlerinde (`__tests__/`, `*.test.ts`, `*.test.tsx`) veya test fixture dosyalarında kullanılabilir.
