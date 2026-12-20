import { z } from 'zod';
import {
  CUSTOMER_EMAIL_KINDS,
  DEFAULT_LOOK,
  EMAIL_DESIGNS,
  PLACEHOLDERS,
  type CustomerEmailKind,
} from '../notifications/templates.js';

export const kindParams = z.strictObject({
  kind: z.enum(CUSTOMER_EMAIL_KINDS),
  locale: z.enum(['en', 'sq']),
});

const lookFields = {
  design: z.enum(EMAIL_DESIGNS),
  // Only #rrggbb: the value is written into inline CSS.
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #141414'),
};

export const emailLookSchema = z.strictObject({
  ...lookFields,
  footerNote: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null)
    .nullable()
    .default(null),
  disabled: z.array(z.enum(CUSTOMER_EMAIL_KINDS)).max(CUSTOMER_EMAIL_KINDS.length).default([]),
});
export type EmailLookSettings = z.infer<typeof emailLookSchema>;

export const DEFAULT_EMAIL_LOOK: EmailLookSettings = {
  ...DEFAULT_LOOK,
  footerNote: null,
  disabled: [],
};

const subject = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\r\n]*$/, 'Keep the subject on one line');
const body = z.string().trim().min(1).max(2000);

/** Every {placeholder} must be one this email offers. */
export const unknownPlaceholders = (kind: CustomerEmailKind, ...texts: string[]) => {
  const allowed = new Set(PLACEHOLDERS[kind]);
  return [...new Set(texts.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)))].filter(
    (p) => !allowed.has(p),
  );
};

export const templateBodySchema = z.strictObject({ subject, body });
export type TemplateInput = z.infer<typeof templateBodySchema>;

export const previewSchema = z.strictObject({
  kind: z.enum(CUSTOMER_EMAIL_KINDS),
  locale: z.enum(['en', 'sq']),
  subject: subject.optional(),
  body: body.optional(),
  look: z
    .strictObject({ ...lookFields, footerNote: z.string().trim().max(300).nullable().optional() })
    .optional(),
});

export const testEmailSchema = z.strictObject({
  kind: z.enum(CUSTOMER_EMAIL_KINDS),
  locale: z.enum(['en', 'sq']),
});
