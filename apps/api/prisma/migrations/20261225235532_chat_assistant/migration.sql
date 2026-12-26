-- AlterTable
ALTER TABLE "StoreSettings" ADD COLUMN     "assistant" JSONB;

-- CreateTable
CREATE TABLE "AssistantAnswer" (
    "id" UUID NOT NULL,
    "questionEn" VARCHAR(200) NOT NULL,
    "questionSq" VARCHAR(200) NOT NULL,
    "wordingsEn" TEXT[],
    "wordingsSq" TEXT[],
    "answerEn" TEXT NOT NULL,
    "answerSq" TEXT NOT NULL,
    "linkHref" VARCHAR(200),
    "suggested" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistantAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssistantMiss" (
    "id" UUID NOT NULL,
    "key" VARCHAR(300) NOT NULL,
    "question" VARCHAR(300) NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssistantMiss_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistantAnswer_sortOrder_createdAt_idx" ON "AssistantAnswer"("sortOrder", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AssistantMiss_key_key" ON "AssistantMiss"("key");

-- CreateIndex
CREATE INDEX "AssistantMiss_count_lastAt_idx" ON "AssistantMiss"("count" DESC, "lastAt" DESC);

-- CreateIndex
CREATE INDEX "AssistantMiss_lastAt_idx" ON "AssistantMiss"("lastAt");
