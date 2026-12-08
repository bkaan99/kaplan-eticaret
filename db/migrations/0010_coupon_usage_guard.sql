-- Kupon kullanım sayacı limiti aşamaz. Kupon hakkı sipariş oluşturulurken, sipariş ile aynı
-- batch'te ayrılır; limit doluysa bu kural batch'in tamamını geri alır. Böylece eşzamanlı
-- siparişler `maxUses` sınırını geçemez (D1'de satır kilidi/interaktif transaction yok).
-- Yalnızca sayaç ARTARKEN çalışır: iptal/iade ile geri verme ve yönetici düzenlemeleri etkilenmez.
CREATE TRIGGER "Coupon_usage_guard"
BEFORE UPDATE OF "usedCount" ON "Coupon"
WHEN NEW."usedCount" > OLD."usedCount"
  AND NEW."maxUses" IS NOT NULL
  AND NEW."usedCount" > NEW."maxUses"
BEGIN
  SELECT RAISE(ABORT, 'KUPON_LIMIT');
END;
