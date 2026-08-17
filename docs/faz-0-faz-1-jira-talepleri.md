# Faz 0 ve Faz 1 — Jira Talepleri

> Kaynak: Jira kayıtları, 18 Ağustos 2026. Bu dosya, istenen taleplerin açıklamalarını ve 17 Ağustos 2026 backend dönüşümü notlarını tek yerde toplar.

## Faz 0 — API ve yetki temeli

### FED-12 — API istemcisi

Durum: In Review  
Özet: Token, `X-OrganizationUnitId`, standart hata eşleme.

#### Backend dönüşümü — 17 Ağustos 2026

- `ProductLookupDto.id`, bir `ProductVariant.id` değeridir; ayrıca `ProductId`, `Name`, `Code`, `Price`, `StockMode` alanları modellenmelidir.
- `CreateOrderDto` içine `SalesChannel`; `AddOrderLineDto` içine `ProductVariantId` ve `SelectedModifierOptionIds` eklenmeli, `ProductId` ve `UnitPrice` kaldırılmalıdır.
- `OrderLineDto`: modifier, `ModifierChargeAmount`, `DiscountAmount`, `CampaignId`, `TaxRate`, `TaxAmount`, `UnitCost` alanları.
- Reçete DTO'ları `OutputProductVariantId/ProductVariantId` sözleşmesine taşınmalıdır.
- `ProductStockMode.Composite=3`, `SalesChannel`, modifier selection type, discount type ve güncel `WasteReason` enumları eklenmelidir.
- Variant, price, modifier, menu, campaign ve product-allergen servisleri oluşturulmalı; backend hata kodları kullanıcı mesajı kataloğuna eşlenmelidir.

Kabul: Type-check/build eski DTO alanlarına referans bırakmadan geçer; isteklerde fiyat istemciden gönderilmez.

### FED-10 — Kimlik ve yetki

Durum: In Review  
Özet: Oturum, 401/403 ekranları, permission-based action visibility.

#### Backend dönüşümü — 17 Ağustos 2026

- `Order.Orders.ApplyDiscount`: manuel sipariş indirimi aksiyonunu gösterir/etkinleştirir.
- `Order.Orders.ViewDiscountMarginReport`: indirim–marj raporuna erişim sağlar.
- `Inventory.Allergens.View`: ürün alerjen/besin bilgisini gösterir.
- `Inventory.Allergens.ManageManualOverride`: manuel alerjen ve çapraz bulaşma alanlarını düzenler.
- Modifier yönetimi ayrı izin kullanmaz; mevcut Product create/update/delete izinleriyle korunur.
- Gizlenen aksiyon yanında doğrudan URL/API kaynaklı 403 davranışı da test edilmelidir.

### FED-42 — Ürün fiyat, marj ve KDV ayarları

Durum: To Do  
Özet: Varsayılan para birimi ve minimum marj. Endpoint: `/api/products/settings`.

#### Backend dönüşümü — 17 Ağustos 2026

- Ayarlar: `DefaultCurrency`, `MinimumMarginPercentage`, `DefaultTaxRatePercentage` (%0–100).
- Efektif KDV zinciri kullanıcıya açıklanır: ürün override → kategori → varsayılan ürün ayarı.
- Değişiklik öncesi/sonrası özet ve kaydetme onayı gösterilir; ayar değişikliği geçmiş siparişlerin donmuş vergi tutarını değiştirmez.
- Bu iş raporlama/ayarlar Epic'i FED-56 altında yürütülmelidir.

Çıktı: Yeni backend ile type-safe haberleşen ortak frontend altyapısı.

---

## Faz 1 — Kategori, ürün ve varyant çekirdeği

### FED-15 — Kategori listeleme ve yönetimi

Durum: In Progress

#### UI temsili

- Hiyerarşik kategori listesi veya tree-table.
- Arama, aktif/pasif filtresi, üst kategori filtresi.
- Satır aksiyonları: düzenle, aktif/pasif yap, sil.
- Alt kategori varsa silme aksiyonu uyarı ile engellenir.
- Pasif kategoriler soluk badge ile görünür; yeni ürün oluşturma seçimlerinde gösterilmez.

#### Endpoint’ler

- `GET /api/products/categories`
- `GET /api/products/categories/{id}`
- `GET /api/products/categories/lookup`
- `POST /api/products/categories`
- `PUT /api/products/categories/{id}`
- `POST /api/products/categories/{id}/activate`
- `POST /api/products/categories/{id}/deactivate`
- `DELETE /api/products/categories/{id}`

#### Modeller

`CreateProductCategoryDto`, `UpdateProductCategoryDto`, `ProductCategoryDto`, `ProductCategoryLookupDto`, `GetProductCategoryListInput`.

#### Aşamalar

1. Liste, filtre ve sayfalama
2. Kategori ekleme drawer’ı
3. Kategori düzenleme drawer’ı
4. Aktif/pasif durumu
5. Güvenli silme ve hata eşleme
6. Hiyerarşi görselleştirmesi

#### Kabul kriterleri

- Kod çakışması `Product:DuplicateCategoryCode` olarak alan altında gösterilir.
- Üst kategori yoksa `Product:ParentCategoryNotFound` gösterilir.
- Kullanıcı kendisini üst kategori seçemez.
- Sadece `Product.ProductCategories.Create/Update/Delete` izni olan aksiyonları görür.

#### Backend dönüşümü — 17 Ağustos 2026

- Kategori oluşturma/düzenleme drawer'ına isteğe bağlı `TaxRate` alanı eklenir; geçerli aralık %0–100.
- Boş değer “üst kategoriden miras” değil, ürün efektif vergi zincirinde kategori değerinin bulunmadığı anlamına gelir; sistem varsayılanı ürün ayarından gelir.
- Liste/tree-table'da KDV oranı “%X” veya “Varsayılan” rozetiyle gösterilir.
- Kaydetme modelleri: `CreateProductCategoryDto.TaxRate?`, `UpdateProductCategoryDto.TaxRate?`.
- Kabul: 0 ve 100 kabul edilir; aralık dışı değer gönderilmez; mevcut silme/alt kategori kuralları korunur.

### FED-17 — Ürün oluşturma ve düzenleme

Durum: In Progress

#### UI temsili

- Ürün bilgileri, kategori seçimi, fiyat/birim/para birimi, menü görünürlüğü, stok modu seçimi, şube satışa açıklık seçimi ve kaydetmeden önce canlı önizleme.

#### Stok modu UX’i

| Mod | UI |
| --- | --- |
| `Recipe` | Stok tüketimi reçeteye göre hesaplanır bilgi kutusu |
| `DirectStockLink` | Malzeme, miktar, birim alanlarını aç |
| `None` | Satışta stok hareketi oluşmaz bilgi kutusu |

#### Endpoint’ler

- `POST /api/products`
- `PUT /api/products/{id}`
- `POST /api/products/{id}/activate`
- `POST /api/products/{id}/deactivate`
- `DELETE /api/products/{id}`
- `GET /api/inventory/ingredients/definitions/lookup`

#### Modeller

`CreateProductDto`, `UpdateProductDto`, `ProductDto`, `ProductStockMode`.

#### Önemli hata eşlemeleri

`Product:DuplicateCode`, `Product:CategoryNotFound`, `Product:DirectStockLinkRequiresIngredientDefinition`, `Product:DirectStockLinkRequiresQuantity`, `Product:DirectStockLinkRequiresUnitCode`, `Product:StockIngredientDefinitionNotFound`, `Product:StockUnitIncompatible`, `Product:NonDirectStockLinkCannotHaveStockFields`, `Product:InsufficientProfitMargin`, `Product:ProductHasActiveRecipe`.

#### Backend dönüşümü — 17 Ağustos 2026

- Ürün oluşturulurken backend varsayılan varyantı otomatik üretir; form varsayılan varyantın kod, ad, fiyat, para birimi, birim ve stok modu alanlarını ürün akışının parçası olarak sunmalıdır.
- İsteğe bağlı ürün `TaxRate` override alanı ve salt okunur `EffectiveTaxRate` önizlemesi eklenir.
- Stok modları: Recipe=0, DirectStockLink=1, None=2, Composite=3.
- DirectStockLink için malzeme, pozitif miktar ve uyumlu birim zorunludur; diğer modlarda bu alanlar temizlenir.
- Composite seçildiğinde ürün kaydından sonra bileşen yönetimi adımına yönlendirilir.

### FED-68 — Ürün varyantlarını yönet

Durum: To Do

#### Amaç

Ürünün satışa konu varyantlarını katalog ekranından yönetmek.

#### UI ve kullanıcı akışı

- Ürün detayında “Varyantlar” sekmesi; tablo kolonları: ad, kod, varsayılan, birim, stok modu, varsayılan fiyat, durum.
- Ekle/düzenle sağ drawer'da; aktif/pasif satır aksiyonu, silme onayı.
- Tek varyantta sade ad, çok varyantta “Ürün - Varyant” önizlemesi.
- Maliyet geçmişi seçili varyant için ayrı panel/zaman çizgisi.

#### API ve modeller

- GET/POST `/api/products/{productId}/variants`
- PUT/DELETE `/api/products/variants/{id}`
- POST `/api/products/variants/{id}/activate|deactivate`
- GET `/api/products/variants/{id}/cost-history`
- `ProductVariantDto`, create/update variant DTO, `ProductStockMode`.

#### Kurallar ve kabul kriterleri

- Ürün oluşturulunca varsayılan varyant backend tarafından oluşur.
- Son varyant silinemez; varyant kodu benzersizdir.
- Recipe=0, DirectStockLink=1, None=2, Composite=3.
- DirectStockLink malzeme, pozitif miktar ve uyumlu birim gerektirir.
- CRUD ve aktif/pasif işlemleri server yanıtıyla yenilenir.
- Son varyant silme ve kod çakışması kullanıcı dilinde gösterilir.
- Ürün/varyant kimlikleri karıştırılmaz; maliyet geçmişi doğru varyanttan gelir.
- Yetkisiz aksiyonlar FED-10 matrisiyle gizlenir.

### FED-69 — Varyant bazlı şube ve satış kanalı fiyatlarını yönet

Durum: To Do

#### Amaç

Her ürün varyantının şube kullanılabilirliğini ve satış kanalına göre fiyatlarını yönetmek.

#### UI ve kullanıcı akışı

- Varyant detayında “Şubeler ve fiyatlar” sekmesi.
- Şube matrisi: satışa açık/kapalı, varsayılan şube fiyatı, InStore/Phone/OnlinePlatform fiyatları.
- Hücre düzenleme drawer/inline editor; kaydetmeden önce değişiklik özeti.
- Fiyat kaynağı rozeti: varyant+şube+kanal, varyant+şube veya varyant varsayılanı.

#### API ve modeller

- GET/PUT `/api/products/variants/{id}/branches`
- GET/POST `/api/products/variants/{id}/prices`
- DELETE `/api/products/variants/prices/{priceId}`
- `ProductVariantPriceDto`; `SalesChannel`: InStore=1, Phone=2, OnlinePlatform=3. Null kanal şube genelidir.

#### Kurallar

- Fiyat çözümleme: şube+kanal → şube/genel → varyant varsayılanı.
- Aynı varyant/şube/kanal girdisi upsert edilir.
- Negatif fiyat gönderilmez; para birimi açıkça gösterilir.

#### Backend bağımlılığı ve kabul kriterleri

`GET /api/products/available/{organizationUnitId}` satış kanalı almadığı ve efektif kanal fiyatı döndürmediği için POS önizleme fiyatı kesin değildir. Story bu kontrat sağlanmadan tam Done olamaz.

- Şube ve fiyat değişiklikleri ayrı kaydedilebilir.
- Null kanalın “tüm kanallar” anlamı UI'da görünürdür.
- UI desteklenmeyen efektif fiyatı istemcide tahmin etmez.

### FED-18 — Ürün–şube kullanılabilirliği

Durum: In Progress

#### UI temsili

- Ürün detayında “Satışa Açık Şubeler” bölümü.
- Checkbox listesi ve “tüm erişilebilir şubeleri seç” aksiyonu.
- Maliyet kaydı olduğu halde satışa kapalı şube, “Satışa kapalı / maliyet mevcut” olarak görünür.
- Toplu kaydetme “replace all” davranışını açıkça belirtir.

#### Endpoint’ler

- `GET /api/products/{productId}/organization-units`
- `PUT /api/products/{productId}/organization-units`
- `POST /api/products/{productId}/organization-units/{organizationUnitId}`
- `DELETE /api/products/{productId}/organization-units/{organizationUnitId}`

#### Backend dönüşümü — 17 Ağustos 2026

- Şube kullanılabilirliği ürün yerine ürün varyantı üzerinden yönetilir: `GET/PUT /api/products/variants/{id}/branches`.
- Eski ürün-şube endpoint'inin yalnızca varsayılan varyanta map olduğu açıkça belirtilmeli ve yeni UI bu endpoint'i genel varyant yönetimi için kullanmamalıdır.
- Çoklu varyantta şube matrisi varyant satırlarıyla gösterilir; toplu seçim öncesi etkilenecek varyant/şube sayısı özetlenir.

### FED-16 — Ürün listeleme ve filtreleme

Durum: In Progress

#### UI temsili

- Tablo veya kart görünümü: görsel, ad, kod, kategori, satış fiyatı, maliyet, marj, menü ve aktiflik.
- Filtreler: metin, çoklu kategori, aktiflik, menüde gösterim.
- Aktif şube seçilmişse yalnız o şubede satışa açık ürünleri gösterebilecek görünüm.
- Maliyet yoksa `—`; maliyet sıfırsa `0,00`; düşük marj için uyarı rozeti.

#### Endpoint’ler ve modeller

- `GET /api/products`
- `GET /api/products/{id}`
- `GET /api/products/lookup`
- `GET /api/products/available/{organizationUnitId}`
- `GetProductListInput`, `ProductDto`, `ProductLookupDto`

#### Backend dönüşümü — 17 Ağustos 2026

- Ürün satırlarında varyant sayısı, varsayılan varyant, `EffectiveTaxRate`, stok modu ve fiyat kapsamı gösterilir.
- Tek varyantlı üründe sade ürün adı; çok varyantta detay açılımı ile “Ürün - Varyant” satırları kullanılır.
- `ProductLookupDto.id` ürün değil varyant kimliğidir; seçim sonuçları buna göre saklanmalıdır.
- Liste aksiyonları ürün düzeyi ve varyant düzeyi olarak ayrılmalıdır; kullanıcı hangi nesneyi pasifleştirdiğini açıkça görmelidir.

### FED-41 — Ürün maliyet görünümü

Durum: To Do  
Özet: Satış fiyatı, maliyet, marj ve kaynak reçete sürümü; ürün/reçete maliyet endpoint’leri.

#### Backend dönüşümü — 17 Ağustos 2026

- Maliyet görünümü ürün seviyesinden varyant + şube seviyesine taşınır.
- Varyant seçimi zorunludur; şube seçimi yapıldığında o şubenin fiyatı, reçete maliyeti ve marjı karşılaştırılır.
- `GET /api/products/variants/{id}/cost-history` zaman çizgisi kullanılır.
- Varsayılan fiyat ile şube/kanal fiyatı birbirine karıştırılmaz; veri kaynağı etiketi gösterilir.
- Kanal bazlı efektif fiyat okuma API'si eksikse tahmini marj üretilmez, bağımlılık durumu gösterilir.

Çıktı: Satışa, reçeteye ve fiyatlandırmaya hazır variant-first ürün kataloğu.
