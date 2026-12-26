-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "fit" VARCHAR(20),
ADD COLUMN     "modelHeightCm" SMALLINT,
ADD COLUMN     "modelSize" VARCHAR(30),
ADD COLUMN     "saleEndsAt" TIMESTAMP(3),
ADD COLUMN     "salePriceCents" INTEGER,
ADD COLUMN     "saleStartsAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "color" VARCHAR(40);

-- AlterTable
ALTER TABLE "StoreSettings" ADD COLUMN     "deliveryDaysMax" SMALLINT,
ADD COLUMN     "deliveryDaysMin" SMALLINT;

-- CreateTable
CREATE TABLE "ProductLook" (
    "productId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductLook_pkey" PRIMARY KEY ("productId","itemId")
);

-- CreateTable
CREATE TABLE "ProductReview" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "authorName" VARCHAR(60) NOT NULL,
    "rating" SMALLINT NOT NULL,
    "body" VARCHAR(1500),
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductLook_itemId_idx" ON "ProductLook"("itemId");

-- CreateIndex
CREATE INDEX "ProductReview_productId_status_createdAt_idx" ON "ProductReview"("productId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ProductReview_status_createdAt_idx" ON "ProductReview"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProductReview_orderId_productId_key" ON "ProductReview"("orderId", "productId");

-- AddForeignKey
ALTER TABLE "ProductLook" ADD CONSTRAINT "ProductLook_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductLook" ADD CONSTRAINT "ProductLook_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma cannot express.
ALTER TABLE "Product" ADD CONSTRAINT "Product_sale_below_price"
  CHECK ("salePriceCents" IS NULL OR ("salePriceCents" >= 0 AND "salePriceCents" < "priceCents"));
ALTER TABLE "Product" ADD CONSTRAINT "Product_sale_dates_ordered"
  CHECK ("saleStartsAt" IS NULL OR "saleEndsAt" IS NULL OR "saleStartsAt" < "saleEndsAt");
ALTER TABLE "ProductLook" ADD CONSTRAINT "ProductLook_not_itself" CHECK ("productId" <> "itemId");
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
