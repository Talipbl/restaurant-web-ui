# AI Agent Yönergeleri ve Proje Kılavuzu (AGENTS.md)

Bu dosya, **GustoERP Web UI** (`restaurant-web-ui`) projesinde görev alan tüm yapay zeka asistanları ve agent'lar için bağlayıcı kılavuzdur.

---

## 🚀 Temel İlkeler ve Kurallar

### 1. Her İşlem Sonrası Sürekli Öğrenim (Self-Learning)
- Yapılan her görev, hata çözümü, refactor veya özellik geliştirmeden sonra edinilen yeni teknik detaylar, backend kısıtları veya püf noktalar [`docs/LEARNINGS.md`](file:///c:/Users/Talip/source/repos/restaurant-web-ui/docs/LEARNINGS.md) dosyasına eklenmelidir.

### 2. Mimari Kararların Belgelenmesi (ADR)
- Projedeki katmanlaşma, auth mimarisi, veri akışları ve ortak bileşen desenlerine dair mimari kararlar [`docs/ADR.md`](file:///c:/Users/Talip/source/repos/restaurant-web-ui/docs/ADR.md) dosyasında tutulmalı ve `codebase-memory-mcp` ile senkronize edilmelidir.

### 3. Kod Keşfi: `codebase-memory-mcp` Önceliği
- Kod tabanında fonksiyon, servis, rota veya bileşen ararken ripgrep/grep yerine öncelikle `codebase-memory-mcp` araçları (`search_graph`, `trace_path`, `get_code_snippet`, `get_architecture`) kullanılmalıdır.

### 4. Git Commit Standartları
- Git commit mesajları daima **Conventional Commits** (`<type>(<scope>): <description>`) standardına uygun yazılmalıdır.
  - Türler: `feat`, `fix`, `refactor`, `docs`, `style`, `perf`, `test`, `build`, `ci`, `chore`.
  - Her zaman emir kipinde ve geniş zamanda (ör. `feat(pos): add partial payment drawer`, `fix(auth): handle 423 session lock`) yazılmalıdır.

### 5. UI ve Servis Katmanında Mock Veri Yasağı
- Arayüzde (`src/views/`), bileşenlerde (`src/components/`) veya API servislerinde (`src/api/services/`) **asla** mock veri, sahte veri listeleri veya API çağrısı başarısız olduğunda sahte veri dönen fallback mekanizmaları kullanılmayacaktır.
- Tüm veri akışı gerçek backend servisleri ve `apiClient` üzerinden yürütülmeli; olası hatalar `parseApiError` ile ele alınmalıdır.
- Mock veri kullanımı **yalnızca test dosyaları (`__tests__/`, `*.test.ts`, `*.test.tsx`) ve test fixture'ları** ile sınırlıdır.

---

## 🏛️ Mimari Özet
- **Framework & Stil:** React 19 + TypeScript 6 + Vite 8 + Vanilla CSS (Variables).
- **Auth:** BFF çerez tabanlı kimlik doğrulama (`withCredentials: true`, göreli `/api` yolları).
- **ABP Integration:** `AbpContext` üzerinden `usePermission`, `useLocalization` ve `X-OrganizationUnitId`.
- **Hata Yönetimi:** Tüm hatalar `parseApiError` (`src/utils/apiErrorHandler.ts`) ile ayrıştırılmalıdır.
- **UI Bileşenleri:** `DataTable`, `Drawer`, `PageHeader`, `Toast`, `ConfirmDialog`, `StatsGrid`.
