import { Cormorant_Garamond, Jost } from 'next/font/google';

// Self-hosted at build time (no request to Google from shoppers' browsers).
// Jost is a geometric sans in the Futura tradition, close to the wordmark.
export const jost = Jost({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-jost',
});

// Cormorant Garamond: a high-contrast tailoring-house serif for editorial
// headlines (hero, section titles, product names), set against the Jost caps.
export const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-cormorant',
});
