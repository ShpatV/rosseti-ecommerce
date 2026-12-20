-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('AWAITING', 'ATTEMPTING', 'FAILED', 'PAID', 'REFUNDED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'AWAITING';

-- CreateTable
CREATE TABLE "PaymentAttempt" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "method" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reason" TEXT,
    "reference" TEXT,
    "provider" TEXT,
    "eventId" TEXT,
    "actorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAttempt_orderId_createdAt_idx" ON "PaymentAttempt"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentAttempt_status_createdAt_idx" ON "PaymentAttempt"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_provider_eventId_key" ON "PaymentAttempt"("provider", "eventId");

-- CreateIndex
CREATE INDEX "Order_paymentStatus_createdAt_idx" ON "Order"("paymentStatus", "createdAt");

-- AddForeignKey
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing orders: delivered (paid at the door) or marked paid count as paid.
UPDATE "Order" SET "paymentStatus" = 'PAID', "paidAt" = "updatedAt" WHERE "status" IN ('PAID', 'DELIVERED');
UPDATE "Order" SET "paymentStatus" = 'CANCELLED' WHERE "status" = 'CANCELLED';

ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_amount_check" CHECK ("amountCents" > 0);
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_method_check" CHECK ("method" IN ('COD', 'CARD_POS', 'CARD_ONLINE'));

-- Visible exactly when the order is (the subquery is itself filtered by RLS).
ALTER TABLE "PaymentAttempt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PaymentAttempt" FORCE ROW LEVEL SECURITY;
CREATE POLICY payment_attempt_isolation ON "PaymentAttempt"
  USING (EXISTS (SELECT 1 FROM "Order" o WHERE o."id" = "orderId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "Order" o WHERE o."id" = "orderId"));
