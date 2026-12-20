import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../auth/password.js';

const password = z.string().min(MIN_PASSWORD_LENGTH).max(200);
const email = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));

export const createStaffSchema = z.strictObject({
  email,
  name: z.string().trim().min(1).max(120),
  role: z.enum(['ADMIN', 'STAFF']),
  password,
});
export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(120).optional(),
    role: z.enum(['ADMIN', 'STAFF']).optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to change' });
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

export const setPasswordSchema = z.strictObject({ password });

export const changeOwnPasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});
