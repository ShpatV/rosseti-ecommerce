import { z } from 'zod';

export const subscribeSchema = z.strictObject({
  variantId: z.uuid(),
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  locale: z.enum(['en', 'sq']).default('en'),
});
export type SubscribeInput = z.infer<typeof subscribeSchema>;
