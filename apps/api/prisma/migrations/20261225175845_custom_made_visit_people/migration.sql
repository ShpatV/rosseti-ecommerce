-- AlterTable
ALTER TABLE "CustomRequest" ADD COLUMN     "people" JSONB,
ADD COLUMN     "visitOn" DATE,
ADD COLUMN     "visitTime" TEXT;

-- COPY: the shop copies a suit that fits. TEAM: a list of people and sizes.
ALTER TABLE "CustomRequest" DROP CONSTRAINT "CustomRequest_method_check";
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_method_check" CHECK ("measureMethod" IN ('SHOP', 'COPY', 'SELF', 'SIZE', 'TEAM'));
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_people_check" CHECK (("measureMethod" = 'TEAM') = ("people" IS NOT NULL));
ALTER TABLE "CustomRequest" ADD CONSTRAINT "CustomRequest_visit_check" CHECK (("visitOn" IS NULL) = ("visitTime" IS NULL) AND ("visitTime" IS NULL OR "visitTime" IN ('morning', 'afternoon')));
