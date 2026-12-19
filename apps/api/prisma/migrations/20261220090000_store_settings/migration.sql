-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "deliveryFeeCents" INTEGER NOT NULL,
    "freeDeliveryFromCents" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id"),
    -- Singleton: exactly one settings row.
    CONSTRAINT "StoreSettings_singleton" CHECK ("id" = 1),
    -- Money is integer euro cents; same bounds as the API validation.
    CONSTRAINT "StoreSettings_deliveryFee_range" CHECK ("deliveryFeeCents" BETWEEN 0 AND 10000),
    CONSTRAINT "StoreSettings_freeFrom_range" CHECK ("freeDeliveryFromCents" BETWEEN 0 AND 10000000)
);
