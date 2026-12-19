import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
};

describe('loadConfig', () => {
  it('applies safe defaults', () => {
    const config = loadConfig(base);

    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(4000);
    expect(config.RATE_LIMIT_MAX).toBe(100);
    expect(config.CORS_ORIGINS).toEqual(['http://localhost:3000']);
    expect(config.RUN_JOBS_IN_API).toBe(true);
  });

  it('parses a comma-separated CORS origin list', () => {
    const config = loadConfig({ ...base, CORS_ORIGINS: 'https://a.com, https://b.com' });

    expect(config.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('refuses a JWT secret shorter than 32 characters', () => {
    expect(() => loadConfig({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('refuses to start without a database URL', () => {
    expect(() => loadConfig({ JWT_SECRET: base.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });

  it('refuses the example JWT secret in production', () => {
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: 'production',
        JWT_SECRET: 'change-me-to-a-long-random-secret-at-least-32-chars',
      }),
    ).toThrow(/JWT_SECRET/);
  });
});
