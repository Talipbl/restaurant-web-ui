# Faz 4 — POS ve Sipariş Operasyonu Jira Talepleri

> Kaynak: Jira kayıtları, 18 Ağustos 2026.

## Ön koşul

POS başlamadan önce kanal bazlı efektif fiyat backend bağımlılığı çözülmeli veya ürün grid fiyatının kesin olmadığı kabul edilmelidir. `available-products` çağrısı satış kanalına göre efektif fiyat döndürmediği için kaynak gerçek, sepete eklendikten sonraki `OrderLine` server fiyatıdır.

### FED-76 — POS varyant–modifier seçim motorunu uygula

Durum: To Do

#### Amaç ve akış

Hızlı satış POS'ta yeni order sözleşmesiyle satış kanalı, varyant ve modifier seçerek güvenli satır eklemek.

1. Sipariş açılırken ServiceType, gerekiyorsa TableId ve zorunlu SalesChannel seçilir. Kanal oluşturma sonrası salt okunurdur.
2. Orta ürün grid'inde tek varyant doğrudan; çok varyant kompakt seçim yüzeyi açar.
3. Ürüne bağlı modifier grupları sıralı gösterilir; zorunlu grup tamamlanmadan “Sepete ekle” aktif olmaz.
4. Single grup radio, Multi grup checkbox; şubede kapalı opsiyon disabled/açıklamalıdır.
5. Sepet satırı server'ın döndürdüğü fiyat, varyant, modifier snapshot ve ek ücreti gösterir.

#### API ve kurallar

- POST `/api/order/orders`: ServiceType, TableId?, SalesChannel.
- POST order line endpoint'i: `ProductVariantId`, `Quantity`, `SelectedModifierOptionIds`.
- GET `/api/products/{id}/modifier-groups-for-branch?organizationUnitId=...`
- `OrderLineDto.SelectedModifiers`, `ModifierChargeAmount`.
- İstemci `UnitPrice` göndermez.
- Gerekli modifier, single-select, ürün ilişkisi, aktiflik ve şube kullanılabilirliği backend tarafından doğrulanır.
- Açık siparişte servis/masa değişimi mevcut FED-33 onay akışıyla yapılır; SalesChannel değiştirilemez.

#### Kabul kriterleri

- Yeni DTO dışında eski productId/unitPrice isteği kalmaz.
- Hata kodları doğru grup/opsiyon bağlamında gösterilir.
- Double click/retry aynı satırı iki kez üretmez.
- Masaüstü/tablet üç kolon ve kategori drawer davranışı korunur.

### FED-33 — Sipariş oluşturma / hızlı satış POS

Durum: In Progress

#### Kapsam ve UI/UX

Yoğun kullanım için hızlı satış POS: salon, gel-al ve paket siparişinin açık sipariş yönetimi, ürün seçimi, sepet ve mutfağa gönderim akışı.

- Üstte yatay açık sipariş şeridi: sipariş no, tutar ve bağlam; seçilen sipariş sepeti günceller. Yeni sipariş ayrı aksiyondur.
- Sol panel: güncel sepet, servis türü (Salon/Gel-Al/Paket), masa seçimi ve sipariş aksiyonları.
- Orta panel: büyük dokunmatik ürün kartları, ürün arama ve yenileme.
- Sağ kategori çekmecesi: geniş ekranda açık başlar; dar görünümde gizlenir. **Kategoriler** düğmesiyle açılır ve seçim sonrası dar görünümde kapanır.
- Servis türü değişikliği veya açık sipariş için yeni masa seçimi etkiyi açıklayan onay diyaloğu olmadan uygulanmaz.
- Sipariş/adisyon alanı masaüstü ve tablet yatay kullanımında geniş olmalıdır.
- Satır bazlı aksiyonlar: Teslim et, İkram, Zayi, İptal. Kritik işlemler neden/not ve onay gerektirir.

#### Kullanıcı akışı

Kullanıcı açık siparişi seçer veya taslak açar → Salon için masa seçer; gel-al/pakette masa temizlenir → kategori ya da arama ile ürün ekler → servis/masa değişiminde onay verir → yalnız yeni ve mutfak gerektiren satırları mutfağa gönderir.

#### Endpoint ve modeller

- `GET /api/order/orders`, `GET /api/order/tables`
- `POST /api/order/orders`, `POST /api/order/orders/{id}/lines`, `DELETE /api/order/orders/{id}/lines/{lineId}`
- `PUT /api/order/orders/{id}/service-context` — `UpdateOrderServiceContextDto { serviceType, tableId? }`
- `POST /api/order/orders/{id}/lines/fire`
- Ürün/kategori lookup endpoint'leri
- `CreateOrderDto`, `AddOrderLineDto`, `OrderDto`, `OrderLineDto`, `ServiceType`, `TableDto`, `OrderLineStatus`, `WasteReason`.

#### Sınırlar ve kabul kriterleri

- Salon siparişinde masa zorunlu; gel-al/pakette masa gönderilemez.
- Kapalı/iptal siparişin servis bağlamı değiştirilemez.
- Hedef masa önce işgal edilir; önceki masa yalnız başarılı bağlam değişiminde serbest bırakılır.
- Miktar > 0, fiyat ≥ 0; satışa kapalı ürün eklenemez.
- Mutfak gönderimi yalnız `New` satırlar içindir; başarısız istekte sepet korunur.
- 1280px altında kategori çekmecesi kapalı başlar; dar görünümde kategori seçimi çekmeceyi kapatır.
- Açık sipariş doğru sepet/servis türü/masa bağlamını gösterir.
- Servis/masa API güncellemesi onaydan önce yapılmaz; başarıda sipariş ve masa doluluk verisi yenilenir.
- Dokunmatik ekranda en fazla üç etkileşimle ürün eklenir.
- Teslim, ikram, zayi ve iptal yalnız geçerli satır durumunda görünür; başarısız işlem satırı değiştirmez.

#### Backend dönüşümü — 17 Ağustos 2026

- Sipariş oluşturma: `ServiceType`, isteğe bağlı `TableId`, zorunlu `SalesChannel`; kanal sipariş açıldıktan sonra değiştirilemez.
- Sepete ekleme: `ProductVariantId`, `Quantity`, `SelectedModifierOptionIds`; `UnitPrice` gönderilmez, backend fiyatı çözüp dondurur.
- Tek varyant doğrudan, çok varyant kompakt seçiciden eklenir; zorunlu modifier tamamlanmadan satır eklenmez.
- Sepet satırı varyant adı, modifier'lar, modifier ek ücreti, kampanya/indirim, KDV ve backend fiyatını gösterir.
- `ProductNotAvailableOnActiveMenu`, `RequiredModifierGroupNotSelected`, `MultipleOptionsSelectedForSingleSelectGroup`, `ModifierOptionInactive`, `ModifierOptionNotApplicableToProduct` kullanıcı diline çevrilir.

### FED-34 — Sipariş detay

Durum: In Progress

#### Kapsam ve UI

Siparişin operasyonel detay ekranı: servis bağlamı, masa hareketi, satır durumları, tutar, ödeme özeti ve salt-okunur geçmiş inceleme.

- Başlık: sipariş no, durum rozeti, servis türü, masa, açık kalma süresi ve ana aksiyonlar.
- Kayıtlı servis bağlamı değişikliğinde önceki/yeni servis türü ve masa denetim alanında görünür.
- Satırlar: Yeni, Mutfakta, Hazır, Teslim edildi, İkram/Zayi/İptal grupları.
- Sağ özet: ara toplam, indirim/vergi-servis, ödemeler, kalan tutar ve kapama uygunluğu.
- Geçmiş/kapalı siparişte operasyon aksiyonları salt-okunurdur.

#### API, sınırlar ve kabul kriterleri

- `GET /api/order/orders/{id}`, `GET /api/order/orders`, `PUT /api/order/orders/{id}/service-context`; satır/mutfak/ödeme endpoint'leri.
- `OrderDto`, `OrderLineDto`, `PaymentDto`, `GetOrderListDto`, `UpdateOrderServiceContextDto`, `TableDto`.
- Servis türü ve masa güncel order yanıtından gösterilir; satırlar anlaşılır gruplanır ve yalnız geçerli aksiyonlar görünür.
- Kapalı/iptal siparişte servis/masa değişmez; kalan ödeme ve kapama uygunluğu API yanıtından hesaplanır.
- Satır yalnız `New` durumunda çıkarılabilir/void edilebilir.

#### Backend dönüşümü — 17 Ağustos 2026

- Adisyon satır modeli: `ProductVariantId`, `SelectedModifiers`, `ModifierChargeAmount`, `DiscountAmount`, `CampaignId`, `TaxRate`, `TaxAmount`, `UnitCost?`.
- Üst toplam brüt, modifier farkı, kampanya indirimi, manuel indirim, KDV ve net toplamı ayrı gösterir.
- Kampanya etiketi satır üzerinde gösterilir; indirimli/eski fiyat görsel hiyerarşisi korunur.
- Satır aksiyonları yalnız backend durumunun izin verdiği durumda etkinleşir; tamamlanan/iptal satırlar salt okunur kalır.
- Yenileme sonrası server snapshot'ı kaynak gerçektir; istemci lokal fiyat/indirim hesaplamaz.

### FED-35 — Mutfak akışı / KDS

Durum: In Progress

#### Kapsam ve UI

Mutfakta sürekli açık kalacak dokunmatik öncelikli KDS ekranı: mutfağa gönderilmiş satırları hazırlama ve hazır durumuna alma.

- Tam ekran yüksek kontrastlı kanban: Mutfakta ve Hazır kolonları; kartlar sipariş/masa bağlamında gruplanır.
- Kart: sipariş no, masa veya servis türü, sipariş yaşı, ürün satırları, miktar ve büyük Hazır aksiyonu.
- Üst alan: şube, saat, yenileme durumu, sesli/yeni iş bildirimi ve Hazır filtreleme.
- Yaşlanan kartlar renk + süre metniyle vurgulanır; sıralama FiredAt zamanına göre sabittir.
- Kiosk kullanımında küçük ikon/gizli menü kullanılmaz.

#### API, bağımlılıklar ve kabul kriterleri

- Kaynak: `GET /api/order/orders?status=Preparing` ve sipariş detayları; aksiyon: `POST /api/order/orders/{id}/lines/ready`.
- `OrderDto`, `OrderLineDto`, `OrderLineIdsDto`.
- KDS yalnız InKitchen satırları gösterir; Hazır aksiyonu yalnız bu satırlara uygulanır.
- İlk sürümde KDS'ye özel kuyruk, ürün/masa adı ve gerçek-zamanlı akış olmadığı için 5–10 sn kontrollü polling ve ürün kataloğu eşlemesi gerekir.
- Yüksek hacimde satır bazlı KDS endpoint'i ve SignalR/WebSocket gerekir.
- Gönderilmiş satırlar polling aralığında görünür, Hazır aksiyonu kartı doğru kolona taşır, ağ hatasında eski kuyruk güncelmiş gibi gösterilmez, kontrast/dokunmatik hedefler uygundur.

#### Backend dönüşümü — 17 Ağustos 2026

- KDS kart başlığı gerektiğinde “Ürün - Varyant” kullanır.
- Modifier'lar ürün adının altında yüksek okunabilirlikte üretim talimatı olarak listelenir; fiyat KDS'de gösterilmez.
- Modifier değişikliği donmuş sipariş satırı snapshot'ından okunur; master adları geçmiş kaydı değiştirmez.
- Uzun modifier listeleri özet/expand davranışıyla gösterilir; kritik çıkarma/ekleme talimatları kesilmez.

### FED-36 — Mutfaksız ürün akışı / doğrudan teslim

Durum: In Progress

#### Kapsam, API ve kurallar

Mutfak hazırlığı gerektirmeyen ürünlerin hızlı, kontrollü teslimi.

- POS sepetinde ve sipariş detayında Doğrudan teslim yalnız uygun satırlar seçildiğinde görünür; satırın mutfağa gitmeden Teslim Edildi olacağı belirtilir.
- Akış: satırlar seçilir → onay → Delivered → sipariş özeti yenilenir. Mutfak gerektiren seçim mutfağa gönderim akışına yönlendirilir.
- POST `/api/order/orders/{id}/lines/deliver-directly`; `OrderLineIdsDto`, `OrderDto`.
- Yalnız New ve reçete-stok modunda olmayan ürünler seçilebilir; mutfak gerektiren ürün gönderilmez; başarıdan sonra tekrar teslim edilemez.

#### Backend dönüşümü — 17 Ağustos 2026

- Doğrudan teslim kararı ürün değil `ProductVariant.StockMode` üzerinden verilir.
- Recipe mutfağa gönderilir; DirectStockLink ve None doğrudan teslim edilebilir. Composite doğrudan teslim endpoint'ini kullanabilir; stok tüketimini backend bileşen çözümleyicisi yapar.
- UI stok tüketimini tahmin etmez; backend yanıtındaki satır durumunu gösterir.
- Hata halinde satır eski durumunda kalır ve tekrar deneme sunulur.

### FED-37 — İkram/zayi ve iptal

Durum: In Progress

#### Kapsam, UI ve API

Sipariş satırı iptali, ikram ve zayi işlemlerinin izlenebilir, yetkili akışı.

- Void: mutfağa gönderilmemiş New satır için kısa onay.
- İkram: gönderilmiş/teslim edilmiş satırda onay.
- Zayi: neden seçici ve not içeren sağ drawer; stok/maliyet etkisi uyarısı.
- Tüm siparişi iptal: gönderilmiş satır varsa zayi nedeni zorunlu kritik onay drawer'ı.
- POST `/api/order/orders/{id}/lines/{lineId}/void|comp|waste`; POST `/api/order/orders/{id}/cancel`.
- `WasteOrderLineDto`, `CancelOrderDto`, `WasteReason`.

#### Kabul kriterleri ve backend dönüşümü — 17 Ağustos 2026

- Void yalnız New satırda; ikram/zayi yalnız mutfağa gönderilmiş satırlarda uygulanır; zayi nedeni zorunludur.
- Sipariş iptalinde gönderilmiş satırlar zayi, diğer New satırlar void olur; UI etki özetini onay öncesi gösterir.
- Zayi nedenleri enum'a birebir taşınır: Dropped=1, WrongOrder=2, CustomerReturn=3, CookingError=4, ExpiredOrSpoiled=5, Other=6.
- Other seçildiğinde açıklama zorunlu, diğer nedenlerde isteğe bağlıdır. Eski Expired/Damaged/Spilled/IncorrectPreparation değerleri API isteğinde kullanılmaz.
- Teslim, ikram, zayi ve iptalde satır miktarı/durumu, stok ve adisyon etkisi onayda özetlenir; işlem sonrası backend kampanya/indirim toplamını yeniden hesaplayabilir.

### FED-77 — Sipariş indirimi, kampanya ve vergi görünürlüğünü uygula

Durum: To Do

#### Amaç ve UI

POS ve geniş adisyon ekranında otomatik kampanya, manuel indirim ve donmuş KDV tutarlarını güvenilir biçimde göstermek.

- Satırda brüt fiyat, modifier farkı, kampanya etiketi, indirim tutarı, KDV ve satır toplamı.
- Adisyon özetinde brüt, otomatik kampanya, manuel indirim, toplam KDV ve net toplam.
- “İndirim uygula” drawer/dialog'u tutar girişi, etki önizlemesi ve onay içerir.
- Ödeme başladıysa aksiyon disabled ve gerekçesi görünür.
- Void/ikram/zayi sonrası yenilenen server toplamları belirgin durum mesajıyla uygulanır.

#### API, yetki, kurallar ve kabul kriterleri

- POST `/api/order/orders/{id}/discount`, `ApplyDiscountDto.Amount`.
- `OrderDto.TotalTaxAmount`; `OrderLineDto.DiscountAmount`, CampaignId, TaxRate, TaxAmount.
- `Order.Orders.ApplyDiscount`.
- `0 ≤ Amount ≤ sipariş toplamı`; ödeme başladıktan sonra indirim değişmez.
- Manuel indirim satırlara backend tarafından oransal dağıtılır; otomatik kampanyada satır başına en iyi tek kampanya uygulanır, stacking yoktur.
- İstemci fiyat, kampanya, vergi veya dağıtım hesabını kaynak gerçek olarak üretmez.
- Yetki ve ödeme durumu doğru kontrol edilir; server yanıtıyla adisyon/sepet atomik yenilenir; geri açılan siparişte donmuş vergi ve modifier snapshot'ı korunur.

### FED-38 — Ödeme ve kapama

Durum: In Progress

#### Kapsam, UI ve akış

Hızlı, çoklu ödeme alma; kalan tutarı izleme; siparişi yalnız ödeme ve servis tamamlandığında kapatma.

- Sipariş detayının sağ panelinden açılan ödeme drawer'ı: toplam, alınan ödeme, kalan tutar ve bahşiş ayrı görünür; büyük ödeme türü seçimleri, hızlı tutar düğmeleri ve manuel tutar alanı; başarılı ödemeler belge özeti gibi listelenir.
- Ödeme türü seçilir → tutar/bahşiş girilir → ödeme eklenir → kalan sıfırlanana kadar tekrarlanır → tüm satırlar terminal durumdaysa sipariş kapatılır. İptal FED-37'ye gider.

#### API, sınırlar ve kabul kriterleri

- POST `/api/order/orders/{id}/payments`
- POST `/api/order/orders/{id}/close`; POST `/api/order/orders/{id}/cancel`
- `AddPaymentDto`, `PaymentDto`, `OrderDto`, `PaymentType`.
- Ödeme tutarı kalan toplamı aşamaz; bahşiş bu kontrolün dışındadır.
- Her ödeme sonrası kalan tutar API yanıtıyla güncellenir.
- Kapama yalnız tam ödeme ve terminal satırlar olduğunda aktiftir.
- Gönderim süresince aksiyon kilitlenir; yinelenen ödeme oluşmaz.

#### Backend dönüşümü — 17 Ağustos 2026

- Ödeme öncesinde yetkili kullanıcı manuel indirim uygulayabilir: `POST /api/order/orders/{id}/discount`, model `ApplyDiscountDto.Amount`.
- İndirim 0 ile sipariş toplamı arasında olmalı; herhangi bir ödeme başladıktan sonra değiştirilemez.
- Ödeme paneli brüt toplam, otomatik kampanya, manuel indirim, vergi toplamı ve net tutarı ayrı gösterir.
- İndirim satırlara backend tarafından oransal dağıtılır; istemci dağılım hesaplamaz.
- İndirim izni olmayan kullanıcı özet değerlerini görür ancak aksiyonu görmez; 403 standart hata akışında ele alınır.

Çıktı: Yeni backend sözleşmesiyle çalışan uçtan uca restoran satış operasyonu.
