import 'dotenv/config';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://rosseti:rosseti@localhost:5432/rosseti_test?schema=public';

export const TEST_JWT_SECRET = 'test-secret-that-is-definitely-longer-than-32-characters';
