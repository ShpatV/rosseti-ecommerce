import { z } from 'zod';

/** Homepage sections in their default order. */
export const SECTION_KEYS = [
  'HERO',
  'CATEGORY_RIBBON',
  'NEW_IN',
  'CATEGORY_TILES',
  'PROMO',
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

const heading = z.string().trim().max(80).nullable().optional();

export const sectionSchema = z.strictObject({
  key: z.enum(SECTION_KEYS),
  enabled: z.boolean(),
  /** Section heading override (sections that have one); empty keeps the default. */
  titleEn: heading,
  titleSq: heading,
});

/** Every section exactly once; the array order is the page order. */
export const sectionsSchema = z
  .array(sectionSchema)
  .length(SECTION_KEYS.length)
  .refine((list) => new Set(list.map((s) => s.key)).size === SECTION_KEYS.length, {
    message: 'Each section must appear exactly once',
  });

// Version 0: nobody has saved a layout yet (the defaults are showing).
export const saveHomeSchema = z.strictObject({
  version: z.number().int().min(0).max(2_147_483_647),
  sections: sectionsSchema,
});
export const homeQuery = z.strictObject({ locale: z.enum(['en', 'sq']).default('en') });

export type HomeSection = z.output<typeof sectionSchema>;
export type SaveHomeInput = z.output<typeof saveHomeSchema>;

export const DEFAULT_SECTIONS: HomeSection[] = SECTION_KEYS.map((key) => ({
  key,
  enabled: true,
  titleEn: null,
  titleSq: null,
}));
