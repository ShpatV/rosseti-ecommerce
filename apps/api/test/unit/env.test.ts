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

  it('needs both Google sign-in values, or neither', () => {
    expect(loadConfig(base).GOOGLE_CLIENT_ID).toBeUndefined();
    expect(() => loadConfig({ ...base, GOOGLE_CLIENT_ID: 'id' })).toThrow(/GOOGLE_CLIENT_SECRET/);
    expect(
      loadConfig({ ...base, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }),
    ).toMatchObject({ GOOGLE_CLIENT_ID: 'id', API_PUBLIC_URL: 'http://localhost:4000' });
  });

  it('treats empty Google values, as docker compose passes them, as not set', () => {
    const off = loadConfig({ ...base, GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: ' ' });
    expect(off.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(off.GOOGLE_CLIENT_SECRET).toBeUndefined();
    expect(() => loadConfig({ ...base, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: '' })).toThrow(
      /GOOGLE_CLIENT_SECRET/,
    );
  });

  it('treats an empty Gemini key, as docker compose passes it, as no key', () => {
    expect(loadConfig({ ...base, GEMINI_API_KEY: '' }).GEMINI_API_KEY).toBeUndefined();
    expect(loadConfig({ ...base, GEMINI_API_KEY: ' key ' }).GEMINI_API_KEY).toBe('key');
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

  it('stores photos on local disk by default and needs complete R2 settings for s3', () => {
    expect(loadConfig(base)).toMatchObject({ MEDIA_STORAGE: 'local', MEDIA_PUBLIC_URL: '/media' });
    expect(() => loadConfig({ ...base, MEDIA_STORAGE: 's3' })).toThrow(/S3_BUCKET/);
    const r2 = {
      ...base,
      MEDIA_STORAGE: 's3',
      S3_ENDPOINT: 'https://acc.r2.cloudflarestorage.com',
      S3_BUCKET: 'rosseti-media',
      S3_ACCESS_KEY_ID: 'id',
      S3_SECRET_ACCESS_KEY: 'secret',
    };
    expect(() => loadConfig(r2)).toThrow(/MEDIA_PUBLIC_URL/);
    expect(
      loadConfig({ ...r2, MEDIA_PUBLIC_URL: 'https://media.rosseti-ks.com' }).MEDIA_STORAGE,
    ).toBe('s3');
  });
});
