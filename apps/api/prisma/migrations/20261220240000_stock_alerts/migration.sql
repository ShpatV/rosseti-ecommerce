-- CreateTable
CREATE TABLE "StockAlert" (
    "id" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),

    CONSTRAINT "StockAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StockAlert_variantId_notifiedAt_idx" ON "StockAlert"("variantId", "notifiedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StockAlert_variantId_email_key" ON "StockAlert"("variantId", "email");

-- AddForeignKey
ALTER TABLE "StockAlert" ADD CONSTRAINT "StockAlert_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "StockAlert" ADD CONSTRAINT "StockAlert_locale_check" CHECK ("locale" IN ('en', 'sq'));

-- Emails of people waiting for a size: back office and system only.
ALTER TABLE "StockAlert" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockAlert" FORCE ROW LEVEL SECURITY;
CREATE POLICY stock_alert_privileged ON "StockAlert"
  USING (app_is_privileged())
  WITH CHECK (app_is_privileged());

ALTER TABLE "EmailTemplate" DROP CONSTRAINT "EmailTemplate_kind_check";
ALTER TABLE "EmailTemplate" ADD CONSTRAINT "EmailTemplate_kind_check" CHECK ("kind" IN ('ORDER_CONFIRMATION', 'ORDER_SHIPPED', 'ORDER_DELIVERED', 'ORDER_CANCELLED', 'LOYALTY_REWARD', 'WELCOME', 'PASSWORD_RESET', 'BACK_IN_STOCK'));
