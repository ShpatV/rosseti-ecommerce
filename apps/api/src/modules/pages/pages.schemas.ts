import { z } from 'zod';

/** The fixed set of pages the storefront links to (the DB CHECK lists the same slugs). */
export const INFO_PAGE_SLUGS = [
  'about',
  'delivery',
  'returns',
  'size-guide',
  'privacy',
  'terms',
] as const;
export type InfoPageSlug = (typeof INFO_PAGE_SLUGS)[number];

export const slugParams = z.strictObject({ slug: z.enum(INFO_PAGE_SLUGS) });
export const localeQuery = z.strictObject({ locale: z.enum(['en', 'sq']).default('en') });

/** Bodies are plain text with "## " headings and "- " lists; HTML is never accepted. */
const NO_HTML = /<\s*\/?\s*[a-z!?]/i;
const title = z.string().trim().min(1).max(120);
const body = z
  .string()
  .trim()
  .min(1)
  .max(20_000)
  .refine((s) => !NO_HTML.test(s), 'Use plain text: HTML tags are not allowed');

export const savePageSchema = z.strictObject({
  titleEn: title,
  titleSq: title,
  bodyEn: body,
  bodySq: body,
  published: z.boolean(),
  /** The version the editor loaded; 0 when it showed the built-in text. */
  version: z.number().int().min(0),
});
export type SavePageInput = z.infer<typeof savePageSchema>;
