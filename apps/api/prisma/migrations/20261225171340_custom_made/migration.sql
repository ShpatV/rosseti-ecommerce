-- CreateEnum
CREATE TYPE "CustomRequestStatus" AS ENUM ('NEW', 'PRICED', 'ACCEPTED', 'DEPOSIT_PAID', 'IN_PROGRESS', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "CustomMadeOptions" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "options" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomMadeOptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomRequest" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "accessKey" UUID NOT NULL,
    "idempotencyKey" UUID NOT NULL,
    "status" "CustomRequestStatus" NOT NULL DEFAULT 'NEW',
    "customerId" UUID,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerEmail" TEXT,
    "customerCity" TEXT,
    "locale" VARCHAR(5) NOT NULL DEFAULT 'en',
    "garment" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "design" JSONB NOT NULL,
    "measureMethod" TEXT NOT NULL,
    "measurements" JSONB NOT NULL,
    "notes" TEXT,
    "wantedBy" DATE,
    "estimateCents" INTEGER,
    "priceCents" INTEGER,
    "depositCents" INTEGER,
    "depositPaidAt" TIMESTAMP(3),
    "shopMessage" TEXT,
    "changeRequest" TEXT,
    "staffNote" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomRequestFile" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "content" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomRequestFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomRequest_number_key" ON "CustomRequest"("number");

-- CreateIndex
CREATE UNIQUE INDEX "CustomRequest_accessKey_key" ON "CustomRequest"("accessKey");

-- CreateIndex
CREATE UNIQUE INDEX "CustomRequest_idempotencyKey_key" ON "CustomRequest"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CustomRequest_status_createdAt_idx" ON "CustomRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CustomRequest_customerId_createdAt_idx" ON "CustomRequest"("customerId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CustomRequestFile_requestId_idx" ON "CustomRequestFile"("requestId");

-- AddForeignKey
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomRequestFile" ADD CONSTRAINT "CustomRequestFile_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "CustomRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Request numbers start at RKM-1001.
ALTER SEQUENCE "CustomRequest_number_seq" RESTART WITH 1001;

ALTER TABLE "CustomMadeOptions" ADD CONSTRAINT "CustomMadeOptions_single_row" CHECK ("id" = 1);
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_method_check"
  CHECK ("measureMethod" IN ('SHOP', 'SELF', 'SIZE'));
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_quantity_check"
  CHECK ("quantity" BETWEEN 1 AND 500);
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_price_check"
  CHECK (("priceCents" IS NULL OR "priceCents" > 0)
     AND ("depositCents" IS NULL OR ("depositCents" >= 0 AND "depositCents" <= "priceCents")));
ALTER TABLE "CustomRequestFile" ADD CONSTRAINT "CustomRequestFile_kind_check"
  CHECK ("kind" IN ('LOGO', 'INSPIRATION'));

-- Contact details and body measurements: same isolation as orders.
ALTER TABLE "CustomRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomRequest" FORCE ROW LEVEL SECURITY;
CREATE POLICY custom_request_isolation ON "CustomRequest"
  USING (app_is_privileged() OR "customerId" = app_customer_id())
  WITH CHECK (app_is_privileged() OR "customerId" = app_customer_id());

-- Visible exactly when the request is (the subquery is itself filtered by RLS).
ALTER TABLE "CustomRequestFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomRequestFile" FORCE ROW LEVEL SECURITY;
CREATE POLICY custom_request_file_isolation ON "CustomRequestFile"
  USING (EXISTS (SELECT 1 FROM "CustomRequest" r WHERE r."id" = "requestId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "CustomRequest" r WHERE r."id" = "requestId"));
