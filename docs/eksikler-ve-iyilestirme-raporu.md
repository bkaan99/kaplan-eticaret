# Kaplan Turşu E-Ticaret Platformu — Açık Eksikler ve Backlog

> **Son Güncelleme:** 10 Aralık 2026  
> **Durum:** Önceki denetimde tespit edilen tüm P1 (kritik) ve P2 (mimari/operasyonel) maddeler çözüldü ve kod tabanından doğrulandı. Aşağıda yalnızca ürün backlog'unda açık kalan P3 maddeleri yer almaktadır.

---

## 1. Açık Ürün Backlog'u (P3)

### 1.1. Müşteri Değerlendirme ve Yorum Motoru (Review Engine)
- **İlgili Dosya:** `src/app/(storefront)/page.tsx` (`CustomerReviews`)
- **Durum:**
  Anasayfadaki kullanıcı yorumları statik olarak kodlanmıştır. Gerçek müşterilerin teslim edilmiş siparişlerinden sonra ürüne puan (1-5 yıldız), fotoğraf ve yorum bırakabileceği interaktif bir altyapı bulunmamaktadır.
- **Öneri:**
  `Review` tablosu, admin panelinde onay/red mekanizması ve ürün detay sayfasında doğrulanmış alıcı (verified buyer) rozetli müşteri değerlendirme sekmesi geliştirilmelidir.

---

### 1.2. Canlı Kargo API Entegrasyonu (Yurtiçi, Aras, MNG)
- **İlgili Dosya:** `src/shared/shipping/carriers.ts`
- **Durum:**
  Kargo takip numaraları admin tarafından manuel girilmekte ve şablon URL üretilmektedir.
- **Öneri:**
  Kargo şirketlerinin SOAP/REST API'leri entegre edilerek sipariş kargolandığında otomatik barkod/irsaliye fişi basılması ve teslim edildi bilgisinin webhook ile anlık güncellenmesi sağlanmalıdır.

---

## 2. Özet Tablo

| Seviye | Konu | İlgili Alan | Tahmini Efor |
| :--- | :--- | :--- | :--- |
| 🟢 **P3** | Müşteri değerlendirme ve yorum motoru (Review Engine) | Yeni `Review` tablosu & modülü | 1-2 gün |
| 🟢 **P3** | Canlı kargo API entegrasyonu (Yurtiçi/Aras/MNG) | `src/integrations/shipping/` | 2-3 gün |
