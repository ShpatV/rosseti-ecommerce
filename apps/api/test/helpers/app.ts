import { buildApp } from '../../src/app.js';
import { loadConfig, type AppConfig } from '../../src/config/env.js';
import type { JobPublisher } from '../../src/jobs/queue.js';
import type { PrismaClient } from '../../src/db/client.js';
import type { QuestionReader } from '../../src/modules/assistant/question-reader.js';
import type { GoogleIdentity } from '../../src/modules/customers/google.js';
import { TEST_DATABASE_URL, TEST_JWT_SECRET } from './test-env.js';

export class RecordingPublisher implements JobPublisher {
  jobs: { name: string; data: unknown }[] = [];
  async publish(_tx: unknown, name: string, data: object): Promise<void> {
    this.jobs.push({ name, data });
  }
}

export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  return loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: TEST_DATABASE_URL,
    JWT_SECRET: TEST_JWT_SECRET,
    LOG_LEVEL: 'silent',
    RATE_LIMIT_MAX: '1000',
    CHECKOUT_RATE_LIMIT_MAX: '1000',
    LOGIN_RATE_LIMIT_MAX: '1000',
    ASSISTANT_RATE_LIMIT_MAX: '1000',
    ...overrides,
  });
}

export async function buildTestApp(
  prisma: PrismaClient,
  opts: {
    config?: AppConfig;
    jobs?: JobPublisher;
    google?: GoogleIdentity;
    questionReader?: QuestionReader;
  } = {},
) {
  const app = await buildApp({
    config: opts.config ?? testConfig(),
    prisma,
    jobs: opts.jobs ?? new RecordingPublisher(),
    google: opts.google,
    questionReader: opts.questionReader,
  });
  await app.ready();
  return app;
}
