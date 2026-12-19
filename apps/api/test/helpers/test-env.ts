import { inject } from 'vitest';

/** Owner URL of the Postgres started (or chosen) by global-setup.ts. */
export const TEST_DATABASE_URL = inject('databaseUrl');
/** Same database as the least-privilege runtime role, so RLS and grants are exercised. */
export const TEST_APP_DATABASE_URL = inject('appDatabaseUrl');

export const TEST_JWT_SECRET = 'test-secret-that-is-definitely-longer-than-32-characters';
