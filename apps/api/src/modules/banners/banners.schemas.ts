import { z } from 'zod';
import { editVersion, hasChanges, safeUrl } from '../../lib/validation.js';

export const PLACEMENTS = ['HERO', 'PROMO', 'ANNOUNCEMENT'] as const;
const text = (max: number) => z.string().trim().min(1).max(max);

const fields = {
  title: text(120),
  subtitle: z.string().trim().max(240).nullable().optional(),
  ctaLabel: z.string().trim().max(40).nullable().optional(),
  ctaHref: safeUrl.nullable().optional(),
  imageUrl: safeUrl.nullable().optional(),
  mobileImageUrl: safeUrl.nullable().optional(),
  alt: z.string().trim().max(200).nullable().optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  startsAt: z.iso.datetime().nullable().optional(),
  endsAt: z.iso.datetime().nullable().optional(),
};

const scheduleOk = (b: { startsAt?: string | null; endsAt?: string | null }) =>
  !b.startsAt || !b.endsAt || new Date(b.startsAt) < new Date(b.endsAt);

export const createBannerSchema = z
  .strictObject({ placement: z.enum(PLACEMENTS), ...fields })
  .refine(scheduleOk, { message: 'endsAt must be after startsAt', path: ['endsAt'] })
  .refine((b) => b.placement === 'ANNOUNCEMENT' || !!b.imageUrl, {
    message: 'Hero and promo banners need an image',
    path: ['imageUrl'],
  });

export const updateBannerSchema = z
  .strictObject(fields)
  .partial()
  .extend({ version: editVersion })
  .refine(scheduleOk, { message: 'endsAt must be after startsAt', path: ['endsAt'] })
  .refine(hasChanges, 'Nothing to update');

export const placementQuery = z.strictObject({ placement: z.enum(PLACEMENTS) });

export type CreateBannerInput = z.output<typeof createBannerSchema>;
export type UpdateBannerInput = z.output<typeof updateBannerSchema>;
