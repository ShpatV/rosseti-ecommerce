-- Shop details and email look, edited in Admin > Settings (validated by the API).
ALTER TABLE "StoreSettings" ADD COLUMN     "emailLook" JSONB,
ADD COLUMN     "shopProfile" JSONB;

-- Admin wording for customer emails. No row = built-in text.
CREATE TABLE "EmailTemplate" (
    "kind" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("kind","locale"),
    CONSTRAINT "EmailTemplate_kind_check" CHECK ("kind" IN ('ORDER_CONFIRMATION', 'ORDER_SHIPPED', 'ORDER_DELIVERED', 'ORDER_CANCELLED', 'LOYALTY_REWARD')),
    CONSTRAINT "EmailTemplate_locale_check" CHECK ("locale" IN ('en', 'sq')),
    CONSTRAINT "EmailTemplate_subject_length" CHECK (char_length("subject") BETWEEN 1 AND 200),
    CONSTRAINT "EmailTemplate_body_length" CHECK (char_length("body") BETWEEN 1 AND 2000)
);
