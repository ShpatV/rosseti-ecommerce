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

/** Optimistic-lock version an admin edit was loaded at (see db/versioned.ts). */
export const editVersion = z.number().int().min(1).max(2_147_483_647);

/** "Nothing to update" check that ignores the version field. */
export const hasChanges = (v: object) => Object.keys(v).some((k) => k !== 'version');
