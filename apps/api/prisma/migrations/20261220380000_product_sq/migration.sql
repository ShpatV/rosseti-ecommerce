-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "descriptionSq" TEXT,
ADD COLUMN     "detailsSq" TEXT,
ADD COLUMN     "nameSq" TEXT;

-- CreateIndex
CREATE INDEX "Product_nameSq_trgm_idx" ON "Product" USING GIN ("nameSq" gin_trgm_ops);

