import type { ProductQuery, Vocabulary } from './product-query.js';

/** What a question is about, in our own terms. Never text for a shopper. */
export type Reading =
  /** Position in `savedQuestions`. */
  { kind: 'answer'; index: number } | { kind: 'products'; query: ProductQuery } | { kind: 'none' };

/** Understands a question our own matching missed. Throws when it cannot be reached. */
export interface QuestionReader {
  read(input: { question: string; savedQuestions: string[]; vocab: Vocabulary }): Promise<Reading>;
}
