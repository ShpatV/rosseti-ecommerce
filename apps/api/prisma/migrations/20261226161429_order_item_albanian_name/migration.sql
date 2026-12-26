-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "productNameSq" TEXT;

-- Orders placed before this: use the product's Albanian name, unless the
-- product was renamed since (then the English snapshot stays the truth).
UPDATE "OrderItem" oi
SET "productNameSq" = p."nameSq"
FROM "ProductVariant" v
JOIN "Product" p ON p."id" = v."productId"
WHERE v."id" = oi."variantId" AND p."name" = oi."productName" AND p."nameSq" IS NOT NULL;
