import { Cormorant_Garamond, Jost } from 'next/font/google';

// Back-office fonts, in their own file: next/font preloads everything a layout's font
// module declares, and shoppers should not download these.

export const jost = Jost({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-jost',
});

export const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-cormorant',
});
