# AI Agent Yönergeleri ve Proje Kılavuzu (AGENTS.md)

Bu dosya, **GustoERP Web UI** (`restaurant-web-ui`) projesinde görev alan tüm yapay zeka asistanları ve agent'lar için bağlayıcı kılavuzdur. Ayrıntılı kurallar [`.agents/rules/`](.agents/rules/) altındadır; çelişki olursa bu dosya geçerlidir.

> **İletişim dili:** Kullanıcıya verilen tüm yanıtlar, özetler, sorular ve buton metinleri **Türkçe** olmalıdır. Kod, tanımlayıcılar ve commit mesajları İngilizce kalır (bkz. İlke 4); dokümanlar (`docs/`, README) Türkçe yazılır.

---

## ⚡ Hızlı Başlangıç (Her Görevde)

1. **Bağlamı topla:** Görevle ilgili FED/REST numarası veya konu başlığını [`docs/LEARNINGS.md`](docs/LEARNINGS.md) ve [`docs/ADR.md`](docs/ADR.md) içinde **ara** (dosyalar 400–500+ satır; tamamını değil ilgili bölümü oku).
2. **Kodu keşfet:** Önce `codebase-memory-mcp` (bkz. İlke 3), sonra hedefli `Read`.
3. **Değiştir:** Aşağıdaki mimari kurallara ve "Nereye Ne Konur" tablosuna uy.
4. **Doğrula:** `npm run typecheck && npm run lint && npm run test` (CI ile aynı sıra) — en azından değişen alanın testleri.
5. **Belgele:** LEARNINGS (her zaman) ve ADR (mimari karar varsa) güncelle, ardından Conventional Commit.

---

## 🚀 Temel İlkeler ve Kurallar

### 1. Her İşlem Sonrası Sürekli Öğrenim (Self-Learning)
- Yapılan her görev, hata çözümü, refactor veya özellik geliştirmeden sonra edinilen yeni teknik detaylar, backend kısıtları veya püf noktalar [`docs/LEARNINGS.md`](docs/LEARNINGS.md) dosyasına eklenmelidir.
- Yeni kayıt, dosyadaki **Kayıt Formatı**'na uygun olarak `## 📚 Öğrenim Kayıtları` başlığının **hemen altına** (en yeni en üstte) `### YYYY-MM-DD - Başlık (FED-xxx)` şeklinde eklenir. Dosya sonuna tarihsiz başlık eklenmez.
- Kayıt kısa ve tekrar kullanılabilir olmalı: "ne oldu / kök neden / kural". Kodda veya git geçmişinde zaten görünen ayrıntılar tekrarlanmaz.

### 2. Mimari Kararların Belgelenmesi (ADR)
- Katmanlaşma, auth mimarisi, veri akışları, rota/çalışma alanı yapısı ve ortak bileşen desenlerine dair kararlar [`docs/ADR.md`](docs/ADR.md) içinde `### 4.N. Başlık (FED-xxx - YYYY-MM-DD)` formatıyla, **bir sonraki boş numarayla** (mükerrer numara yok) eklenir ve `codebase-memory-mcp` `manage_adr` ile senkronize edilir.
- Mevcut bir kararı değiştiren iş, eski bölümü güncellemeli veya "yerini aldı: 4.N" notu düşmelidir; çelişen iki karar bırakılmaz.

### 3. Kod Keşfi: `codebase-memory-mcp` Önceliği
- Fonksiyon, servis, rota veya bileşen ararken grep yerine öncelikle `codebase-memory-mcp` araçları kullanılır: `search_graph`, `trace_path`, `get_code_snippet`, `get_architecture`, `search_code`.
- Proje indekslenmemişse veya indeks eskiyse önce `index_repository` / `detect_changes` çalıştırılır.
- Metin, JSON (locales), CSS ve config dosyalarında doğrudan Grep/Read serbesttir.
- **Büyük dosyalar** — tamamını okumak yerine sembol/aralık bazlı oku: `src/index.css` (~3.5k satır), `src/config/navigation.ts` (~1.6k), `src/router.tsx` (~1k), `src/locales/*.json` (~2.7k).

### 4. Git Commit ve Branch Standartları
- Commit mesajları **Conventional Commits** (`<type>(<scope>): <description>`) standardındadır.
  - Türler: `feat`, `fix`, `refactor`, `docs`, `style`, `perf`, `test`, `build`, `ci`, `chore`.
  - İngilizce, emir kipinde ve küçük harfle; iş numarası sonda parantez içinde: `fix(pos): unify catalog single source of truth (FED-202)`.
  - Yaygın scope'lar: `pos`, `kds`, `home`, `touch`, `logistics`, `auth`, `admin`, `host`, `inventory`, `layout`, `i18n`.
- Branch adı iş numarasıdır (`FED-208`) veya `fix/<kısa-açıklama>`; PR hedefi `main` (CI her PR'da ve `main` push'unda çalışır).
- `.env*` dosyaları repoda izlenir; içlerine gizli bilgi (secret/token) yazılmaz.

### 5. UI ve Servis Katmanında Mock Veri Yasağı
- Arayüzde (`src/views/`), bileşenlerde (`src/components/`) veya API servislerinde (`src/api/services/`) **asla** mock veri, sahte veri listeleri veya API çağrısı başarısız olduğunda sahte veri dönen fallback mekanizmaları kullanılmayacaktır.
- Backend'de karşılığı olmayan bir aksiyon/alan için UI üretilmez (ör. FED-199: yalnızca API destekli sipariş aksiyonları). Endpoint yoksa bunu kullanıcıya raporla, uydurma.
- Tüm veri akışı gerçek backend servisleri ve `apiClient` üzerinden yürütülmeli; olası hatalar `parseApiError` ile ele alınmalıdır.
- Mock veri kullanımı **yalnızca test dosyaları (`__tests__/`, `*.test.ts`, `*.test.tsx`) ve test fixture'ları** ile sınırlıdır; bu mock'lar da gerçek DTO şemasına uymalıdır (bkz. Test Kuralları).

---

## 🏛️ Mimari Özet

| Alan | Kullanılan |
|---|---|
| Çekirdek | React 19, TypeScript 6 (`verbatimModuleSyntax` → tip importları `import type`), Vite 8 (`base: '/app/'`) |
| Stil | **Tailwind CSS v4** (`@tailwindcss/vite`) + `src/index.css` içindeki CSS değişkenleri / tasarım token'ları (`--touch-*`, `--cat-*`), `cn()` (`src/lib/utils.ts`), koyu tema `dark:` sınıflarıyla |
| UI primitive | Radix UI + `src/components/ui/` (shadcn tarzı: `button`, `dialog`, `input`, `table`…) |
| Rota | TanStack Router (`src/router.tsx`, `beforeLoad` korumaları) + rota meta/menü kaydı `src/config/navigation.ts` |
| Sunucu verisi | Axios `apiClient` (`src/api/apiClient.ts`) + tipli servisler; TanStack Query (`src/api/queryClient.ts`) sınırlı kullanımda |
| Form | `react-hook-form` + `zod` (şemalar `src/schemas/`) |
| i18n | i18next, yerel JSON (`src/locales/{tr,en,ru}.json`), bileşende `useLocalization().l(key, 'Türkçe varsayılan')` |
| Auth | BFF çerez tabanlı (`withCredentials: true`, XSRF header, göreli `/api` yolları) |
| ABP | `AbpContext`: `usePermission` (`isGranted`/`can`), `useLocalization`; `X-OrganizationUnitId` ve `Accept-Language` interceptor ile otomatik |
| Hata | `parseApiError(error, fallback, l)` (`src/utils/apiErrorHandler.ts`) — ham `error.message` kullanıcıya gösterilmez |
| Test | Vitest + RTL + JSDOM (`src/test/setup.ts`), Playwright (`e2e/`) |
| Lint | Oxlint (`.oxlintrc.json`) |

### Çalışma Alanları (Workspace Groups)
`src/config/navigation.ts` → `WorkspaceGroup = 'operational' | 'logistics' | 'management' | 'common'` (bkz. ADR 4.11, 4.22, 4.25).
- **operational** (`OperationalLayout` + `OperationalHeader`): `/home`, `/pos`, `/tables`, `/kds`, `/orders`, `/cash-sessions` — dokunmatik, sidebar yok.
- **logistics** (`LogisticsLayout`, ortak `OperationalHeader`): mal kabul, satın alma, iade, sayım, transfer, öneriler — el terminali/barkod.
- **management** (`ManagementLayout` + `Sidebar`): dashboard, ürün, rapor, ayar, admin, host. `Shared.Workspaces.Management` izni gerekir (host kullanıcıları muaf).
- **common**: `/profile`, `/403`, `/lock`.
- Ortam: `VITE_APP_ENV` = `Box` (şube kutusu) | `Cloud`; kontrol `isBoxEnvironment()` (`src/config/env.ts`). Menü öğeleri `availableInBox`, `audience` (`host`/`tenant`/`both`) ile filtrelenir.

---

## 📁 Nereye Ne Konur

| İhtiyaç | Konum / Kural |
|---|---|
| Yeni endpoint | `src/api/services/<domain>/<ad>Service.ts` — DTO arayüzleri + `const xService = { async ... }` nesnesi, `apiClient` ile göreli yol (`/shared/...`). `src/api/services/index.ts`'e export ekle. Sabit domain/port yazma. |
| Yeni sayfa | `src/views/<domain>/XView.tsx`; sayfaya özel parçalar `src/views/<domain>/components/`. |
| Ortak bileşen | Önce `src/components/common/index.ts` içindekileri kullan/genişlet: `DataTable`, `Drawer`, `Modal`, `ConfirmDialog`, `PageHeader`, `StatsCard`, `Toast`, `FilterBar`, `Pagination`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `PermissionGate`, `TouchNumpad`… Sıfırdan tablo/dialog yazma. |
| Dokunmatik bileşen | `src/components/touch/` (`TouchButton`, `TouchTile`, `BottomSheet`, `QuantityStepper`, `CategoryRail`). |
| Kabuk/üst bar | `src/components/layout/`. |
| Yetki kontrolü | `usePermission().isGranted('X.Y')` veya `<PermissionGate>`; izin sabitleri `src/config/navigation.ts` / `src/lib/permissions.ts`. |
| Form doğrulama | `src/schemas/` altında zod şeması. |
| Global client state | `src/state/` (küçük store'lar). |

### Yeni Sayfa / Rota Ekleme Kontrol Listesi
1. View bileşeni (`src/views/...`).
2. `src/router.tsx` içinde rota + doğru layout'un altına yerleştirme + gerekiyorsa `beforeLoad` koruması.
3. `src/config/navigation.ts`: `ROUTE_REGISTRY` (titleKey, parentPath, `workspaceGroup`, izin), gerekiyorsa `NAVIGATION_MODULES` ve `OPERATIONAL_ROUTES` / `LOGISTICS_ROUTES` / `COMMON_ROUTES` / `OFFLINE_FULL_CAPABILITY_ROUTES` kümeleri.
4. Yeni çeviri anahtarları **üç dile birden**: `tr.json`, `en.json`, `ru.json` (anahtarlar düz, `keySeparator: false`).
5. Rota/izin testleri: `src/__tests__/router.*.test.ts(x)`, `src/__tests__/touch/RolePermissionMatrix.test.tsx`.

---

## 🖐️ Dokunmatik ve Görsel Kurallar (operational / logistics)
Ayrıntı: ADR 4.12, 4.17, 4.24.
- Min. dokunma hedefi **48px** (`--touch-min`, ör. `min-h-[48px]`/`h-12`); birincil aksiyonlar **64px** (`--touch-primary`).
- Kritik bilgi/aksiyon hover, tooltip (`title=`), sağ tık veya yalnızca swipe arkasına gizlenmez; hover stilleri `@media (hover: hover)` içinde.
- Sabit hex renk ve inline `style={{}}` yasak; token'lar ve Tailwind semantic sınıfları (+ `dark:` karşılığı) kullanılır.
- Sayfa kapsayıcıları: `.operational-page-container`, `.pos-terminal-container`, `.kds-view-container`.
- Kırılımlar: telefon `< 600px`, tablet `600–1023px`, terminal `≥ 1024px`; 375px'te yatay taşma olmamalı.
- `index.css`'teki geniş/`!important` seçicilere dikkat: yeni sınıfları ezebilir (bkz. ADR 4.17).

---

## 🧪 Test Kuralları
- Komutlar: `npm run typecheck` (`tsc -b`, testler dahil), `npm run lint`, `npm run test` (= `tsc -b && vitest run`), tek dosya: `npx vitest run <yol>`, e2e: `npm run test:e2e`.
- Testler kaynağın yanındaki `__tests__/` klasörüne konur.
- API mock'ları gerçek DTO'ya uymalı: `src/__tests__/utils/apiMockValidator.ts` (`validateMockAgainstSchema`); backend'in dönmediği alan eklenmez.
- Dokunmatik boyut kontrolleri için `src/__tests__/touch/touchTestUtils.ts`; gerçek piksel/taşma kontrolü Playwright'ta (`mobile-375`, `tablet-800`, `terminal-1280`).
- Davranış değiştiren her düzeltmeye regresyon testi eklenir; mevcut testler "geçsin diye" gevşetilmez.

---

## 🖥️ Ortam ve Çalıştırma Notları
- Platform Windows; komutlar PowerShell veya Git Bash ile uyumlu olmalı.
- Dev server: `.claude/launch.json` → `dev` (`npm run dev`, port 5173, `/app/`). HTTPS sertifikası kardeş `../restaurant-web/etc/dev-cert/` klasöründen gelir, backend `https://localhost:44361` üzerinde koşmalıdır; kiracı testi `https://{kiracı}.localhost:5173/app/`.
- Backend/sertifika yoksa çerez auth çalışmaz: tarayıcı doğrulaması yapılamıyorsa bunu açıkça belirt, birim testleri ve `tsc -b` ile doğrula. Gerçek kullanıcı parolası girilmez.
- Backend kaynak kodu kardeş `../restaurant-web` reposundadır; DTO/endpoint doğrulaması gerekiyorsa oradan okunabilir (değiştirilmez).

---

## ✅ Bitirme Kontrol Listesi (Definition of Done)
- [ ] `npm run typecheck`, `npm run lint`, ilgili `vitest` testleri yeşil (çalıştırılamadıysa nedeni raporlandı).
- [ ] Mock veri / sahte fallback yok; hatalar `parseApiError` ile.
- [ ] Yeni metinler `l(key, default)` ile ve üç locale dosyasında.
- [ ] Dokunmatik ekranlarda 48px, token ve koyu tema kurallarına uyuldu.
- [ ] `docs/LEARNINGS.md` güncellendi; mimari karar varsa `docs/ADR.md` + `manage_adr`.
- [ ] Conventional Commit mesajı hazır (commit/push yalnızca kullanıcı isterse).
