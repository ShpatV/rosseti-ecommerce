import { z } from 'zod';

export const MIN_CUSTOMER_PASSWORD = 10;

const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{6,20}$/, 'Invalid phone number');

export const registerSchema = z.strictObject({
  email,
  password: z.string().min(MIN_CUSTOMER_PASSWORD).max(200),
  name: z.string().trim().min(1).max(120),
  phone: phone.optional(),
  /** Storefront language, for account emails. */
  locale: z.enum(['en', 'sq']).optional(),
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1).max(200),
});

export const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  phone: phone.nullable().optional(),
  address: z.string().trim().min(1).max(300).nullable().optional(),
  city: z.string().trim().min(1).max(100).nullable().optional(),
});

export const forgotPasswordSchema = z.strictObject({ email });

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(20).max(200),
  password: z.string().min(MIN_CUSTOMER_PASSWORD).max(200),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
