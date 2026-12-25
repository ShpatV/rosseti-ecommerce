import type { Metadata, Viewport } from 'next';
import { cormorant, inter } from './fonts';
import '@/styles/globals.css';
import '@/styles/admin-theme.css';

// The back office has its own root layout: English only, never indexed.
export const metadata: Metadata = {
  title: { default: 'Rosseti Admin', template: '%s · Rosseti Admin' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#e4e6fc' };

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable}`}>
      <body className="admin-theme">{children}</body>
    </html>
  );
}
