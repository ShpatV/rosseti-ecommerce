import { Instrument_Serif, Plus_Jakarta_Sans } from 'next/font/google';

// Storefront fonts, self-hosted at build time (no request to Google from shoppers'
// browsers). Only `latin` is preloaded: it covers English and Albanian (ë, ç).

// High-contrast editorial serif for headlines. One weight by design: size and
// space carry the hierarchy, not boldness.
export const instrument = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-instrument',
});

// Crisp geometric sans for navigation, buttons, forms and prices (variable font: one file).
export const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta',
});
