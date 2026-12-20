-- Payment methods on/off and the low-stock level, edited in Admin > Settings.
ALTER TABLE "StoreSettings" ADD COLUMN     "cardOnDeliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "codEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lowStockThreshold" INTEGER NOT NULL DEFAULT 3,
ADD CONSTRAINT "StoreSettings_lowStockThreshold_range" CHECK ("lowStockThreshold" BETWEEN 1 AND 50),
ADD CONSTRAINT "StoreSettings_one_payment_method" CHECK ("codEnabled" OR "cardOnDeliveryEnabled");
