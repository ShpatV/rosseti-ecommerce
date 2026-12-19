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
    /** Run background jobs inside the API (default, no extra service). */
    RUN_JOBS_IN_API: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    TRUST_PROXY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((env, ctx) => {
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
