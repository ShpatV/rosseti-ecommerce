import { z } from 'zod';

/** https URL or a site-relative path. Blocks javascript:, data:, http: and //host. */
export const safeUrl = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (u) => /^https:\/\/[^\s]+$/i.test(u) || /^\/(?!\/)[^\s]*$/.test(u),
    'Must be an https URL or a path starting with /',
  );
