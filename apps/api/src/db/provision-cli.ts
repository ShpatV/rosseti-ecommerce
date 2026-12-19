import './load-env.js';
import { installQueueSchema, provisionAppRole } from './provision.js';

/**
 * Run after `prisma migrate deploy`, with the migrator/owner credentials:
 *   MIGRATION_DATABASE_URL=... APP_DB_PASSWORD=... pnpm db:provision
 */
const adminUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
const appPassword = process.env.APP_DB_PASSWORD;
if (!adminUrl || !appPassword) {
  console.error('MIGRATION_DATABASE_URL (or DATABASE_URL) and APP_DB_PASSWORD are required');
  process.exit(1);
}
await installQueueSchema(adminUrl);
await provisionAppRole(adminUrl, appPassword);
console.warn('Database provisioned: pg-boss schema installed, rosseti_app grants applied.');
