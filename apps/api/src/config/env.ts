import { z } from 'zod';

const EXAMPLE_SECRET = 'change-me-to-a-long-random-secret-at-least-32-chars';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string({ error: 'DATABASE_URL is required' }).url('DATABASE_URL must be a URL'),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required' })
      .min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('15m'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((v) =>
        v
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      ),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
    RATE_LIMIT_WINDOW: z.string().default('1 minute'),
    // Shared secret the storefront server sends on catalog reads (SSR shares one IP).
    INTERNAL_API_TOKEN: z.string().min(32).optional(),
    // Bearer token for GET /metrics (Prometheus). Unset: open in development and
    // test, switched off (404) in staging and production.
    METRICS_TOKEN: z.string().min(32).optional(),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    /** Staff sessions last a working day; customers use JWT_EXPIRES_IN. */
    STAFF_SESSION_HOURS: z.coerce.number().int().positive().max(24).default(8),
    /** e.g. .rosseti-ks.com so the API cookie is visible to the storefront domain. */
    COOKIE_DOMAIN: z.string().optional(),
    /** Delivery fee in euro cents (0 = free delivery). */
    DELIVERY_FEE_CENTS: z.coerce.number().int().min(0).max(100_00).default(0),
    /** Free delivery from this bag subtotal in cents (0 = no threshold). */
    FREE_DELIVERY_FROM_CENTS: z.coerce.number().int().min(0).default(0),
    /** Shopper sessions stay signed in this long. */
    CUSTOMER_SESSION_DAYS: z.coerce.number().int().positive().max(90).default(30),
    CHECKOUT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    /** Chat questions one IP may ask per minute. */
    ASSISTANT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    /** Google Gemini, for chat questions our own answers miss. Unset: the chat works without it. */
    GEMINI_API_KEY: z
      .string()
      .trim()
      .transform((key) => key || undefined)
      .optional(),
    GEMINI_MODEL: z
      .string()
      .regex(/^[a-z0-9.-]+$/)
      .default('gemini-3.5-flash-lite'),
    /** Run background jobs inside the API (default, no extra service). */
    RUN_JOBS_IN_API: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    /** Product photos: local disk (served by the API at /media) or an S3-compatible bucket (R2). */
    MEDIA_STORAGE: z.enum(['local', 's3']).default('local'),
    MEDIA_DIR: z.string().default('./media'),
    /** Public base URL of stored photos: /media locally, the R2/CDN domain in production. */
    MEDIA_PUBLIC_URL: z.string().default('/media'),
    MEDIA_MAX_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .max(50 * 1024 * 1024)
      .default(15 * 1024 * 1024),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().default('auto'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    /** Order emails. Unset: emails are only logged (no contents). Locally: Mailpit. */
    SMTP_URL: z.string().url().optional(),
    MAIL_FROM: z.string().default('Rosseti <orders@rosseti-ks.com>'),
    /** Where new-order alerts go (unset = no alert). */
    SHOP_NOTIFY_EMAIL: z.email().optional(),
    /** Public storefront URL, for links in emails. */
    SHOP_URL: z.string().url().default('http://localhost:3000'),
    /** Public URL of this API, for the Google sign-in return address. */
    API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
    /** "Sign in with Google" (OAuth client from Google Cloud). Unset: the button is hidden. */
    GOOGLE_CLIENT_ID: z
      .string()
      .trim()
      .transform((v) => v || undefined)
      .optional(),
    GOOGLE_CLIENT_SECRET: z
      .string()
      .trim()
      .transform((v) => v || undefined)
      .optional(),
    TRUST_PROXY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((env, ctx) => {
    if (env.MEDIA_STORAGE === 's3') {
      for (const key of [
        'S3_ENDPOINT',
        'S3_BUCKET',
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
      ] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when MEDIA_STORAGE=s3`,
          });
        }
      }
      if (!/^https:\/\//.test(env.MEDIA_PUBLIC_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['MEDIA_PUBLIC_URL'],
          message:
            'MEDIA_PUBLIC_URL must be the https URL of the bucket or CDN when MEDIA_STORAGE=s3',
        });
      }
    }
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_SECRET'],
        message: 'Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither',
      });
    }
    const deployed = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
    if (deployed && env.JWT_SECRET === EXAMPLE_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must not be the example value outside development',
      });
    }
  });

export type AppConfig = z.output<typeof envSchema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
