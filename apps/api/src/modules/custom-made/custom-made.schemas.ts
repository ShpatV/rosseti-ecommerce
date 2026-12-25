import { z } from 'zod';
import {
  GARMENT_MEASUREMENTS,
  GARMENTS,
  MEASUREMENT_KEYS,
  MEASUREMENTS,
  type MeasurementKey,
} from './custom-made.options.js';

export const MEASURE_METHODS = ['SHOP', 'SELF', 'SIZE'] as const;
export const LOGO_SIZES = ['small', 'medium', 'large'] as const;
export const FITS = ['slim', 'regular', 'relaxed'] as const;

export const CUSTOM_STATUSES = [
  'NEW',
  'PRICED',
  'ACCEPTED',
  'DEPOSIT_PAID',
  'IN_PROGRESS',
  'READY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type CustomStatus = (typeof CUSTOM_STATUSES)[number];

/** What staff can do next. Setting the price (NEW/PRICED -> PRICED) is its own action. */
export function nextStatuses(status: CustomStatus, depositCents: number | null): CustomStatus[] {
  switch (status) {
    case 'NEW':
      return ['CANCELLED'];
    case 'PRICED':
      return ['ACCEPTED', 'CANCELLED'];
    case 'ACCEPTED':
      return [depositCents ? 'DEPOSIT_PAID' : 'IN_PROGRESS', 'CANCELLED'];
    case 'DEPOSIT_PAID':
      return ['IN_PROGRESS', 'CANCELLED'];
    case 'IN_PROGRESS':
      return ['READY', 'CANCELLED'];
    case 'READY':
      // Back to work when the try-on needs an adjustment.
      return ['DELIVERED', 'IN_PROGRESS', 'CANCELLED'];
    default:
      return [];
  }
}

/** Groups for the admin tabs. */
export const CUSTOM_GROUPS = {
  review: ['NEW'],
  waiting: ['PRICED', 'ACCEPTED'],
  making: ['DEPOSIT_PAID', 'IN_PROGRESS', 'READY'],
  closed: ['DELIVERED', 'CANCELLED'],
} as const satisfies Record<string, readonly CustomStatus[]>;

/** Centimetres to the half millimetre are noise: one decimal at most. */
const cm = (key: MeasurementKey) =>
  z.number().min(MEASUREMENTS[key].min).max(MEASUREMENTS[key].max).multipleOf(0.1);

const valuesSchema = z.strictObject(
  Object.fromEntries(MEASUREMENT_KEYS.map((k) => [k, cm(k).optional()])) as Record<
    MeasurementKey,
    z.ZodOptional<z.ZodNumber>
  >,
);

export const measurementsSchema = z.strictObject({
  usualSize: z.string().trim().min(1).max(20).optional(),
  heightCm: z.number().int().min(100).max(230).optional(),
  weightKg: z.number().int().min(30).max(250).optional(),
  fit: z.enum(FITS).optional(),
  values: valuesSchema.default({}),
});
export type Measurements = z.output<typeof measurementsSchema>;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((s) => s || undefined);

/** Today in the shop, as YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format();

export const createRequestSchema = z
  .strictObject({
    /** Generated once per attempt by the client; a retry returns the same request. */
    idempotencyKey: z.uuid(),
    locale: z.enum(['en', 'sq']).default('en'),
    garment: z.enum(GARMENTS),
    quantity: z.number().int().min(1).max(500),
    fabricId: z.string().max(40).nullable(),
    styles: z.record(z.string().max(20), z.string().max(20)),
    initials: z
      .string()
      .trim()
      .max(12)
      .regex(/^[\p{L}\p{N} .&-]+$/u)
      .optional(),
    logo: z.strictObject({ place: z.string().max(20), size: z.enum(LOGO_SIZES) }).optional(),
    /** Required with a logo: the customer may use it. */
    logoRights: z.boolean().optional(),
    measureMethod: z.enum(MEASURE_METHODS),
    measurements: measurementsSchema,
    notes: optionalText(2000),
    wantedBy: z.iso
      .date()
      .refine((d) => d >= today(), 'Choose a date from today on')
      .optional(),
    /** Custom-made pieces cannot be returned; the customer has to say they know. */
    noReturnsAccepted: z.literal(true),
    customer: z.strictObject({
      name: z.string().trim().min(1).max(120),
      phone: z
        .string()
        .trim()
        .regex(/^\+?[0-9 ]{6,20}$/, 'Invalid phone number'),
      email: z.email().max(254).optional(),
      city: optionalText(100),
    }),
  })
  .superRefine((r, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    if (r.garment === 'OTHER' && !r.notes) issue(['notes'], 'Describe what you would like made');
    if (r.logo && !r.logoRights) issue(['logoRights'], 'Confirm that you may use this logo');
    if (r.measureMethod === 'SIZE' && !r.measurements.usualSize) {
      issue(['measurements', 'usualSize'], 'Add your usual size');
    }
    if (r.measureMethod === 'SELF') {
      for (const k of GARMENT_MEASUREMENTS[r.garment]) {
        if (r.measurements.values[k] === undefined) {
          issue(['measurements', 'values', k], 'Add this measurement');
        }
      }
    }
  });
export type CreateRequestInput = z.output<typeof createRequestSchema>;

export const optionsQuery = z.strictObject({ locale: z.enum(['en', 'sq']).default('en') });
export const accessParams = z.strictObject({ key: z.uuid() });
export const fileParams = z.strictObject({ id: z.uuid(), fileId: z.uuid() });

const cents = z.number().int().max(100_000_000);
/** The customer accepts exactly the price they saw. */
export const acceptSchema = z.strictObject({ priceCents: cents.min(1) });
export const changeRequestSchema = z.strictObject({ message: z.string().trim().min(3).max(1000) });

const version = z.number().int().min(1).max(2_147_483_647);
export const setPriceSchema = z
  .strictObject({
    version,
    priceCents: cents.min(1),
    depositCents: cents.min(0),
    message: optionalText(1000),
  })
  .refine((p) => p.depositCents <= p.priceCents, {
    path: ['depositCents'],
    message: 'The deposit cannot be more than the price',
  });
export type SetPriceInput = z.output<typeof setPriceSchema>;

export const moveStatusSchema = z.strictObject({
  version,
  status: z.enum(CUSTOM_STATUSES),
  note: optionalText(500),
});
export const updateRequestSchema = z
  .strictObject({
    version,
    measurements: measurementsSchema.optional(),
    staffNote: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((u) => u.measurements !== undefined || u.staffNote !== undefined, 'Nothing to update');
export type UpdateRequestInput = z.output<typeof updateRequestSchema>;

export const listRequestsSchema = z.strictObject({
  group: z.enum(['review', 'waiting', 'making', 'closed']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});
export type ListRequestsQuery = z.output<typeof listRequestsSchema>;

export const formatRequestNumber = (n: number) => `RKM-${n}`;
