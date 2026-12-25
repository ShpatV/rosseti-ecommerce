import { z } from 'zod';
import { safeUrl } from '../../lib/validation.js';

/** What the tailoring side can make. OTHER is free text, priced by the tailor. */
export const GARMENTS = [
  'SUIT',
  'JACKET',
  'TROUSERS',
  'WAISTCOAT',
  'SHIRT',
  'COAT',
  'OTHER',
] as const;
export type Garment = (typeof GARMENTS)[number];

/** Style questions, the garments they apply to, and their choices (first = preselected). */
export const STYLE_GROUPS = [
  { key: 'lapel', garments: ['SUIT', 'JACKET', 'COAT'], choices: ['notch', 'peak', 'shawl'] },
  { key: 'closure', garments: ['SUIT', 'JACKET', 'COAT'], choices: ['two', 'one', 'double'] },
  { key: 'pockets', garments: ['SUIT', 'JACKET', 'COAT'], choices: ['flap', 'jetted', 'patch'] },
  { key: 'vents', garments: ['SUIT', 'JACKET'], choices: ['side', 'center', 'none'] },
  {
    key: 'lining',
    garments: ['SUIT', 'JACKET', 'COAT', 'WAISTCOAT'],
    choices: ['tonal', 'burgundy', 'gold'],
  },
  { key: 'front', garments: ['SUIT', 'TROUSERS'], choices: ['flat', 'pleated'] },
  { key: 'hem', garments: ['SUIT', 'TROUSERS'], choices: ['plain', 'cuffed'] },
  { key: 'collar', garments: ['SHIRT'], choices: ['classic', 'cutaway', 'band'] },
  { key: 'cuffs', garments: ['SHIRT'], choices: ['button', 'french'] },
] as const satisfies readonly {
  key: string;
  garments: readonly Garment[];
  choices: readonly string[];
}[];

export const CHOICE_KEYS = STYLE_GROUPS.flatMap((g) => g.choices.map((c) => `${g.key}.${c}`));

export const LOGO_PLACES: Record<Garment, readonly string[]> = {
  SUIT: ['chest', 'sleeve', 'back', 'inside'],
  JACKET: ['chest', 'sleeve', 'back', 'inside'],
  COAT: ['chest', 'sleeve', 'back', 'inside'],
  WAISTCOAT: ['chest', 'back', 'inside'],
  SHIRT: ['chest', 'sleeve', 'cuff', 'back'],
  TROUSERS: ['pocket'],
  OTHER: ['chest', 'sleeve', 'back'],
};

/** Body measurements in cm. The limits catch typing mistakes, not unusual bodies. */
export const MEASUREMENTS = {
  neck: { min: 28, max: 65 },
  chest: { min: 65, max: 180 },
  waist: { min: 50, max: 180 },
  hips: { min: 65, max: 180 },
  shoulder: { min: 30, max: 70 },
  sleeve: { min: 40, max: 90 },
  biceps: { min: 18, max: 65 },
  wrist: { min: 11, max: 30 },
  length: { min: 40, max: 150 },
  trouserWaist: { min: 50, max: 180 },
  thigh: { min: 35, max: 100 },
  rise: { min: 40, max: 110 },
  trouserLength: { min: 60, max: 140 },
} as const;
export type MeasurementKey = keyof typeof MEASUREMENTS;
export const MEASUREMENT_KEYS = Object.keys(MEASUREMENTS) as MeasurementKey[];

const JACKET_SET: MeasurementKey[] = [
  'neck',
  'chest',
  'waist',
  'hips',
  'shoulder',
  'sleeve',
  'biceps',
  'length',
];
const TROUSER_SET: MeasurementKey[] = ['trouserWaist', 'hips', 'thigh', 'rise', 'trouserLength'];

export const GARMENT_MEASUREMENTS: Record<Garment, readonly MeasurementKey[]> = {
  SUIT: ['neck', 'chest', 'waist', 'shoulder', 'sleeve', 'biceps', 'length', ...TROUSER_SET],
  JACKET: JACKET_SET,
  COAT: JACKET_SET,
  WAISTCOAT: ['chest', 'waist', 'shoulder', 'length'],
  SHIRT: ['neck', 'chest', 'waist', 'shoulder', 'sleeve', 'biceps', 'wrist', 'length'],
  TROUSERS: TROUSER_SET,
  // The tailor asks for whatever the piece needs.
  OTHER: [],
};

export const PATTERNS = ['plain', 'pinstripe', 'check', 'herringbone'] as const;

const extra = z.number().int().min(0).max(500_000);
const name = z.string().trim().min(1).max(60);

export const fabricSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, 'Use lowercase letters, digits and dashes'),
  nameEn: name,
  nameSq: name,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #1f2a44'),
  pattern: z.enum(PATTERNS),
  garments: z.array(z.enum(GARMENTS)).min(1).max(GARMENTS.length),
  extraCents: extra,
  /** Close-up photo of the cloth; without one the colour and pattern are drawn. */
  imageUrl: safeUrl.nullable().default(null),
  enabled: z.boolean(),
});

/** A finished design to start from. Dropped from the shop while part of it is not on offer. */
export const lookSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  nameEn: name,
  nameSq: name,
  garment: z.enum(GARMENTS),
  fabricId: z.string().max(40),
  styles: z.record(z.string().max(20), z.string().max(20)),
  enabled: z.boolean(),
});

export const optionsSchema = z.strictObject({
  /** Off hides the whole section from the shop. */
  enabled: z.boolean(),
  /** Which builder shoppers see. CLASSIC is the first version, kept so the shop can go back. */
  builder: z.enum(['IMPROVED', 'CLASSIC']).default('IMPROVED'),
  /** Suggested deposit when the tailor sets a price. */
  depositPercent: z.number().int().min(0).max(100),
  logoCents: extra,
  initialsCents: extra,
  /** Every garment once; OTHER has no base price. */
  garments: z
    .array(
      z.strictObject({
        key: z.enum(GARMENTS),
        enabled: z.boolean(),
        baseCents: z.number().int().min(0).max(5_000_000),
      }),
    )
    .length(GARMENTS.length)
    .refine((l) => new Set(l.map((g) => g.key)).size === GARMENTS.length, {
      message: 'Each garment must appear exactly once',
    }),
  fabrics: z
    .array(fabricSchema)
    .max(60)
    .refine((l) => new Set(l.map((f) => f.id)).size === l.length, {
      message: 'Two fabrics have the same id',
    }),
  looks: z
    .array(lookSchema)
    .max(12)
    .refine((l) => new Set(l.map((x) => x.id)).size === l.length, {
      message: 'Two looks have the same id',
    })
    .default([]),
  /** Extra price or "not offered" per style choice, e.g. "lapel.peak". Missing = offered, no extra. */
  choices: z.partialRecord(
    z.enum(CHOICE_KEYS as [string, ...string[]]),
    z.strictObject({ enabled: z.boolean(), extraCents: extra }),
  ),
});
export type CustomOptions = z.output<typeof optionsSchema>;

export const saveOptionsSchema = z.strictObject({
  /** 0 = nothing saved yet, the samples are showing. */
  version: z.number().int().min(0).max(2_147_483_647),
  options: optionsSchema,
});

const TAILORED: Garment[] = ['SUIT', 'JACKET', 'TROUSERS', 'WAISTCOAT'];

const SUIT_BASE = {
  lapel: 'notch',
  closure: 'two',
  pockets: 'flap',
  vents: 'side',
  lining: 'tonal',
  front: 'flat',
  hem: 'plain',
};

/** Sample menu until the shop saves its own in Admin > Custom made > Options. */
export const DEFAULT_OPTIONS: CustomOptions = {
  enabled: true,
  builder: 'IMPROVED',
  depositPercent: 30,
  logoCents: 1500,
  initialsCents: 1000,
  garments: [
    { key: 'SUIT', enabled: true, baseCents: 34900 },
    { key: 'JACKET', enabled: true, baseCents: 22900 },
    { key: 'TROUSERS', enabled: true, baseCents: 9900 },
    { key: 'WAISTCOAT', enabled: true, baseCents: 8900 },
    { key: 'SHIRT', enabled: true, baseCents: 6900 },
    { key: 'COAT', enabled: true, baseCents: 29900 },
    { key: 'OTHER', enabled: true, baseCents: 0 },
  ],
  fabrics: [
    ['navy-wool', 'Navy wool', 'Lesh blu', '#1f2a44', 'plain', [...TAILORED, 'COAT'], 0],
    [
      'charcoal-wool',
      'Charcoal wool',
      'Lesh gri i errët',
      '#3b3c40',
      'plain',
      [...TAILORED, 'COAT'],
      0,
    ],
    ['black-wool', 'Black wool', 'Lesh i zi', '#1b1b1d', 'plain', [...TAILORED, 'COAT'], 0],
    ['burgundy-wool', 'Burgundy wool', 'Lesh bordo', '#5a1f2b', 'plain', TAILORED, 2000],
    ['navy-pinstripe', 'Navy pinstripe', 'Blu me vija', '#222d49', 'pinstripe', TAILORED, 3000],
    ['grey-check', 'Grey check', 'Gri me katrorë', '#77797d', 'check', TAILORED, 3000],
    [
      'camel-herringbone',
      'Camel herringbone',
      'Bezhë kurriz peshku',
      '#b08a5b',
      'herringbone',
      ['COAT', 'JACKET'],
      4000,
    ],
    ['white-cotton', 'White cotton', 'Pambuk i bardhë', '#f4f3ef', 'plain', ['SHIRT'], 0],
    ['light-blue-cotton', 'Light blue cotton', 'Pambuk i kaltër', '#b9cde4', 'plain', ['SHIRT'], 0],
    [
      'blue-stripe-cotton',
      'Blue striped cotton',
      'Pambuk me vija blu',
      '#d5e0ee',
      'pinstripe',
      ['SHIRT'],
      500,
    ],
    ['black-cotton', 'Black cotton', 'Pambuk i zi', '#202022', 'plain', ['SHIRT'], 0],
  ].map(([id, nameEn, nameSq, color, pattern, garments, extraCents]) => ({
    id: id as string,
    nameEn: nameEn as string,
    nameSq: nameSq as string,
    color: color as string,
    pattern: pattern as (typeof PATTERNS)[number],
    garments: garments as Garment[],
    extraCents: extraCents as number,
    imageUrl: null,
    enabled: true,
  })),
  looks: [
    {
      id: 'wedding',
      nameEn: 'Wedding',
      nameSq: 'Dasmë',
      garment: 'SUIT',
      fabricId: 'black-wool',
      styles: {
        ...SUIT_BASE,
        lapel: 'shawl',
        closure: 'one',
        pockets: 'jetted',
        lining: 'burgundy',
      },
      enabled: true,
    },
    {
      id: 'business',
      nameEn: 'Business',
      nameSq: 'Biznes',
      garment: 'SUIT',
      fabricId: 'navy-pinstripe',
      styles: SUIT_BASE,
      enabled: true,
    },
    {
      id: 'double-breasted',
      nameEn: 'Double-breasted',
      nameSq: 'Dyrreshtore',
      garment: 'SUIT',
      fabricId: 'charcoal-wool',
      styles: { ...SUIT_BASE, lapel: 'peak', closure: 'double', hem: 'cuffed' },
      enabled: true,
    },
    {
      id: 'smart-casual',
      nameEn: 'Smart casual',
      nameSq: 'Për çdo ditë',
      garment: 'JACKET',
      fabricId: 'grey-check',
      styles: {
        lapel: 'notch',
        closure: 'two',
        pockets: 'patch',
        vents: 'center',
        lining: 'tonal',
      },
      enabled: true,
    },
    {
      id: 'office-shirt',
      nameEn: 'Office shirt',
      nameSq: 'Këmishë zyre',
      garment: 'SHIRT',
      fabricId: 'light-blue-cotton',
      styles: { collar: 'cutaway', cuffs: 'button' },
      enabled: true,
    },
    {
      id: 'uniform',
      nameEn: 'Team uniform',
      nameSq: 'Uniformë ekipi',
      garment: 'WAISTCOAT',
      fabricId: 'black-wool',
      styles: { lining: 'tonal' },
      enabled: true,
    },
  ],
  choices: {
    'lapel.peak': { enabled: true, extraCents: 1000 },
    'lapel.shawl': { enabled: true, extraCents: 1500 },
    'closure.double': { enabled: true, extraCents: 3000 },
    'lining.burgundy': { enabled: true, extraCents: 1000 },
    'lining.gold': { enabled: true, extraCents: 1000 },
    'cuffs.french': { enabled: true, extraCents: 800 },
  },
};

/** Style questions with the choices on offer for a garment; empty questions are left out. */
export function stylesFor(options: CustomOptions, garment: Garment) {
  return STYLE_GROUPS.filter((g) => (g.garments as readonly Garment[]).includes(garment))
    .map((g) => ({
      key: g.key as string,
      choices: g.choices
        .map((c) => ({ key: c as string, ...(options.choices[`${g.key}.${c}`] ?? OFFERED) }))
        .filter((c) => c.enabled)
        .map(({ key, extraCents }) => ({ key, extraCents })),
    }))
    .filter((g) => g.choices.length > 0);
}
const OFFERED = { enabled: true, extraCents: 0 };

export interface DesignInput {
  garment: Garment;
  quantity: number;
  /** null = "help me choose". */
  fabricId: string | null;
  styles: Record<string, string>;
  initials?: string;
  logo?: { place: string; size: string };
}

/**
 * Checks a design against what is on offer now and prices it. Returns null when
 * something in it is not offered (the shop changed the menu meanwhile).
 */
export function priceDesign(options: CustomOptions, d: DesignInput) {
  const garment = options.garments.find((g) => g.key === d.garment);
  if (!options.enabled || !garment?.enabled) return null;
  const fabric = d.fabricId
    ? options.fabrics.find(
        (f) => f.id === d.fabricId && f.enabled && f.garments.includes(d.garment),
      )
    : null;
  if (fabric === undefined) return null;
  if (d.logo && !LOGO_PLACES[d.garment].includes(d.logo.place)) return null;

  const groups = stylesFor(options, d.garment);
  if (Object.keys(d.styles).length !== groups.length) return null;
  let each = garment.baseCents + (fabric?.extraCents ?? 0);
  for (const g of groups) {
    const choice = g.choices.find((c) => c.key === d.styles[g.key]);
    if (!choice) return null;
    each += choice.extraCents;
  }
  if (d.initials) each += options.initialsCents;
  if (d.logo) each += options.logoCents;
  return {
    fabric,
    /** Free-form pieces are priced by the tailor only. */
    estimateCents: d.garment === 'OTHER' ? null : each * d.quantity,
  };
}
