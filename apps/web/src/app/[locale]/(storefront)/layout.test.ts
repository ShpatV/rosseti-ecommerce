import { dynamic } from './layout';

// The API is not running during `next build`: a storefront page prerendered then
// is saved with an empty menu and footer, and served again after every restart.
it('renders storefront pages per request, never at build time', () => {
  expect(dynamic).toBe('force-dynamic');
});
