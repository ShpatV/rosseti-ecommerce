# Storefront standards: images, performance, UX patterns

Every storefront and admin PR follows these. Reviewers check them.

## Visual language

- **Palette**: alabaster canvas, espresso ink, taupe secondary text, bronze for marks only. Use the tokens;
  `--color-accent` is too light for small text, use `--color-accent-strong`.
- **Type**: Instrument Serif for headlines and category names, Plus Jakarta Sans for everything else.
  Labels and buttons are sentence case. Prices and counts use tabular figures.
- **The wordmark is the logo artwork** (`Wordmark`), never set in a font.
- **Hairlines, not boxes**: 1px `--color-border`, corners 0-2px, pills only for filters, facts and the language switch.
- **Shared parts**, so a page never draws its own (`styles/design-system.test.ts` checks this):
  - Text fields: the `.input` class. Outline in `--color-control` (3:1), one frame that darkens on focus, never a second ring.
  - Buttons: `.btn` with `.btn-dark`, `.btn-outline` or `.btn-light`. `.btn-lg` is for the step that buys. One dark button per group.
  - Dropdowns: `Select` from `components/ui`, in the back office too. Don't set `appearance` on a select elsewhere:
    it brings the browser's own list back.
  - Messages: `.message`, with `data-tone="success"` or `"danger"`. Empty pages: `.empty-state` with `.empty-title`.
  - Icons: `Icon`, never a typed ×, +, ‹ or ✓.
  - A chosen card or size has a 2px ink frame. Hover looks sit inside `@media (hover: hover)`, or they stick after a tap.
- **Motion**: transform and opacity only, `--ease-silk`, and always off for `prefers-reduced-motion`.
- The hero runs under the header when it is the first homepage section (`data-lead-hero`).
- The back office has its own look: `admin-theme.css` pins its fonts and colours, so storefront token changes don't reach it.
  One colour, espresso, with camel for charts; amber and red only for warnings. Cards are see-through (`--glass`),
  anything that floats over content uses `--glass-solid`; no blur and no coloured shadows.
- Back-office parts: menus and dialogs come from Base UI (`@base-ui/react`, unstyled) with our CSS modules. Reuse
  `RowMenu` (row actions), `Dialog` (forms over a list), `ConfirmButton` (steps that cannot be undone) and
  `SearchField` / `Pager` / `Thumb`. One espresso `.primary` button per view, white `.secondary` beside it, amounts
  right-aligned with `.num`, and `.stackTable` plus `data-label` so tables become cards on phones.

## Images: small files, sharp pictures

- Originals go to Cloudflare R2 at full quality (long edge ≥ 2000 px, sRGB). Never upload pre-compressed images.
- Delivery goes through `next/image` with the custom loader (`src/lib/image-loader.ts`): Cloudflare
  resizes at the edge, picks **AVIF or WebP** per browser, strips metadata and caches every size.
- Quality is **80** by default (visually lossless for apparel photography), **85** for the product hero,
  and 90 for zoom. Don't go below 75.
- Always pass `sizes` that match the layout, so phones never download desktop images.
- Mark only the above-the-fold image `priority` (product hero, first grid row). Everything else lazy-loads.
- Fixed aspect-ratio boxes (3:4 for products) so nothing shifts while images load (CLS 0).
- Every image has meaningful `alt` text.

## Performance budgets (mobile, 4G)

| Metric                     | Budget              |
| -------------------------- | ------------------- |
| LCP                        | < 2.0 s             |
| CLS                        | < 0.05              |
| INP                        | < 200 ms            |
| JS per route (gzip)        | < 150 KB            |
| API p95 (cached / dynamic) | < 100 ms / < 250 ms |

How we hit them:

- Server Components by default. `'use client'` only for interactive leaves (filters, variant picker, cart).
- Catalog API responses carry `s-maxage=60, stale-while-revalidate=300`, so Cloudflare serves drops.
  Next.js fetches use `revalidate: 60`. Stock is re-checked at checkout, so caching can't oversell.
- Every list query is paginated (max 60) and backed by an index. Run `EXPLAIN` on new queries.
- No layout-shifting skeletons: loading states mirror the real layout.

## E-commerce UX patterns

- **Mobile first** (most traffic comes from Instagram): 2-column grid on phones, 44 px minimum tap targets,
  and filters behind a sticky "Filters" button (sort beside it) on mobile but in a sidebar on desktop.
- **URL-driven filters**: every filter and sort lives in the query string, so views are shareable,
  back-button safe and cacheable.
- **Category first**: "All products" offers categories, price and availability. Size and color filters
  appear inside a category or a search.
- **Faceted filtering** with counts. Each group's counts follow the other groups' filters, and options
  that would show nothing are switched off. Chosen filters show above the products, each removable.
  Selecting a filter resets to page 1.
- **Variant picker**: color then size. Sold-out sizes stay visible but crossed out and disabled.
  Show a "only a few left" hint and never the exact stock.
- **Clear availability**: "Sold out" badges on cards, and an add-to-bag button that says what's missing ("Select a size").
- **Persistent bag** in the browser, re-validated and re-priced by the API at checkout.
- **SEO**: canonical URLs, Open Graph images, and `Product` JSON-LD with price and availability.
- **Accessibility**: skip link, landmarks, labelled controls, visible focus, `aria-live` for results and cart updates,
  and `prefers-reduced-motion` respected.
- **Money**: integer cents, formatted `1.234,56 €` by `formatPrice` (deterministic on server and client).

## Code patterns

- API: routes (validate with zod) → services (business rules) → repositories (Prisma). Dependencies are
  injected in `buildApp()`.
- Web: `lib/` holds pure, unit-tested logic (filters, cart, money). Components stay thin.
- Design tokens only (`styles/tokens.css`). No hard-coded colors or spacing in components.

## Languages (English first, Albanian optional)

- Routes live under `app/[locale]/(storefront)`. The proxy rewrites clean URLs to `/en/...`,
  redirects `/en/...` back to the clean URL (one address per page) and serves `/sq/...` as is.
  A shopper who picked Albanian (`rks_locale=sq` cookie) is sent to the `/sq` version.
- Text comes from `src/i18n/dictionaries/{en,sq}.ts`. Server components take a `locale` prop and
  use `translator(locale)`; client components use `useI18n()`. Both return `t` and `href()`.
- Every page sets `alternates: alternatesFor(path, locale)` so Google gets a canonical URL and
  `hreflang` links for both languages.
- Product names, descriptions, categories and banners are entered once in the admin and shown
  as entered. Per-language product content is a later step.
- The admin has its own root layout and is English only.
