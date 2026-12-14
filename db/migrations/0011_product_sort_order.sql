-- Vitrin ürün sırası: küçük değer önce gösterilir.
ALTER TABLE "Product" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "Product_sortOrder_idx" ON "Product" ("sortOrder");

-- Mevcut katalog, önceki varsayılan olan en yeniden eskiye sırayı korur.
UPDATE "Product" SET "sortOrder" = (
  SELECT COUNT(*) FROM "Product" AS newer
  WHERE newer."createdAt" > "Product"."createdAt"
     OR (newer."createdAt" = "Product"."createdAt" AND newer."id" > "Product"."id")
);
