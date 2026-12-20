-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "altSq" TEXT,
ADD COLUMN     "ctaLabelSq" TEXT,
ADD COLUMN     "focusX" SMALLINT NOT NULL DEFAULT 50,
ADD COLUMN     "focusY" SMALLINT NOT NULL DEFAULT 50,
ADD COLUMN     "subtitleSq" TEXT,
ADD COLUMN     "titleSq" TEXT;

-- CreateTable
CREATE TABLE "HomePage" (
    "id" SMALLINT NOT NULL DEFAULT 1,
    "sections" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomePage_pkey" PRIMARY KEY ("id")
);


ALTER TABLE "Banner" ADD CONSTRAINT "Banner_focus_check"
  CHECK ("focusX" BETWEEN 0 AND 100 AND "focusY" BETWEEN 0 AND 100);
ALTER TABLE "HomePage" ADD CONSTRAINT "HomePage_single_row" CHECK ("id" = 1);
