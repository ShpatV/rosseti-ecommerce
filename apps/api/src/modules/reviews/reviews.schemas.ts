import { z } from 'zod';
import { trackOrderSchema } from '../orders/orders.schemas.js';

const plain = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !/<\s*\/?\s*[a-z!?]/i.test(v), 'Use plain text: HTML tags are not allowed');

/** The order number with its phone or email proves the purchase, as on the tracking page. */
export const createReviewSchema = trackOrderSchema.extend({
  name: plain(60).min(1),
  rating: z.number().int().min(1).max(5),
  body: plain(1500).optional(),
  locale: z.enum(['en', 'sq']).default('en'),
});
export type CreateReviewInput = z.output<typeof createReviewSchema>;

export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'HIDDEN'] as const;
export const listReviewsSchema = z.strictObject({
  status: z.enum(REVIEW_STATUSES).default('PENDING'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export const moderateReviewSchema = z.strictObject({ status: z.enum(['APPROVED', 'HIDDEN']) });
