/**
 * Locally stored product photos (MEDIA_STORAGE=local), streamed from the API.
 * A real route (not a rewrite) so the Next image optimizer can read them.
 * In production photos come from the R2/CDN domain and never reach this route.
 */
const FILE = /^[0-9a-f-]{36}\.webp$/;

const apiBase = () =>
  process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const notFound = () => new Response('Not found', { status: 404 });

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILE.test(file)) return notFound();
  const upstream = await fetch(`${apiBase()}/media/products/${file}`, { cache: 'no-store' });
  if (!upstream.ok || !upstream.body) return notFound();
  return new Response(upstream.body, {
    headers: {
      'content-type': 'image/webp',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  });
}
