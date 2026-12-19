import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PgBoss } from 'pg-boss';

export const APP_ROLE = 'rosseti_app';
const grantsFile = fileURLToPath(new URL('../../prisma/sql/grant-app-role.sql', import.meta.url));

/** Installs/upgrades the pg-boss schema. Run with the migrator (owner) role. */
export async function installQueueSchema(adminUrl: string): Promise<void> {
  const boss = new PgBoss({
    connectionString: adminUrl,
    schema: 'pgboss',
    supervise: false,
    schedule: false,
  });
  await boss.start();
  await boss.stop({ graceful: false });
}

/** Creates (or updates the password of) the runtime role and applies grants. */
export async function provisionAppRole(adminUrl: string, appPassword: string): Promise<void> {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [
      APP_ROLE,
    ]);
    const verb = rowCount ? 'ALTER' : 'CREATE';
    const password = await client.query('SELECT quote_literal($1) AS q', [appPassword]);
    await client.query(
      `${verb} ROLE ${APP_ROLE} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD ${password.rows[0].q}`,
    );
    await client.query(await readFile(grantsFile, 'utf8'));
  } finally {
    await client.end();
  }
}

/** Same database URL, but logging in as the runtime role. */
export function appRoleUrl(adminUrl: string, appPassword: string): string {
  const url = new URL(adminUrl);
  url.username = APP_ROLE;
  url.password = appPassword;
  return url.toString();
}
