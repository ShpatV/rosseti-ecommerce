import { z } from 'zod';
import {
  DEFAULT_INVOICE_SETTINGS,
  INVOICE_FIELDS,
  INVOICE_TEMPLATES,
  type InvoiceField,
} from './invoice-template.js';

const show = z
  .strictObject(
    Object.fromEntries(
      INVOICE_FIELDS.map((f) => [f, z.boolean().default(DEFAULT_INVOICE_SETTINGS.show[f])]),
    ) as Record<InvoiceField, z.ZodDefault<z.ZodBoolean>>,
  )
  .prefault({});

/** Invoice builder settings. Anything left out takes its default. */
export const invoiceSettingsSchema = z.strictObject({
  template: z.enum(INVOICE_TEMPLATES).default(DEFAULT_INVOICE_SETTINGS.template),
  language: z.enum(['sq', 'en', 'customer']).default(DEFAULT_INVOICE_SETTINGS.language),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #141414')
    .default(DEFAULT_INVOICE_SETTINGS.accentColor),
  prefix: z
    .string()
    .regex(/^[A-Za-z0-9/-]{0,12}$/, 'Use up to 12 letters, numbers, - or /')
    .default(DEFAULT_INVOICE_SETTINGS.prefix),
  vatRatePercent: z.number().int().min(0).max(50).default(0),
  footerText: z
    .string()
    .trim()
    .max(500)
    .transform((v) => v || null)
    .nullable()
    .default(null),
  show,
});
export type InvoiceSettingsInput = z.infer<typeof invoiceSettingsSchema>;
