import type { Metadata, Viewport } from 'next';
import { Jost } from 'next/font/google';
import '@/styles/globals.css';

// Self-hosted at build time (no request to Google from shoppers' browsers).
// Jost is a geometric sans in the Futura tradition, close to the wordmark.
const jost = Jost({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-jost',
});

export const metadata: Metadata = {
  title: { default: 'Rosseti — Elegant menswear', template: '%s · Rosseti' },
  description: 'Suits, coats, knitwear and leather shoes. Rosseti KS, Prishtina.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#111111' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sq" className={jost.variable}>
      <body>{children}</body>
    </html>
  );
}
