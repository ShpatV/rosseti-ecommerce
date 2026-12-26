-- CreateTable
CREATE TABLE "AssistantReading" (
    "key" VARCHAR(300) NOT NULL,
    "question" VARCHAR(300) NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "answerId" UUID,
    "query" JSONB,
    "count" INTEGER NOT NULL DEFAULT 1,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssistantReading_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "AssistantReading_lastAt_idx" ON "AssistantReading"("lastAt");
