-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "address" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "failedLogins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "lockedUntil" TIMESTAMP(3);


-- Emails are compared case-insensitively by storing them lower-case.
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_email_lowercase" CHECK ("email" = lower("email"));
