# Düzenleme notları

Tarih: 14 Aralık 2026 · Güncelleme: 15 Aralık 2026

## Kendi Turşunu Yap — bidon ölçüsüne göre seçilebilir malzeme sayısı

Durum: yapıldı, yayında (PR #20) — 1 kg → 4, 2 kg → 6, 3 kg ve üstü → 8 çeşit; vitrinde ve sepete eklemede aynı kural

Kendi Turşunu Yap sayfasında bidon ölçüsüne göre seçilebilecek malzeme çeşidi şöyle olmalı:

| Bidon ölçüsü | Seçilebilir çeşit |
| --- | --- |
| 1 kg | 4 |
| 2 kg | 6 |
| 3 kg | 8 |

Şu anki kural farklı: 3 kg ve altı en fazla 4, 5 kg ve altı en fazla 6, daha büyük boylar en fazla 8 çeşit. Bu yüzden 1 kg, 2 kg ve 3 kg bidonların hepsi şu an 4 çeşitle sınırlı.

Beklenen davranış:

- 1 kg bidonda en fazla 4 çeşit seçilebilmeli.
- 2 kg bidonda en fazla 6 çeşit seçilebilmeli.
- 3 kg bidonda en fazla 8 çeşit seçilebilmeli.
- Limit hem vitrinde (boyut kartı, malzeme adımı, ana sayfa) hem sepette / siparişte aynı olmalı.
- Daha küçük boyuta geçince fazla seçimler kaldırılmalı.

## Arama — debounce süresi 1 saniye olsun

Durum: yapıldı, yayında (PR #20) — 1000 ms bekleme + istek süresi ~2 sn hissettiriyordu; bekleme 450 ms'ye indirildi, sonuçlar ~1 sn içinde geliyor

Arama motorundaki debounce süresi uzun geliyor. Kullanıcı bunu yaklaşık 2 saniye olarak görüyor. Bekleme süresi 1 saniye olmalı.

Beklenen davranış:

- Yazmayı bıraktıktan sonra canlı arama 1 saniye içinde başlamalı.
- Süre `src/components/storefront/search-form.tsx` içindeki canlı arama gecikmesidir.

Mevcut kod notu: aynı dosyada gecikme şu an `1000` ms olarak yazıyor. Yine de bekleme uzun hissediliyorsa süre 1 saniyeye çekilmeli ve canlı arama isteğinin buna eklediği bekleme de kontrol edilmeli.

## Kendi Turşunu Yap — bidon fiyatının iki katına çıkması

Durum: yapıldı, yayında (6032995)

Bidon fiyatı belliyken malzeme eklenince tutar iki katına çıkıyordu. Örnek: 1 kg kavanoz 400 TL, malzeme eklenince toplam 800 TL oluyordu.

Neden: malzeme kilo fiyatı bidon fiyatının üstüne bir kez daha ekleniyordu. Malzemelerin kilo fiyatı da 400 TL olduğu için 1 kg seçimde 400 + 400 hesaplanıyordu.

Beklenen davranış:

- Malzeme kilo fiyatı bidonun kilo fiyatıyla aynıysa toplam bidon fiyatında kalmalı. 1 kg kavanoz 400 TL ve malzeme 400 TL/kg ise toplam 400 TL kalmalı.
- Daha pahalı malzeme yalnızca farkı eklemeli.
- Daha ucuz malzeme farkı düşürmeli.
- Küçük ek ücretler eskisi gibi eklenmeye devam etmeli.
- Aynı tutar yapıcıda, sepette ve ödeme özetinde görünmeli.

Yerel düzeltme malzeme farkını bidon fiyatına göre hesaplıyor. Canlı sitede görünmesi için yayınlanması gerekiyor.

## Ana sayfa bannerı — admin panelindeki İçerik bölümünden ayarlansın

Durum: yapıldı, yayında (PR #20) — Admin → İçerik → Ana Sayfa Bannerları → "Ana banner slaytları"; mevcut 3 slayt panele taşındı (migration 0012)

Ana sayfanın üstündeki banner admin panelinden ayarlanabilmeli. Yönetim yeri admin panelindeki İçerik bölümü olmalı.

Şu an ana sayfa bannerı kodda sabit. `src/components/storefront/hero-slider.tsx` içindeki slaytlar başlık, açıklama, buton ve görseli kendisi taşıyor; panelden değiştirilemiyor.

Admin → İçerik bölümünde zaten vitrin bannerları var. Bunlar ana sayfada daha aşağıda, kampanya kartları olarak gösteriliyor. Üstteki ana banner bu kayıtlardan gelmiyor.

Beklenen davranış:

- Ana sayfa bannerının görseli, metni ve bağlantısı admin panelindeki İçerik bölümünden ayarlanabilmeli.
- Kaydedilen değişiklik ana sayfadaki üst bannerda görünmeli.
- Birden fazla slayt varsa sıra, aktiflik ve yayın tarihleri de panelden yönetilebilmeli.

## Kendi Turşunu Yap — pancar rengi kilitlenmeli

Durum: yapıldı, yayında (PR #20) — pancar (suyu boyayan malzeme) bidondayken su rengi kilitli; sepete eklemede de sunucu kontrol ediyor

Pancar seçilince bidonun suyu kırmızı olur. Bu renk kilitlenmeli.

Şu an pancar seçilince salamura kırmızı suya çekiliyor, fakat müşteri rengi yeniden değiştirebiliyor. Ekranda da “Dilerseniz değiştirebilirsiniz.” yazıyor.

Beklenen davranış:

- Pancar bidondayken su rengi kırmızı kalmalı.
- Pancar seçiliyken müşteri su rengini beyaza veya başka bir renge çevirememeli.
- Pancar çıkınca kilit kalkmalı ve önceki su rengi seçimine dönülebilmeli.
- Kilit hem yapıcı ekranında hem sepete eklerken geçerli olmalı.

## Arama — exact search yerine ürün başlığından aransın

Durum: yapıldı, yayında (PR #20) — yalnızca ürün başlığında, kelime sırası ve Türkçe harf farkı gözetmeden arıyor

Arama özelliği exact search ile çalışmamalı. Arama ürün başlığından yapılmalı.

Şu an vitrin araması ürün adının yanında açıklama, marka adı ve SKU içinde de eşleşme arıyor. Eşleşme, yazılan metnin alanın içinde geçmesine bakıyor.

Beklenen davranış:

- Arama ürün başlığına göre sonuç vermeli.
- Tam metin eşleşmesi beklenmemeli; başlıkta geçen ifade yeterli olmalı.
- Açıklama, marka adı ve SKU eşleşmesi vitrin aramasında sonuç üretmemeli.
- Aynı kural hem üstteki canlı aramada hem `/ara` sonuç sayfasında geçerli olmalı.

## Alt bilgi — “Kırılmaz Ambalaj” yazısından hava yastığı ifadesi silinsin

Durum: yapıldı, yayında (PR #20)

Alt bilgideki “Kırılmaz Ambalaj” yazısında hava yastığı alanı silinmeli.

Şu an bu blokta başlık “Kırılmaz Ambalaj”, alt satır “Özel hava yastıklı koli” olarak duruyor. Yer: `src/components/storefront/site-footer.tsx`.

Beklenen davranış:

- “Kırılmaz Ambalaj” başlığı kalmalı.
- Alt satırdaki hava yastığı ifadesi görünmemeli.
- Bu değişiklik alt bilgideki bu yazı için geçerli.

## Ürün listeleri — filtreleme admin panelinden kontrol edilsin

Durum: yapıldı, yayında (PR #20) — Admin → Nitelikler → Vitrin filtreleri (marka, fiyat); nitelikler kendi "Vitrin filtresi" ayarıyla

Ürün listelerindeki filtreleme özelliği kontrollü olmalı. Hangi filtrelerin görüneceği admin panelinden ayarlanabilmeli.

Şu an kategori ve arama listelerinde marka, nitelik ve fiyat filtreleri gösteriliyor. Nitelikler için admin panelinde, Nitelikler bölümünde “Vitrinde filtre olarak göster” seçeneği var. Marka ve fiyat filtreleri için ayrı bir açma / kapama kontrolü yok.

Beklenen davranış:

- Ürün listelerindeki filtreler admin panelinden yönetilebilmeli.
- Panelden kapatılan filtre vitrinde görünmemeli.
- Panelden açılan filtre kategori ve arama listelerinde kullanılabilmeli.
- Nitelik filtrelerinin yanında marka ve fiyat filtreleri de panelden kontrol edilebilmeli.
- Ayar hem masaüstü filtre panelinde hem mobil filtre çekmecesinde geçerli olmalı.

## Ürün sıralama — sürükle-bırak

Durum: yapıldı, yayında (PR #21)

Admin → Ürünler → Ürün sıralama ekranında ürünler sürüklenerek sıralanabilmeli.

Yapılan:

- Her satırın solundaki tutamaçtan (⠿) sürükleyerek sıra değişiyor; fare ve dokunmatik çalışıyor.
- Sürükleme yalnızca tutamaçtan başlıyor; mobilde sayfa kaydırma ve ok butonları (en üste / yukarı / aşağı / en alta) bozulmuyor.
- Kayıt eskisi gibi "Sıralamayı kaydet" ile; vitrindeki "Önerilen" sırası bu düzen.

## Açık kalanlar

- Kart ile ödeme canlıda kapalı: Cloudflare'de `PAYTR_MERCHANT_ID`, `PAYTR_MERCHANT_KEY`, `PAYTR_MERCHANT_SALT` gizli anahtarları tanımlanmalı. Sonra Admin → Ödeme Ayarları'ndan mod seçilir.
- Yasal sayfa şablonlarında (`src/modules/content/legal-templates.ts`) hâlâ "hava yastıklı ambalaj" ve "3, 5 veya 10 kg bidon" ifadeleri geçiyor; güncel bidon boyutlarıyla (1 / 2 / 3 kg) uyumlu hale getirilmeli mi karar verilmeli.
- Telefonda dokunarak sürükle-bırak sıralama gerçek cihazda denenmedi.
- Cloudflare Workers Builds PR dallarında başarısız görünüyor (main derlemeleri başarılı); PR önizleme derleme ayarı kontrol edilmeli.

