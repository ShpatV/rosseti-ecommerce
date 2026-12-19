import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { appRoleUrl, installQueueSchema, provisionAppRole } from '../../src/db/provision.js';

const APP_PASSWORD = 'rosseti_app_test_password';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

declare module 'vitest' {
  export interface ProvidedContext {
    /** Owner/superuser URL: setup, cleanup and assertions only. */
    databaseUrl: string;
    /** Least-privilege runtime role (rosseti_app): what the code under test uses. */
    appDatabaseUrl: string;
  }
}

async function ensureDatabaseExists(url: string): Promise<void> {
  const dbName = new URL(url).pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  admin.search = '';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      dbName,
    ]);
    if (!rowCount) await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  } finally {
    await client.end();
  }
}

/**
 * Integration tests run against a real PostgreSQL.
 * - Default: a throwaway Postgres container via Testcontainers (needs Docker).
 * - If TEST_DATABASE_URL is set, that database is used instead (no Docker needed).
 */
export default async function setup(project: TestProject) {
  let databaseUrl = process.env.TEST_DATABASE_URL;
  let stop: (() => Promise<unknown>) | undefined;

  if (databaseUrl) {
    await ensureDatabaseExists(databaseUrl);
  } else {
    const { PostgreSqlContainer } = await import('@testcontainers/postgresql');
    const container = await new PostgreSqlContainer('postgres:16-alpine')
      .withDatabase('rosseti_test')
      .withUsername('rosseti')
      .withPassword('rosseti')
      .start();
    databaseUrl = container.getConnectionUri();
    stop = () => container.stop();
  }

  execSync('pnpm exec prisma migrate deploy', {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });

  await installQueueSchema(databaseUrl);
  await provisionAppRole(databaseUrl, APP_PASSWORD);

  project.provide('databaseUrl', databaseUrl);
  project.provide('appDatabaseUrl', appRoleUrl(databaseUrl, APP_PASSWORD));

  return async () => {
    await stop?.();
  };
}
