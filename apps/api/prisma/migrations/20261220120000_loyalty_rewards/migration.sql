-- Normalised phone on orders, so a shopper's orders group together with or
-- without an account. Same rule as phoneKey() in loyalty.schemas.ts.
ALTER TABLE "Order" ADD COLUMN "customerPhoneKey" TEXT;

UPDATE "Order" SET "customerPhoneKey" = CASE
    WHEN d LIKE '00%' THEN substr(d, 3)
    WHEN d LIKE '0%' THEN '383' || substr(d, 2)
    ELSE d
  END
FROM (SELECT id AS oid, regexp_replace("customerPhone", '[^0-9]', '', 'g') AS d FROM "Order") p
WHERE "Order".id = p.oid;

ALTER TABLE "Order" ALTER COLUMN "customerPhoneKey" SET NOT NULL;

-- Personal (loyalty) codes.
ALTER TABLE "Promotion" ADD COLUMN     "emailTo" TEXT,
ADD COLUMN     "emailedAt" TIMESTAMP(3),
ADD COLUMN     "locale" TEXT,
ADD COLUMN     "phoneKey" TEXT,
ADD CONSTRAINT "Promotion_locale_check" CHECK ("locale" IS NULL OR "locale" IN ('en', 'sq'));

ALTER TABLE "StoreSettings" ADD COLUMN     "loyaltyMinOrders" INTEGER NOT NULL DEFAULT 3,
ADD CONSTRAINT "StoreSettings_loyaltyMinOrders_range" CHECK ("loyaltyMinOrders" BETWEEN 1 AND 100);

-- CreateIndex
CREATE INDEX "Order_customerPhoneKey_createdAt_idx" ON "Order"("customerPhoneKey", "createdAt");

-- CreateIndex
CREATE INDEX "Promotion_phoneKey_createdAt_idx" ON "Promotion"("phoneKey", "createdAt");
