-- Banner konumu: HERO = ana sayfanın üstündeki büyük slayt, PROMO = alttaki kampanya kartı.
-- Mevcut kayıtlar kampanya kartı olarak kalır.
ALTER TABLE "Banner" ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'PROMO';
ALTER TABLE "Banner" ADD COLUMN "eyebrow" TEXT;
ALTER TABLE "Banner" ADD COLUMN "highlight" TEXT;
ALTER TABLE "Banner" ADD COLUMN "description" TEXT;
ALTER TABLE "Banner" ADD COLUMN "ctaLabel" TEXT;
ALTER TABLE "Banner" ADD COLUMN "secondaryLinkUrl" TEXT;
ALTER TABLE "Banner" ADD COLUMN "secondaryCtaLabel" TEXT;
CREATE INDEX "Banner_placement_sortOrder_idx" ON "Banner" ("placement", "sortOrder");

-- Koddaki sabit slaytlar panelden düzenlenebilsin diye kayıt olarak taşınır.
INSERT INTO "Banner" ("id", "placement", "title", "highlight", "eyebrow", "description", "imageUrl", "linkUrl", "ctaLabel", "secondaryLinkUrl", "secondaryCtaLabel", "sortOrder", "isActive") VALUES
  ('hero-dogal-tursular', 'HERO', 'Doğal Sabır,', 'Gerçek Çıtırlık.', '1986''DAN BERİ · GELENEKSEL FERMANTASYON', 'Mevsiminde toplanan sebzeler, Çankırı kaya tuzu ve sarımsakla meşe fıçılarda ağır ağır dinlendirilir. Asırlık ev lezzeti sofranızda.', '/images/hero/hero-tursu-kavanozlar.jpg', '/ara', 'Hemen Alışverişe Başla', '/kategori/klasik-tursular', 'Klasik Turşular', 0, 1),
  ('hero-hediye-sandiklari', 'HERO', 'Sofralara Asırlık', 'Gurme Dokunuş.', 'ÖZEL AHŞAP KUTU · HEDİYELİK KOLEKSİYON', 'Kaplan Turşu''nun en sevilen 6 çeşit ev turşusu ve katkısız şalgamı bir arada. Kırılmaz ahşap kutu ve korumalı ambalaj güvencesiyle.', '/images/hero/hero-gift-boxes.jpg', '/kategori/hediye-kutulari', 'Hediye Paketlerini Keşfet', '/kendi-tursunu-yap', 'Kendi Turşunu Yap', 1, 1),
  ('hero-acili-salgam', 'HERO', 'Katkısız, Hakiki', 'Adana Şalgamı.', 'MOR HAVUÇ VE EKŞİ MAYA İLE 45 GÜN FERMANTE', 'Tarsus ve Çukurova mor havuçlarından, hiçbir yapay asit veya renklendirici olmadan üretilen probiyotik zengini şalgam suyu.', '/images/hero/hero-salgam.jpg', '/kategori/salgam-ve-tursu-suyu', 'Şalgam Çeşitlerini İncele', '/ara', 'Tüm Ürünler', 2, 1);
