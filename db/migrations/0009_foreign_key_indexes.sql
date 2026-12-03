-- İlişki (foreign key) sütunlarında eksik indeksler: join, silme ve sayım sorguları tam tarama yapmasın.
CREATE INDEX "UserRole_roleId_idx" ON "UserRole" ("roleId");
CREATE INDEX "Customer_groupId_idx" ON "Customer" ("groupId");
CREATE INDEX "VariantOptionValue_optionValueId_idx" ON "VariantOptionValue" ("optionValueId");
CREATE INDEX "ProductImage_optionValueId_idx" ON "ProductImage" ("optionValueId");
CREATE INDEX "RelatedProduct_relatedProductId_idx" ON "RelatedProduct" ("relatedProductId");
CREATE INDEX "VariantGroupPrice_groupId_idx" ON "VariantGroupPrice" ("groupId");
CREATE INDEX "TierPrice_groupId_idx" ON "TierPrice" ("groupId");
CREATE INDEX "CartItem_variantId_idx" ON "CartItem" ("variantId");
CREATE INDEX "StockReservation_orderId_idx" ON "StockReservation" ("orderId");
CREATE INDEX "WishlistItem_productId_idx" ON "WishlistItem" ("productId");
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem" ("variantId");
CREATE INDEX "ReturnRequestItem_returnRequestId_idx" ON "ReturnRequestItem" ("returnRequestId");
CREATE INDEX "ReturnRequestItem_orderItemId_idx" ON "ReturnRequestItem" ("orderItemId");
CREATE INDEX "MenuItem_parentId_idx" ON "MenuItem" ("parentId");
