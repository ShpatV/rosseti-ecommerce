-- CreateTable
CREATE TABLE "InfoPage" (
    "slug" VARCHAR(40) NOT NULL,
    "titleEn" VARCHAR(120) NOT NULL,
    "titleSq" VARCHAR(120) NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodySq" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" UUID,

    CONSTRAINT "InfoPage_pkey" PRIMARY KEY ("slug")
);


-- Only the fixed set of pages the storefront links to.
ALTER TABLE "InfoPage" ADD CONSTRAINT "InfoPage_slug_check"
  CHECK ("slug" IN ('about', 'delivery', 'returns', 'size-guide', 'privacy', 'terms'));
ALTER TABLE "InfoPage" ADD CONSTRAINT "InfoPage_version_check" CHECK ("version" > 0);
