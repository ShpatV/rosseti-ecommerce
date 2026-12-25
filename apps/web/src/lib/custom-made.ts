import type { Locale } from '@/i18n/config';
import { api } from './api';

export type Garment = 'SUIT' | 'JACKET' | 'TROUSERS' | 'WAISTCOAT' | 'SHIRT' | 'COAT' | 'OTHER';
export type Pattern = 'plain' | 'pinstripe' | 'check' | 'herringbone';
export type MeasureMethod = 'SHOP' | 'SELF' | 'SIZE';
export type LogoSize = 'small' | 'medium' | 'large';
export type LogoPlace = 'chest' | 'sleeve' | 'cuff' | 'back' | 'inside' | 'pocket';
export type Fit = 'slim' | 'regular' | 'relaxed';

export interface CustomFabric {
  id: string;
  name: string;
  color: string;
  pattern: Pattern;
  garments: Garment[];
  extraCents: number;
}
export interface MeasureField {
  key: string;
  min: number;
  max: number;
}
export interface CustomGarment {
  key: Garment;
  /** null: priced by the tailor only. */
  baseCents: number | null;
  /** First choice of each question is preselected. */
  styles: { key: string; choices: { key: string; extraCents: number }[] }[];
  logoPlaces: LogoPlace[];
  measurements: MeasureField[];
}
/** The builder's menu, edited in Admin > Custom made > Options. */
export interface CustomOptions {
  enabled: boolean;
  depositPercent: number;
  logoCents: number;
  initialsCents: number;
  garments: CustomGarment[];
  fabrics: CustomFabric[];
}

/** Null when the section is switched off or the API is unreachable: links to it are hidden. */
export const getCustomOptionsSafe = (locale: Locale) =>
  api<CustomOptions>(`/v1/custom-made/options?locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit)
    .then((o) => (o.enabled && o.garments.length ? o : null))
    .catch(() => null);

/** Everything typed in the builder. Text stays text until it is sent. */
export interface CustomDraft {
  garment: Garment;
  /** null = "help me choose". */
  fabricId: string | null;
  styles: Record<string, string>;
  initials: string;
  logoPlace: LogoPlace;
  logoSize: LogoSize;
  logoRights: boolean;
  method: MeasureMethod;
  usualSize: string;
  height: string;
  weight: string;
  fit: Fit;
  values: Record<string, string>;
  quantity: string;
  wantedBy: string;
  notes: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  noReturns: boolean;
}

export const garmentOf = (o: CustomOptions, key: Garment) =>
  o.garments.find((g) => g.key === key) ?? o.garments[0]!;
export const fabricsFor = (o: CustomOptions, key: Garment) =>
  o.fabrics.filter((f) => f.garments.includes(key));

/** The parts of a draft that depend on the garment, reset to what it offers. */
function garmentDefaults(o: CustomOptions, key: Garment, previous?: CustomDraft) {
  const g = garmentOf(o, key);
  const fabrics = fabricsFor(o, g.key);
  const keepFabric = previous && fabrics.some((f) => f.id === previous.fabricId);
  return {
    garment: g.key,
    fabricId: keepFabric ? previous.fabricId : (fabrics[0]?.id ?? null),
    styles: Object.fromEntries(
      g.styles.map((s) => {
        const kept = s.choices.find((c) => c.key === previous?.styles[s.key]);
        return [s.key, (kept ?? s.choices[0]!).key];
      }),
    ),
    logoPlace:
      previous && g.logoPlaces.includes(previous.logoPlace)
        ? previous.logoPlace
        : (g.logoPlaces[0] ?? 'chest'),
  };
}

export const newDraft = (o: CustomOptions): CustomDraft => ({
  ...garmentDefaults(o, o.garments[0]!.key),
  initials: '',
  logoSize: 'small',
  logoRights: false,
  method: 'SHOP',
  usualSize: '',
  height: '',
  weight: '',
  fit: 'regular',
  values: {},
  quantity: '1',
  wantedBy: '',
  notes: '',
  name: '',
  phone: '',
  email: '',
  city: '',
  noReturns: false,
});

/** Another garment keeps every choice that it also offers. */
export const withGarment = (o: CustomOptions, d: CustomDraft, key: Garment): CustomDraft => ({
  ...d,
  ...garmentDefaults(o, key, d),
});

export const DRAFT_KEY = 'rks_custom_draft';

/** A stored draft, brought in line with today's menu; null when there is none. */
export function restoreDraft(o: CustomOptions, stored: string | null): CustomDraft | null {
  if (!stored) return null;
  try {
    const saved = JSON.parse(stored) as Partial<CustomDraft>;
    const base = newDraft(o);
    const merged = { ...base } as Record<string, unknown>;
    for (const [k, v] of Object.entries(base)) {
      const s = saved[k as keyof CustomDraft];
      if (s !== undefined && (typeof s === typeof v || k === 'fabricId')) merged[k] = s;
    }
    const d = merged as unknown as CustomDraft;
    const next = withGarment(o, d, d.garment);
    return saved.fabricId === null ? { ...next, fabricId: null } : next;
  } catch {
    return null;
  }
}

const quantityOf = (d: CustomDraft) => {
  const n = Number(d.quantity);
  return Number.isInteger(n) && n >= 1 && n <= 500 ? n : null;
};

/** Same sum as the API, which has the last word. Null when only the tailor can price it. */
export function estimate(o: CustomOptions, d: CustomDraft, hasLogo: boolean): number | null {
  const g = garmentOf(o, d.garment);
  if (g.baseCents === null) return null;
  let each = g.baseCents + (o.fabrics.find((f) => f.id === d.fabricId)?.extraCents ?? 0);
  for (const s of g.styles) {
    each += s.choices.find((c) => c.key === d.styles[s.key])?.extraCents ?? 0;
  }
  if (d.initials.trim()) each += o.initialsCents;
  if (hasLogo) each += o.logoCents;
  return each * (quantityOf(d) ?? 1);
}

export type Step = 'garment' | 'fabric' | 'style' | 'personal' | 'measure' | 'review';

/** Steps with nothing to choose (free-form pieces) are skipped. */
export function stepsFor(o: CustomOptions, garment: Garment): Step[] {
  return [
    'garment',
    ...(fabricsFor(o, garment).length ? (['fabric'] as const) : []),
    ...(garmentOf(o, garment).styles.length ? (['style'] as const) : []),
    'personal',
    'measure',
    'review',
  ];
}

/** "65,5" -> 65.5; undefined for empty, NaN for anything else. */
export function parseCm(text: string): number | undefined {
  const s = text.trim().replace(',', '.');
  if (!s) return undefined;
  return /^\d{1,3}(\.\d+)?$/.test(s) ? Math.round(Number(s) * 10) / 10 : NaN;
}

export type CustomError =
  | 'required'
  | 'range'
  | 'initials'
  | 'rights'
  | 'quantity'
  | 'date'
  | 'notes'
  | 'phone'
  | 'email'
  | 'noReturns';
export type CustomErrors = Record<string, CustomError>;

const PHONE = /^\+?[0-9 ]{6,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INITIALS = /^[\p{L}\p{N} .&-]+$/u;
const outside = (n: number, min: number, max: number) => !(n >= min && n <= max);

/** Mirrors the API's rules for one step, so problems show where they are. Keys are field names. */
export function validateStep(
  step: Step,
  o: CustomOptions,
  d: CustomDraft,
  hasLogo: boolean,
  today: string,
): CustomErrors {
  const e: CustomErrors = {};
  if (step === 'personal') {
    if (d.initials.trim() && !INITIALS.test(d.initials.trim())) e.initials = 'initials';
    if (hasLogo && !d.logoRights) e.logoRights = 'rights';
  }
  if (step === 'measure' && d.method !== 'SHOP') {
    if (d.method === 'SIZE' && !d.usualSize.trim()) e.usualSize = 'required';
    for (const m of garmentOf(o, d.garment).measurements) {
      const n = parseCm(d.values[m.key] ?? '');
      if (n === undefined) {
        if (d.method === 'SELF') e[m.key] = 'required';
      } else if (outside(n, m.min, m.max)) e[m.key] = 'range';
    }
    const height = parseCm(d.height);
    if (height !== undefined && outside(height, 100, 230)) e.height = 'range';
    const weight = parseCm(d.weight);
    if (weight !== undefined && outside(weight, 30, 250)) e.weight = 'range';
  }
  if (step === 'review') {
    if (quantityOf(d) === null) e.quantity = 'quantity';
    if (d.wantedBy && d.wantedBy < today) e.wantedBy = 'date';
    if (d.garment === 'OTHER' && !d.notes.trim()) e.notes = 'notes';
    if (!d.name.trim()) e.name = 'required';
    if (!d.phone.trim()) e.phone = 'required';
    else if (!PHONE.test(d.phone.trim())) e.phone = 'phone';
    if (d.email.trim() && !EMAIL.test(d.email.trim())) e.email = 'email';
    if (!d.noReturns) e.noReturns = 'noReturns';
  }
  return e;
}

/** The "data" field of the request form. */
export function toRequest(
  o: CustomOptions,
  d: CustomDraft,
  meta: { idempotencyKey: string; locale: Locale; hasLogo: boolean },
) {
  const text = (s: string) => s.trim() || undefined;
  const whole = (s: string) => {
    const n = parseCm(s);
    return n === undefined ? undefined : Math.round(n);
  };
  const values: Record<string, number> = {};
  if (d.method !== 'SHOP') {
    // Only this garment's fields: numbers typed for another one stay in the draft.
    for (const { key } of garmentOf(o, d.garment).measurements) {
      const n = parseCm(d.values[key] ?? '');
      if (n !== undefined) values[key] = n;
    }
  }
  return {
    idempotencyKey: meta.idempotencyKey,
    locale: meta.locale,
    garment: d.garment,
    quantity: quantityOf(d) ?? 1,
    fabricId: d.fabricId,
    styles: d.styles,
    initials: text(d.initials),
    ...(meta.hasLogo
      ? { logo: { place: d.logoPlace, size: d.logoSize }, logoRights: d.logoRights }
      : {}),
    measureMethod: d.method,
    measurements: {
      fit: d.fit,
      ...(d.method === 'SIZE' ? { usualSize: text(d.usualSize) } : {}),
      ...(d.method === 'SHOP' ? {} : { heightCm: whole(d.height), weightKg: whole(d.weight) }),
      values,
    },
    notes: text(d.notes),
    wantedBy: d.wantedBy || undefined,
    noReturnsAccepted: d.noReturns,
    customer: {
      name: d.name.trim(),
      phone: d.phone.trim(),
      email: text(d.email),
      city: text(d.city),
    },
  };
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTOS = 3;

export interface SentRequest {
  requestNumber: string;
  accessKey: string;
  estimateCents: number | null;
}

export function sendRequest(data: object, files: { logo?: File; photos: File[] }) {
  const form = new FormData();
  // The data goes first: the API checks it before it reads any file.
  form.append('data', JSON.stringify(data));
  if (files.logo) form.append('logo', files.logo);
  for (const p of files.photos) form.append('inspiration', p);
  return api<SentRequest>('/v1/custom-made/requests', {
    method: 'POST',
    body: form,
    headers: { 'x-rks-upload': '1' },
  });
}

export type CustomStatus =
  | 'NEW'
  | 'PRICED'
  | 'ACCEPTED'
  | 'DEPOSIT_PAID'
  | 'IN_PROGRESS'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELLED';

/** As saved with the request: names and colours as they were then. */
export interface SavedDesign {
  fabric: { id: string; nameEn: string; nameSq: string; color: string; pattern: Pattern } | null;
  styles: Record<string, string>;
  initials: string | null;
  logo: { place: LogoPlace; size: LogoSize } | null;
}

/** What the private link shows. */
export interface CustomRequestView {
  requestNumber: string;
  status: CustomStatus;
  garment: Garment;
  quantity: number;
  design: SavedDesign;
  measureMethod: MeasureMethod;
  wantedBy: string | null;
  estimateCents: number | null;
  priceCents: number | null;
  depositCents: number | null;
  depositPaid: boolean;
  shopMessage: string | null;
  fileCount: number;
  createdAt: string;
}

const link = (key: string) => `/v1/custom-made/requests/${encodeURIComponent(key)}`;
export const getRequest = (key: string) => api<CustomRequestView>(link(key));
export const acceptPrice = (key: string, priceCents: number) =>
  api<CustomRequestView>(`${link(key)}/accept`, {
    method: 'POST',
    body: JSON.stringify({ priceCents }),
  });
export const askForChange = (key: string, message: string) =>
  api<CustomRequestView>(`${link(key)}/change`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });

const REQUEST_STEPS = ['sent', 'price', 'deposit', 'making', 'ready'] as const;
export type RequestStep = (typeof REQUEST_STEPS)[number];
/** How many steps are done; the next one is the current one. */
const DONE: Record<Exclude<CustomStatus, 'CANCELLED'>, number> = {
  NEW: 1,
  PRICED: 1,
  ACCEPTED: 2,
  DEPOSIT_PAID: 3,
  IN_PROGRESS: 3,
  READY: 5,
  DELIVERED: 5,
};

/** Null once cancelled. A request without a deposit has no deposit step. */
export function requestSteps(r: Pick<CustomRequestView, 'status' | 'depositCents'>) {
  if (r.status === 'CANCELLED') return null;
  const done = DONE[r.status];
  const steps = REQUEST_STEPS.map((step, i) => ({ step, finished: i < done })).filter(
    (s) => s.step !== 'deposit' || r.depositCents !== 0,
  );
  const next = steps.findIndex((s) => !s.finished);
  return steps.map(({ step, finished }, i) => ({
    step,
    state: finished ? 'done' : i === next ? 'current' : 'todo',
  }));
}
