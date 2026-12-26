-- CreateTable
CREATE TABLE "ProductViewHourly" (
    "productId" UUID NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "views" INTEGER NOT NULL,

    CONSTRAINT "ProductViewHourly_pkey" PRIMARY KEY ("productId","hour")
);

-- CreateTable
CREATE TABLE "ProductCoView" (
    "productAId" UUID NOT NULL,
    "productBId" UUID NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "ProductCoView_pkey" PRIMARY KEY ("productAId","productBId")
);

-- CreateIndex
CREATE INDEX "ProductViewHourly_hour_idx" ON "ProductViewHourly"("hour");

-- CreateIndex
CREATE INDEX "ProductCoView_productBId_idx" ON "ProductCoView"("productBId");

-- AddForeignKey
ALTER TABLE "ProductViewHourly" ADD CONSTRAINT "ProductViewHourly_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCoView" ADD CONSTRAINT "ProductCoView_productAId_fkey" FOREIGN KEY ("productAId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductCoView" ADD CONSTRAINT "ProductCoView_productBId_fkey" FOREIGN KEY ("productBId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
