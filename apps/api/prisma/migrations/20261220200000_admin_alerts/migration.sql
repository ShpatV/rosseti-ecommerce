-- Admin bell: per-person "last opened" marker.
ALTER TABLE "StaffUser" ADD COLUMN "alertsSeenAt" TIMESTAMP(3);

-- Shop alert emails: recipient and which alerts are on (validated by alertSettingsSchema).
ALTER TABLE "StoreSettings" ADD COLUMN "alertSettings" JSONB;
