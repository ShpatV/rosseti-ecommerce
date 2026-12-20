-- Invoices: one gap-free-ish number per order, issued on first request.
CREATE SEQUENCE "invoice_number_seq" AS INTEGER START WITH 1;

ALTER TABLE "Order" ADD COLUMN "invoiceIssuedAt" TIMESTAMP(3),
ADD COLUMN "invoiceNumber" INTEGER;

CREATE UNIQUE INDEX "Order_invoiceNumber_key" ON "Order"("invoiceNumber");

ALTER TABLE "StoreSettings" ADD COLUMN "invoiceSettings" JSONB;
