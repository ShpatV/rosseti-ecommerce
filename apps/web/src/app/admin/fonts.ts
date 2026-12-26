import { Cormorant_Garamond, Inter } from 'next/font/google';

// Back-office fonts, in their own file: next/font preloads everything a layout's font
// module declares, and shoppers should not download these.

// Drawn for screens: clear at small sizes, and its figures line up in columns.
export const inter = Inter({
  subsets: ['latin'], // has ë, ç and €; rarer letters load only when a page shows one
  display: 'swap',
  variable: '--font-inter',
});

// Only for previews of the shop's own pages.
export const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  preload: false,
  variable: '--font-cormorant',
});
