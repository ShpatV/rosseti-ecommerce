-- CreateTable
CREATE TABLE "AssistantAiUse" (
    "day" DATE NOT NULL,
    "visitor" VARCHAR(64) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "AssistantAiUse_pkey" PRIMARY KEY ("day","visitor")
);
