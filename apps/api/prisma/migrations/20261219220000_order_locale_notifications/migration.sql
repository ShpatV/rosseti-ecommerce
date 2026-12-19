-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('ORDER_CONFIRMATION', 'SHOP_NEW_ORDER', 'ORDER_SHIPPED', 'ORDER_DELIVERED', 'ORDER_CANCELLED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "locale" VARCHAR(5) NOT NULL DEFAULT 'en';

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Notification_orderId_kind_key" ON "Notification"("orderId", "kind");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only the two storefront languages.
ALTER TABLE "Order" ADD CONSTRAINT "Order_locale_check" CHECK ("locale" IN ('en', 'sq'));

-- Notifications are back-office/system data: never visible to a shopper session.
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_privileged ON "Notification"
  USING (app_is_privileged())
  WITH CHECK (app_is_privileged());
