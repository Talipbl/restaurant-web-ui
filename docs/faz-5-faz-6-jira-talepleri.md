# Faz 5 ve Faz 6 — Jira Talepleri

> Kaynak: Jira kayıtları, 18 Ağustos 2026.

## Faz 5 — Raporlama

### FED-78 — İndirim–marj raporunu uygula

Durum: To Do

#### Amaç ve UI

İndirimlerin gelir ve marj etkisini backend'in sağladığı kesin raporla göstermek.

- Filtre barı: zorunlu başlangıç/bitiş tarihi, yetkiye göre isteğe bağlı şube.
- KPI kartları: GrossRevenue, TotalDiscountAmount, NetRevenueAfterDiscount, NetRevenueExcludingTax, TotalCost.
- Karşılaştırma: MarginBeforeDiscount/Percentage ve MarginAfterDiscount/Percentage.
- Alt özet: OrderCount, LineCount.
- Negatif marj, sıfır kayıt, loading, error ve yetkisiz durumları ayrı gösterilir.

#### API, yetki ve kurallar

- GET `/api/order/orders/discount-margin-report?fromDate&toDate&organizationUnitId?`
- `DiscountMarginReportDto`.
- `Order.Orders.ViewDiscountMarginReport`.
- Desteklenmeyen ürün, varyant, kanal parametreleri isteğe eklenmez.
- Tarih/saat dilimi rapor başlığında gösterilir.
- İstemci siparişleri indirip marj hesaplamaz.
- Export endpoint'i olmadığından export bu Story'nin Done kapsamına dahil değildir.

#### Kabul kriterleri

- Tarih ve şube değişiminde sorgu doğru parametrelerle yenilenir.
- Para/yüzde formatları sistem ayarına uyar.
- İndirim öncesi ve sonrası marj görsel olarak karşılaştırılabilir, yalnız renkle anlatılmaz.
- Yetkisiz kullanıcı rota ve menüden erişemez.

### FED-59 — Stok, maliyet, fire ve reçete kârlılık raporları

Durum: To Do

#### Kapsam ve akış

Kritik stok, stok hareketi, son kullanma, fire, gerçek/teorik maliyet ve reçete marjı görünümü.

Rapor türü seçimi → filtreler → özet uyarı kartları → tablo/grafik → malzeme veya ürün detayına geçiş.

#### API, modeller ve kabul kriterleri

- `InventoryReportFilterDto`, `StockRiskDto`, `WasteReportRowDto`, `RecipeCostReportDto`, `ProfitabilityReportDto`.
- Maliyet verisi kaynak/tarih bağlamını gösterir.
- Negatif ve kritik eşik durumları ayırt edilir.
- Yetkisiz kullanıcı maliyet tutarlarını göremez.

#### Backend dönüşümü — 17 Ağustos 2026

- Kârlılık metrikleri: GrossRevenue, TotalDiscountAmount, NetRevenueAfterDiscount, TotalCost, NetRevenueExcludingTax, MarginBeforeDiscount, MarginAfterDiscount ve ilgili yüzdeler.
- İndirimli gelir ile KDV hariç gelir birbirinden ayrı gösterilir.
- Şube/tarih filtresi backend sorgusuyla uygulanır; varyant ve kampanya detay kırılımları için desteklenmeyen alanlar bağımlılık olarak kaydedilir.
- Marj eşiklerinde negatif değerler ve sıfır gelir durumları açık boş/hata durumuyla ele alınır.

### FED-58 — Satış, ürün, kategori ve servis türü raporları

Durum: To Do

#### Kapsam ve akış

Ciro, adet, indirim/iptal, ürün-kategori performansı ve salon/gel-al/paket kırılımını liste ve grafik olarak sunmak.

Tarih/şube/servis filtresi → özet → sıralanabilir sayfalı tablo → detay/drill-down.

#### API, modeller ve kabul kriterleri

- `SalesReportFilterDto`, `SalesSummaryDto`, `ProductSalesRowDto`, `CategorySalesRowDto`, `ServiceTypeSalesDto`; GET rapor endpoint'leri.
- Filtre ve sıralama URL/ekran durumunda korunur.
- Tutarlar para birimiyle, adetler uygun birimle biçimlenir.
- Sayfalama ve CSV/XLSX dışa aktarma rapor kapsamını korur.

#### Backend dönüşümü — 17 Ağustos 2026

- Satış raporu boyutları: `SalesChannel`, ürün varyantı, kampanya, indirim ve KDV.
- Ürün ile varyant ayrı kolon/filtre olmalıdır; varyant kimliği ürün kimliği olarak kullanılmamalıdır.
- Backend'de bu kırılımları sağlayan genel satış aggregate endpoint'i doğrulanmadan sahte istemci toplaması yapılmaz; eksik endpoint bağımlılık olarak işaretlenir.
- Büyük veri setlerinde sipariş satırlarını istemcide indirip toplamak kabul edilmez.

### FED-60 — Rapor filtreleri, dışa aktarma ve durum deneyimi

Durum: To Do

#### Kapsam ve akış

Tüm Release 6 raporlarında ortak filtre çubuğu, kaydedilebilir görünüm, dışa aktarma ve tutarlı durum bileşenleri.

Filtre değiştir → uygula/sıfırla → veri → dışa aktar; uzun sorguda iptal edilebilir yüklenme durumu.

#### API, modeller ve kabul kriterleri

- `ReportFilterDto`, `PagedResultDto<T>`, `ExportReportRequestDto`, `ExportJobDto`.
- Geçersiz tarih aralığı istek gönderilmeden engellenir.
- Dışa aktarma aktif filtreyi kullanır.
- Hata tekrar deneme ve erişilebilir mesaj içerir.

#### Backend dönüşümü — 17 Ağustos 2026

- Mevcut indirim–marj raporu filtreleri: `fromDate`, `toDate`, isteğe bağlı `organizationUnitId`.
- UI filtresi API'nin desteklemediği ürün/varyant/kanal parametrelerini isteğe eklemez.
- CSV/XLSX/PDF export endpoint'leri mevcut değilse export aksiyonu üretime hazır kabul edilmez; backend bağımlılığı ayrı gösterilir.
- Tarih aralığı, saat dilimi ve şube bağlamı rapor başlığında görünür.

Çıktı: İndirim ve kampanyaların gelir/marj etkisini gösteren raporlama katmanı.

---

## Faz 6 — Kalite ve yayına hazırlık

### FED-64 — Kritik restoran akışları için E2E test matrisi

Durum: To Do

#### Kapsam ve kabul kriterleri

POS sipariş oluşturma, açık sipariş seçimi, servis türü/masa değişimi, ödeme, stok ve üretim akışları için E2E kapsama matrisi.

- Salon, gel-al ve paket senaryoları kapsanır.
- Servis türü değişimi onay/red ve masa işgal/serbest bırakma sonuçları doğrulanır.
- Başarısız API çağrısında kullanıcı verisi ve hata davranışı test edilir.

#### Backend dönüşümü — 17 Ağustos 2026

1. Ürün + varsayılan varyant oluşturma; ikinci varyant ekleme ve son varyantı silme engeli.
2. Şube/kanal fiyatı, menü zamanı ve modifier seçimiyle POS satırı ekleme.
3. Zorunlu modifier, pasif opsiyon ve aktif menü dışı ürün hata akışları.
4. Composite ürün bileşeni ve doğrudan teslim.
5. Kampanyanın en iyi tek indirim kuralı; void/ikram/zayi sonrası yeniden hesaplama.
6. Ödeme öncesi manuel indirim ve ödeme sonrası indirim kilidi.
7. Reçete çıktı varyantı, maliyet senkronu ve ürün alerjen özeti.

Tüm fiyat/vergi/indirim doğrulamaları server yanıtına göre yapılmalıdır.

### FED-65 — Responsive, erişilebilirlik ve klavye/POS kullanım kabulü

Durum: To Do

#### Kapsam ve kabul kriterleri

Tablet, masaüstü ve dar görünümde POS; sağ kategori çekmecesi, dokunmatik hedefler, odak sırası ve klavye kullanımı.

- Kategori çekmecesi dar görünümde kapalı başlar ve aç/kapa çalışır.
- Açık sipariş şeridi yatay kaydırılabilir ve seçili siparişi belirgin gösterir.
- Klavye odağı, aria etiketleri ve kontrast kabulden geçer.

#### Backend dönüşümü — 17 Ağustos 2026

- POS üç kolon düzeni tablet ve masaüstünde; kategori drawer'ı breakpoint'e göre otomatik gizlenme/açılma davranışıyla test edilir.
- Varyant ve modifier seçim yüzeyleri klavye, dokunmatik ve ekran okuyucu ile kullanılabilir olmalıdır.
- KDS kartlarında uzun modifier listesi, büyük yazı ve yüksek kontrast doğrulanır.
- Geniş adisyon penceresinde satır aksiyonları küçük ekranlarda taşma yaratmadan drawer/full-screen düzenine dönüşür.
- Para, yüzde, KDV ve indirim değerleri yalnız renkle anlatılmaz.

### FED-66 — Performans, API hata deneyimi ve release smoke testleri

Durum: To Do

#### Kapsam ve kabul kriterleri

Uzun ürün/sipariş listelerinde performans, rapor yüklenmesi, hata kataloğu ve Release 6 smoke testleri.

- Arama/debounce ve sayfalama gereksiz istek üretmez.
- Rapor, ayar ve POS hata durumları tutarlı tekrar deneme sunar.
- Release smoke listesi staging ortamında tamamlanır.

#### Backend dönüşümü — 17 Ağustos 2026

- Backend hata kodları için merkezi kullanıcı mesajları: aktif menü uygunluğu, modifier zorunluluğu/tekli seçim/aktiflik/ürün ilişkisi, varyant silme, kombo döngüsü/derinliği, ödeme sonrası indirim.
- Fiyat, kampanya ve vergi yeniden hesaplamasında istemci cache'i server snapshot'ıyla uzlaştırılır.
- POS kritik isteklerinde tekrar deneme çift satır/çift ödeme üretmemelidir.
- Yeni katalog listeleri için lazy loading/cache invalidation ve KDS/POS smoke testleri eklenir.
- Kanal bazlı efektif fiyat endpoint bağımlılığı gözlemlenebilir uyarı olarak izlenir.

### FED-67 — Şube ve rol bağlamı ile veri güvenliği kabul testleri

Durum: To Do

#### Kapsam ve kabul kriterleri

Şube değiştirme, maliyet görünürlüğü, ayar yazma ve rapor veri kapsamı için yetki kabulü.

- Şube değişimi eski veriyi göstermeden güvenli yenileme yapar.
- Maliyet/ayar yetkileri UI ve API tarafında tutarlıdır.
- Denetim kaydı hassas alanları maskeler.

#### Backend dönüşümü — 17 Ağustos 2026

- Şube izolasyonu varyant kullanılabilirliği, varyant fiyatı, modifier branch-setting, menü ve kampanya kapsamlarında test edilir.
- Rol testleri: `Order.Orders.ApplyDiscount`, `Order.Orders.ViewDiscountMarginReport`, `Inventory.Allergens.View`, `Inventory.Allergens.ManageManualOverride`.
- Satış kanalı istemci tarafından sipariş açıldıktan sonra değiştirilemez; manipüle edilen istek reddi doğrulanır.
- Fiyat/indirim/KDV istemci tarafından değiştirilemez; server tarafından dondurulan OrderLine değerleri esas alınır.
- Tenant/organization-unit kimlikleri URL veya request body manipülasyonuyla başka kapsama erişim sağlamamalıdır.

Çıktı: Tablet ve restoran operasyonuna uygun, yetki ve tenant izolasyonu doğrulanmış sürüm.
