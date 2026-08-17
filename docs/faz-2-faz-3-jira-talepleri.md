# Faz 2 ve Faz 3 — Jira Talepleri

> Kaynak: Jira kayıtları, 18 Ağustos 2026. Bu dosya, istenen taleplerin açıklamalarını, kabul kriterlerini ve backend dönüşüm notlarını tek yerde toplar.

## Faz 2 — Modifier, menü, kombo ve kampanya

### FED-70 — Modifier gruplarını ve seçeneklerini yönet

Durum: To Do

#### Amaç ve UI

POS ürün özelleştirmelerinde kullanılacak modifier grupları ve seçenekleri yönetilir.

- Liste: ad, kod, seçim tipi, zorunluluk, seçenek sayısı, durum ve sıralama.
- Grup create/edit drawer'ı; seçenekler aynı formda sıralanabilir satırlardır.
- Seçenek stok etkisi alt panelinde malzeme, delta miktarı ve birim seçilir.
- Pozitif delta “ekle”, negatif delta “azalt” olarak gösterilir.

#### API, modeller ve kurallar

- GET/POST `/api/modifier-groups`
- GET/PUT/DELETE `/api/modifier-groups/{id}`
- POST `/api/modifier-groups/{id}/activate|deactivate`
- `ModifierGroupDto`, `ModifierOptionDto`, ingredient delta DTO; SelectionType: Single=1, Multi=2.
- Zorunlu grup ve seçim tipi grup seviyesindedir.
- Seçenekler full-replace listesi olarak kaydedilir.
- Delta birimi malzemeyle uyumlu olmalıdır.
- Yönetim mevcut Product create/update/delete izinlerini kullanır.

#### Kabul kriterleri

- Seçenek ekleme, silme, sıralama ve delta doğrulamaları çalışır.
- Aktif/pasif durum listede ve POS etkisi açıklamasında görünür.
- Kaydetme hatası form değerlerini kaybettirmez.

### FED-71 — Ürün–modifier atamalarını ve şube opsiyon ayarlarını yönet

Durum: To Do

#### Amaç ve UI

Modifier gruplarını ürünlere bağlamak; seçeneklerin şube bazlı satış durumu ve ek ücretini yönetmek.

- Ürün detayında “Modifier grupları” sekmesi; atanmış/atanmamış grup seçici ve sıralama.
- Modifier seçenek detayında “Şube ayarları” matrisi: satışa açık, ekstra ücret.
- Full-replace ürün atamasında kaydetme öncesi eklenecek/kaldırılacak grup özeti.
- Ürün ve modifier ekranları arasında bağlamsal navigasyon.

#### API, modeller ve kurallar

- GET/PUT `/api/products/{id}/modifier-groups`
- GET `/api/products/{id}/modifier-groups-for-branch?organizationUnitId=...`
- GET/PUT `/api/modifier-groups/options/{optionId}/branch-settings`
- DELETE `/api/modifier-groups/options/branch-settings/{id}`
- Branch setting: `OrganizationUnitId`, `IsAvailableForSale`, `ExtraCharge`.
- Ekstra ücret 0 veya pozitiftir.
- Şubede pasif seçenek POS'ta seçilemez.
- Ürüne atanmayan opsiyon siparişe eklenemez.
- Ürün ataması full-replace semantiğindedir.

#### Kabul kriterleri

- Atama ve şube ayarları yenileme sonrası korunur.
- Kullanıcı full-replace etkisini kaydetmeden görür.
- Şube kapsamı FED-11 bağlamından alınır ve yetkisiz şube düzenlenemez.

### FED-72 — Zaman, şube ve satış kanalına göre menüleri yönet

Durum: To Do

#### Amaç ve UI

Satışa uygun ürün varyantlarını zaman, gün, şube ve satış kanalına göre menülerle yönetmek.

- Liste: ad, kod, aktiflik, saat aralığı, günler, şube/kanal kapsamı, varyant sayısı ve sıra.
- Create/edit geniş drawer: temel bilgiler → zaman → kapsam → varyant seçimi → özet.
- Gün seçimi haftalık chip grubudur; başlangıç/bitiş birlikte girilir. Geceye taşan aralık açıkça önizlenir.
- Boş şube veya kanal listesi “Tüm şubeler/Tüm kanallar” olarak görünür.
- Ürün varyantı seçimi aramalı, kategori filtreli ve toplu seçimlidir.

#### API, modeller ve kurallar

- GET/POST `/api/menus`
- GET/PUT/DELETE `/api/menus/{id}`
- POST `/api/menus/{id}/activate|deactivate`
- `MenuDto`: StartTime/EndTime, ApplicableDays, DisplayOrder, OrganizationUnitIds, SalesChannels, ProductVariantIds.
- Gün maskesi: Mon=1…Sun=64, All=127.
- Başlangıç ve bitiş birlikte girilir.
- Varyant herhangi bir menüye bağlıysa siparişte aktif ve o an geçerli menüde olmalıdır; hiçbir menüye bağlı değilse satışa devam eder.
- Kapsam listeleri full-replace semantiğindedir.

#### Kabul kriterleri

- Normal ve geceye taşan zaman aralığı doğru önizlenir.
- Full-replace değişiklik özeti gösterilir.
- POS'taki `ProductNotAvailableOnActiveMenu` hatasına bu menüyü inceleme bağlantısı verilir.

### FED-73 — Kombo/bileşik ürün bileşenlerini yönet

Durum: To Do

#### Amaç ve UI

Composite stok modundaki ürün varyantlarının alt varyant bileşenlerini yönetmek.

- ProductStockMode=Composite seçildiğinde “Bileşenler” adımı/sekmesi açılır.
- Satırlar: bileşen ürün varyantı, miktar; aramalı varyant seçici ve satır ekleme/silme.
- Seçilen bileşenlerin ürün-varyant adı ve stok modu görünür.
- Kaydetme öncesi tam bileşen özeti; full-replace uyarısı.

#### API, model ve kurallar

- GET/PUT `/api/products/variants/{id}/components`
- Model: `ComponentProductVariantId`, `Quantity > 0`.
- Miktar pozitiftir.
- Ürün kendisini doğrudan/dolaylı bileşen yapamaz.
- Backend döngüsel referans ve maksimum derinliği doğrular.
- Composite ürün Recipe değildir; siparişte doğrudan teslim edilebilir, stok tüketimini backend bileşen çözümleyicisi yapar.

#### Kabul kriterleri

- Döngüsel referans ve derinlik hataları ilgili satırda gösterilir.
- Full-replace kaydı başarısızsa eski server listesi korunur.
- UI istemci tarafında stok tüketim miktarı tahmini yapmaz.

### FED-74 — Kampanya ve otomatik indirim kapsamlarını yönet

Durum: To Do

#### Amaç ve UI

Otomatik sipariş satırı indirimlerini oluşturan kampanyaları yönetmek.

- Liste: ad/kod, indirim tipi/değeri, tarih-saat, günler, şube/kanal, ürün kapsamı ve durum.
- Create/edit geniş drawer: indirim → geçerlilik → organizasyon/kanal → ürün/kategori/menü kapsamı → özet.
- Yüzde ve sabit tutar seçimine göre birim/validasyon değişir.
- Boş ürün varyantı+kategori+menü listesi “Tüm ürünler”; boş şube/kanal listesi “Tümü” olarak gösterilir.

#### API, modeller ve kurallar

- GET/POST `/api/campaigns`
- GET/PUT/DELETE `/api/campaigns/{id}`
- POST `/api/campaigns/{id}/activate|deactivate`
- DiscountType: Percentage=1, FixedAmount=2.
- Alanlar: ValidFrom/ValidTo, StartTime/EndTime, ApplicableDays, OrganizationUnitIds, SalesChannels, ProductVariantIds, CategoryIds, MenuIds.
- Yüzde: 0 < değer ≤ 100; sabit tutar > 0.
- Tarih ve saat çiftleri tutarlı olmalıdır.
- Bir satırda yalnız en iyi tek kampanya uygulanır; stacking yoktur.
- Kapsam listeleri full-replace edilir.

#### Kabul kriterleri

- Form moda göre doğru doğrulama yapar.
- Kapsam özeti ve “tümü” semantiği görünürdür.
- POS/adisyon kampanya sonucunu backend OrderLine snapshot'ından okur.

### FED-75 — Ürün alerjen ve besin bilgisini görüntüle/yönet

Durum: To Do

#### Amaç ve UI

Ürünün reçeteden hesaplanan alerjen/besin bilgisini göstermek ve yetkili kullanıcıya manuel uyarı ekletmek.

- Ürün detayında “Alerjen ve besin” sekmesi.
- Durum: hesaplandı veya `IsUnknown`; alerjen chip'leri, çapraz bulaşma uyarısı ve besin kartları.
- Manuel düzenleme drawer'ı: AllergenNames ve CrossContaminationNote.
- Hesaplanan değer ile manuel bilginin kaynağı açık etiketlenir.

#### API, modeller, yetkiler ve kurallar

- GET `/api/inventory/allergens/products/{productId}`
- PUT `/api/inventory/allergens/products/{productId}/manual-info`
- `ProductAllergenInfoDto`: IsUnknown, AllergenNames, CrossContaminationNote, Nutrition{Calories, Protein, Fat, Carbs}.
- `Inventory.Allergens.View`, `Inventory.Allergens.ManageManualOverride`.
- Manuel bilgi reçete/ingredient kaynaklı değeri sessizce gizlemez; bilgi kaynağı gösterilir.
- View izni olmayan kullanıcı sekmeyi görmez; override izni olmayan kullanıcı salt okunur görür.
- “Bilinmiyor” güvenli biçimde, yanlış biçimde “alerjen yok” olarak sunulmaz.

#### Kabul kriterleri

- Yetki varyasyonları test edilir.
- Manuel kaydetme sonrası özet server verisiyle yenilenir.
- Besin ve alerjen alan adları ingredient DTO alanlarıyla karıştırılmaz.

### FED-19 — Malzeme kartoteksi

Durum: In Progress

#### Kapsam ve UI

Şube stok kaydını ve tenant-geneli malzeme tanımını yöneten malzeme kartı listesi, detay görünümü ve formu.

- Liste: arama, aktiflik ve yeniden sipariş altı filtreleri; ad/kod, mevcut stok, ana birim, birim maliyet, yeniden sipariş noktası ve durum kolonları.
- Detay sağ drawer: stok özeti, tedarik/maliyet ayarları, birim dönüşümleri, alerjen-besin bilgisi ve geçmişe geçiş aksiyonları.
- Oluşturma/düzenleme: Genel bilgiler, stok/maliyet, sipariş ayarları, birimler, alerjen-besin ve şube kapsamı bölümleri.

Kullanıcı listeden arar veya “Yeni malzeme” seçer → formu doldurur → gerekirse şubeleri seçer → kaydeder → detay drawer’da bilgileri inceler/düzenler. Aktiflik ve silme aksiyonları üç-nokta menüsündedir.

#### Endpoint ve modeller

- `GET|POST /api/inventory/ingredients`, `GET|PUT|DELETE /api/inventory/ingredients/{id}`
- `POST /api/inventory/ingredients/{id}/activate|deactivate`
- `GET /api/inventory/ingredients/lookup`, `GET /api/inventory/ingredients/definitions/lookup`
- `POST|DELETE /api/inventory/ingredients/{id}/unit-conversions[/unitCode]`
- `CreateIngredientDto`, `UpdateIngredientDto`, `IngredientDto`, `IngredientUnitConversionDto`

#### Sınırlar ve etkileşim

- Kod benzersizdir; çakışma alan bazında gösterilir.
- Ad ≤200, kod ≤50, ana birim ≤10, açıklama ≤1000 karakterdir.
- Birim maliyeti, yeniden sipariş noktası ve hedef stok negatif olamaz; fire %0–100’dür.
- Şube seçilmezse stok kaydı yalnız mevcut şubede açılır; geçersiz şube seçimi açıklanır.
- Aktif reçetede kullanılan malzeme silinemez; kullanıcıya deaktive etme veya bağımlılığı çözme yönlendirmesi gösterilir.
- Liste yükleniyor iskeleti, boş durum CTA’sı ve hata tekrar-dene aksiyonu zorunludur.

#### Birim dönüşümü sözleşmesi

- Oku: `IngredientDto.unitConversions`; ekle: `POST /api/inventory/ingredients/{id}/unit-conversions`; kaldır: `DELETE /api/inventory/ingredients/{id}/unit-conversions/{unitCode}`.
- `1 alternatif birim = conversionFactor × ana birim`.
- kg↔g ve lt↔ml gibi aynı metrik tipte faktör sunucu tarafından hesaplanır; UI faktörü salt-okunur gösterir.
- Farklı ölçü tipinde (ör. paket→kg) faktör zorunlu ve 0’dan büyük olmalıdır.
- Ana birim seçilemez; aynı alternatif birim ikinci kez eklenemez.
- `isForPurchase` ve `isForRecipe` kullanım amaçları görünür olmalıdır.
- Dönüşüm tenant-geneli tanıma bağlıdır; ekleme/kaldırma tüm şubeleri etkiler. İşlem öncesinde bu uyarı görünür.
- `PUT` içindeki `unitConversions` dolu gelirse mevcut dönüşümler tamamen değişir; temel bilgi formu bu alanı göndermemeli, dönüşümler ayrı endpoint’lerle yönetilmelidir.

#### Kabul kriterleri

- Filtreler sayfalı liste isteğine doğru aktarılır.
- Oluşturma sonrası seçilen şube kapsamı ve birim dönüşümleri detayda görünür.
- API doğrulama/kural hataları veri kaybı olmadan ilgili alanda gösterilir.

#### Backend dönüşümü — 17 Ağustos 2026

- Alerjen/besin form alanları backend sözleşmesine taşınır: `AllergenNames`, `CaloriesPerBaseUnit`, `ProteinPerBaseUnit`, `FatPerBaseUnit`, `CarbsPerBaseUnit`.
- Eski `allergens/calories/protein/carbohydrates/fat` alanları API modelinden kaldırılır; gerekiyorsa yalnızca view-model adaptöründe kullanılır.
- Besin değerlerinin “baz birim başına” olduğu etiketlerde açıkça yazılır.
- Birim dönüşümleri ve malzeme liste akışı korunur; alerjen listesi normalize edilip tekrarlar temizlenir.

Çıktı: Ürünlerin satış koşullarını ve özelleştirme seçeneklerini yöneten ticari katalog.

---

## Faz 3 — Reçete ve maliyet migrasyonu

### FED-46 — Reçete listeleme, filtreleme ve durum yönetimi

Durum: In Progress

#### Kapsam, API ve UI

Ürün, durum, şube kapsamı, güncel maliyet ve son sürüm bilgileriyle reçete listesi oluşturulur.

- `GET /api/recipes`; liste DTO’ları ve sayfalama/filtre parametreleri.
- Ürün, aktiflik ve şube kapsamı filtreleri; boş/yükleniyor/hata durumları.
- Satırdan detay, düzenleme ve durum aksiyonlarına geçiş; silme yalnızca ayrı onay aksiyonu olmalı.
- Ekran: sayfa başlığı, “Yeni reçete” birincil butonu, ürün/durum/şube filtreleri, reçete tablosu ve sayfalama.
- Satırda durum rozeti, güncel maliyet, son sürüm ve üç-nokta aksiyon menüsü bulunur.
- Gelişmiş filtreler sağ drawer’da; silme kısa onay diyaloğunda. Boş durumda “Yeni reçete” CTA’sı, hata durumunda tekrar dene gösterilir.

#### Kabul kriterleri ve bağımlılık

- Filtreler API isteğine doğru aktarılır ve liste yenilenir.
- Her satır güncel maliyet ve son sürümü gösterir.
- Yetkisiz/başarısız istek kullanıcıya anlaşılır olarak gösterilir.
- Bağımlılık: FED-16, FED-17.

#### Backend dönüşümü — 17 Ağustos 2026

- Liste filtre modeli `ProductVariantId` kullanır; eski `ProductId` filtresi kaldırılır.
- Çıktı sütununda tek varyantlı ürün sade, çok varyantlı ürün “Ürün - Varyant” gösterilir.
- Ara ürün reçeteleri `OutputIngredientDefinitionId` ile ayrıca işaretlenir.
- Maliyet ve son sürüm alanları seçili şube bağlamında gösterilir; bağlam yoksa şube seçimi istenir.

### FED-47 — Reçete oluşturma ve düzenleme editörü

Durum: In Progress

#### Kapsam, API ve UI

Genel bilgi, ürün seçimi ve satır editörünü içeren reçete oluşturma/düzenleme akışı oluşturulur.

- `GET /api/recipes/{id}`, `POST /api/recipes`, `PUT /api/recipes/{id}`
- `CreateRecipeDto`, `UpdateRecipeDto`, `RecipeDto`
- Oluşturma ve düzenleme aynı editör altyapısını kullanır.
- Alan doğrulamaları gönderimden önce gösterilir; API alan hataları ilgili alana eşlenir.
- Kaydetme, maliyet güncellemesinden bağımsız kalır.
- Tam sayfa editör: üstte geri, taslak/kayıt durumu ve Kaydet; gövdede “Genel bilgiler” ve “Reçete satırları”; sağda sabit maliyet özeti.
- Kaydedilmemiş değişiklikte geri çıkışta terk etme uyarısı gösterilir.

#### Kabul kriterleri ve bağımlılık

- Geçerli veriyle oluşturma ve güncelleme başarılıdır.
- Sunucu doğrulama hatası veri kaybetmeden formda gösterilir.
- Kaydetmek ürün maliyetini otomatik değiştirmez.
- Bağımlılık: FED-17.

#### Backend dönüşümü — 17 Ağustos 2026

- Ürün çıktısı `OutputProductVariantId`; ara ürün çıktısı `OutputIngredientDefinitionId` ile tanımlanır ve aynı anda en fazla biri seçilir.
- Ürün seçildikten sonra varyant seçimi yapılır; tek varyant varsa otomatik seçilip özet gösterilir.
- Kaydetme modellerinde `OutputProductId` gönderilmez.
- Çıktı değişikliği mevcut maliyet/sürüm etkisini açıklayan onay gerektirir.

### FED-49 — Reçete maliyet özeti ve marj görünümü

Durum: In Progress

#### Kapsam, API ve UI

Reçete detayında hesaplanan maliyet, maliyet kalemleri, ürün satış fiyatı ve marj bilgisi gösterilir.

- `GET /api/recipes/{id}/cost`; maliyet DTO’ları ve FED-17 ürün fiyatı verisi.
- Maliyet özeti editörden bağımsız, tekrar yüklenebilir bölüm olmalı.
- Maliyet kaynağı/tarihi ve eksik maliyet verisi açıkça belirtilmeli; karar-destek maliyet ekranları tekrar edilmez.
- Sabit maliyet kartı: toplam maliyet, satış fiyatı, marj, hesaplama zamanı ve veri uyarıları; altında maliyet kalemleri ve “Yenile”.
- Eksik/eski maliyet verisi sarı uyarıyla ayrıştırılır; hata halinde toplam yerine açıklayıcı boş durum gösterilir.
- İlgili işler: FED-39, FED-40, FED-41.

#### Kabul kriterleri

- Hesaplanan toplam maliyet, satış fiyatı ve marj birlikte gösterilir.
- API hata veya eksik maliyet durumunda yanıltıcı toplam gösterilmez.
- Yenileme yalnızca maliyet verisini yeniden getirir.

#### Backend dönüşümü — 17 Ağustos 2026

- Maliyet özeti çıktı ürün varyantı + şube bağlamında hesaplanır.
- Kartlar: reçete maliyeti, varyant varsayılan fiyatı, varsa şube fiyatı, marj ve minimum marj eşiği.
- Kanal bazlı kesin efektif fiyat backend'den alınamıyorsa kanal marjı hesaplanmaz; “veri kaynağı eksik” gösterilir.
- İstemci reçete maliyetini yerel olarak üretmez; backend cost sonucu kaynak gerçektir.

### FED-50 — Reçete aktivasyonu ve ürüne maliyet yazma onayı

Durum: In Progress

#### Kapsam, API ve UI

Reçeteyi aktif/pasif yapma ve hesaplanan maliyeti ürüne yazma akışları ayrı, güvenli aksiyonlardır.

- `POST /api/recipes/{id}/activate`
- `POST /api/recipes/{id}/deactivate`
- `POST /api/recipes/{id}/update-product-cost`
- Kaydet, aktif et ve ürün maliyetini güncelle aksiyonları ayrıdır.
- Maliyet güncellemesi öncesinde etki özeti ve açık onay gösterilir.
- Asenkron sonuçta “işleme alındı”, başarı veya hata durumu görünür olmalıdır.
- Detay üst aksiyon alanında durum rozeti, “Aktif et/Pasif yap” ve ayrı “Ürün maliyetini güncelle” butonu bulunur.
- Onay drawer’ında mevcut/yeni maliyet ve etkilenen ürün özeti görünür; hata halinde form ve mevcut maliyet korunur.

#### Kabul kriterleri

- Kullanıcı yanlışlıkla maliyet yazamaz; açık onay gerekir.
- Her aksiyonun yükleniyor/başarı/hata durumu görünür.
- Başarısız güncellemede form durumu korunur.

#### Backend dönüşümü — 17 Ağustos 2026

- “Ürün maliyetini güncelle” aksiyonu çıktı ürün varyantının seçili şube maliyetini etkiler; ürün geneline yazılıyor izlenimi verilmez.
- Onay ekranı reçete sürümü, varyant, şube, eski/yeni maliyet ve olası marj etkisini gösterir.
- İşlem sonrası varyant maliyet geçmişi yenilenir.
- Ara ürün çıktılı reçetelerde ürün varyantı maliyet senkronizasyon aksiyonu gösterilmez.

Çıktı: Ürün varyantı ve şube seviyesinde çalışan reçete/maliyet akışı.
