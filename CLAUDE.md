# Working in this repo

- TDD: add or change a failing test first, then the code. Integration tests hit real Postgres.
- API layering: routes -> services -> repositories. Only repositories touch Prisma models directly
  for stock; never decrement stock outside `InventoryRepository.reserve`.
- Every transaction touching `Customer`/`Order`/`OrderItem` must call `setRlsContext` first.
- No Redis. Jobs go through `JobPublisher` (pg-boss), inside the same transaction as the data.
- Money is integer euro cents. Validate all input with zod `strictObject`.
- Schema changes: `pnpm --filter @rosseti/api exec prisma migrate dev --create-only`, review SQL,
  then re-run `db:provision` so `rosseti_app` grants cover new tables.
- Storefront work follows docs/frontend-standards.md: AVIF/WebP via the image loader (quality 80),
  correct `sizes`, priority only above the fold, performance budgets, URL-driven filters, mobile first.
- Public catalog data is CDN-cacheable; never expose exact stock (only `available` / `lowStock`).
- i18n: English at clean URLs, Albanian under `/sq` (src/i18n). Never hard-code storefront text:
  add the key to `en.ts` and `sq.ts` (a test enforces parity) and build internal links with
  `href()` from `translator(locale)` / `useI18n()`. Admin stays English-only.
