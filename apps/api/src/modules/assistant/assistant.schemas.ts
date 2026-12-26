import { z } from 'zod';
import { LIVE_VALUES, placeholdersIn } from './text.js';

export const MAX_QUESTION = 300;
/** Ways to ask one answer, per language. */
export const MAX_WORDINGS = 200;
export const localeSchema = z.enum(['en', 'sq']);

export const askSchema = z.strictObject({
  question: z.string().trim().min(1).max(MAX_QUESTION),
  locale: localeSchema.default('en'),
});
export type AskInput = z.infer<typeof askSchema>;

export const infoQuerySchema = z.strictObject({ locale: localeSchema.default('en') });

/** Plain text only, like the info pages. */
const NO_HTML = /<\s*\/?\s*[a-z!?]/i;
const question = z.string().trim().min(1).max(200);
const wordings = z
  .array(question)
  .max(MAX_WORDINGS)
  .default([])
  .transform((list) => [...new Set(list)]);
const answer = z
  .string()
  .trim()
  .min(1)
  .max(1500)
  .refine((s) => !NO_HTML.test(s), 'Use plain text: HTML tags are not allowed')
  .refine((s) => placeholdersIn(s).every((p) => (LIVE_VALUES as readonly string[]).includes(p)), {
    message: `Only these values can be filled in: ${LIVE_VALUES.map((v) => `{${v}}`).join(', ')}`,
  });

export const answerSchema = z.strictObject({
  questionEn: question,
  questionSq: question,
  wordingsEn: wordings,
  wordingsSq: wordings,
  answerEn: answer,
  answerSq: answer,
  /** A page of the shop, without the language, e.g. /pages/returns. */
  linkHref: z
    .string()
    .trim()
    .max(200)
    .regex(/^\/(?!\/)[\w\-/?=&.#]*$/, 'Use a page of the shop, e.g. /pages/returns')
    .nullable()
    .default(null),
  suggested: z.boolean().default(false),
  published: z.boolean().default(true),
});
export type AnswerInput = z.infer<typeof answerSchema>;

/** `missId`: the missed question this answers; it leaves the list in the same save. */
export const createAnswerSchema = answerSchema.extend({ missId: z.uuid().optional() });
export const updateAnswerSchema = answerSchema.extend({ version: z.number().int().min(1) });

export const idParams = z.strictObject({ id: z.uuid() });
export const resolveMissSchema = z.strictObject({ answerId: z.uuid(), locale: localeSchema });

/** The questions CSV as text: a file of thousands of questions stays far below this. */
export const MAX_CSV_BYTES = 1024 * 1024;
export const importSchema = z.strictObject({ csv: z.string().min(1).max(MAX_CSV_BYTES) });
export const csvRowSchema = z.object({
  answer: z.string().max(200),
  language: localeSchema,
  question,
});

/** `ai*`: Gemini, for questions our own answers miss. Off until an admin switches it on. */
export const assistantSettingsSchema = z.strictObject({
  enabled: z.boolean(),
  aiEnabled: z.boolean().default(false),
  aiPerVisitorDay: z.number().int().min(1).max(1000).default(10),
  aiPerMonth: z.number().int().min(0).max(100_000).default(500),
});
export type AssistantSettings = z.infer<typeof assistantSettingsSchema>;
export const DEFAULT_ASSISTANT_SETTINGS: AssistantSettings = assistantSettingsSchema.parse({
  enabled: false,
});
