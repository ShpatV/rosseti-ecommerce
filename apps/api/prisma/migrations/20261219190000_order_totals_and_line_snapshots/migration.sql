-- Order totals breakdown and an idempotency key for safe checkout retries.
ALTER TABLE "Order"
  ADD COLUMN "subtotalCents" INTEGER,
  ADD COLUMN "discountCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "deliveryCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "idempotencyKey" UUID;

-- Existing orders had no delivery or discount: subtotal = total.
UPDATE "Order" SET "subtotalCents" = "totalCents";
ALTER TABLE "Order" ALTER COLUMN "subtotalCents" SET NOT NULL;

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_amounts_nonnegative"
    CHECK ("subtotalCents" >= 0 AND "discountCents" >= 0 AND "deliveryCents" >= 0
           AND "totalCents" >= 0),
  ADD CONSTRAINT "Order_total_matches"
    CHECK ("totalCents" = "subtotalCents" - "discountCents" + "deliveryCents");

CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");

-- Snapshot of what was bought, so history survives renames and archiving.
ALTER TABLE "OrderItem"
  ADD COLUMN "productName" TEXT,
  ADD COLUMN "sku" TEXT,
  ADD COLUMN "size" TEXT,
  ADD COLUMN "color" TEXT;

UPDATE "OrderItem" oi
SET "productName" = p."name", "sku" = v."sku", "size" = v."size", "color" = v."color"
FROM "ProductVariant" v
JOIN "Product" p ON p."id" = v."productId"
WHERE v."id" = oi."variantId";

ALTER TABLE "OrderItem"
  ALTER COLUMN "productName" SET NOT NULL,
  ALTER COLUMN "sku" SET NOT NULL,
  ALTER COLUMN "size" SET NOT NULL,
  ALTER COLUMN "color" SET NOT NULL;
