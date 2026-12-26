# Rosseti KS — platform architecture

Secure N-tier, stateless, horizontally scaled. **No Redis**: PostgreSQL is the
only stateful service (data + job queue). Caches are in-process per service and
added only where measurements show a need.

## Tiers

| Tier            | What                                                                                                                                                                                | Scales by                              | Failure of one instance                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| Edge            | Cloudflare: DNS, TLS, WAF, DDoS, bot management, CDN, R2 images                                                                                                                     | Anycast (global)                       | Absorbed by Cloudflare                                            |
| Load balancer   | Managed cloud LB (multi-zone). Locally: nginx                                                                                                                                       | Managed                                | Managed LB is redundant by design                                 |
| Presentation    | `apps/web` Next.js (SSR/ISR). No DB access                                                                                                                                          | Replicas (min 2, multi-zone)           | LB health check removes it                                        |
| API             | `apps/api` Fastify. Stateless, JWT in HttpOnly cookie                                                                                                                               | Replicas (min 2, autoscale on CPU/RPS) | LB `/ready` check removes it; in-flight requests drain on SIGTERM |
| Background jobs | Run **inside the API replicas** by default (`RUN_JOBS_IN_API=true`), so no extra service to pay for: email/SMS/WhatsApp, invoices, courier sync. Can move to `dist/worker.js` later | With the API                           | pg-boss re-delivers the job to another replica                    |
| Data            | PostgreSQL 16 primary + synchronous standby (other zone) + read replica                                                                                                             | Vertical, read replicas                | Automatic failover to standby; PITR backups                       |

**No single point of failure:** every stateless tier runs ≥ 2 replicas across
zones behind a health-checked LB; the database uses managed HA (standby +
automatic failover); Cloudflare fronts everything. Rolling deploys replace
replicas one at a time (`/health` liveness, `/ready` readiness, graceful
shutdown).

## Inside the API (SOLID)

```
routes (presentation)  -> validate with zod, map HTTP <-> service calls
services (business)    -> OrderService: checkout rules, one transaction
repositories (data)    -> InventoryRepository: the only code that touches stock
```

- Single responsibility per layer; dependencies are injected in `buildApp()`
  (`prisma`, `JobPublisher`), so tests swap them freely (dependency inversion).
- `JobPublisher` is an interface: pg-boss today, anything else later.

## Zero-oversell checkout

One transaction: `SET LOCAL app.role` → for each line, sorted by id:
`UPDATE "ProductVariant" SET stockQty = stockQty - q WHERE id = $1 AND stockQty >= q`
→ 0 rows = `409 OUT_OF_STOCK` and full rollback → snapshot prices → insert
order + items → enqueue `order.created` **in the same transaction** (pg-boss
outbox). A `CHECK (stockQty >= 0)` constraint is the last line of defence.
Proven by tests that race 50 shoppers for 10 units.

## Security

- Edge: Cloudflare WAF + rate limiting (global). API: per-replica rate limits, stricter on checkout.
- Helmet headers (HSTS, CSP `default-src 'none'`), CORS allow-list, 100 KB body limit.
- zod strict schemas: unknown fields rejected (clients cannot send prices or status).
- JWT in `HttpOnly; Secure; SameSite=Strict` cookie; role checks via `requireRole()`.
- Errors never leak internals; logs redact cookies and auth headers.
- PostgreSQL: runtime role `rosseti_app` has DML only (no DDL, no migration table, `NOBYPASSRLS`).
  Row Level Security on `Customer`, `Order`, `OrderItem`: a customer session sees only its own rows,
  no context sees nothing. Context is `SET LOCAL`, so it cannot leak across pooled connections.
- Prisma parameterized queries everywhere.

## Performance

- Indexes for listing (`status, categoryId, createdAt`), price sort, size/color filters,
  customer order history; trigram GIN index on product name for search
  (move to Meilisearch past ~10k SKUs).
- ISR/CDN caching for product pages so drops hit Cloudflare, not the API.
- Storefront pages render per request with their API data cached for 60 s. None is prerendered: the API is
  not running during the build, so the page would be saved with an empty menu.

## Recommendations and "Most viewed"

- "Picked for you": the browser keeps the last 8 products viewed (only with the "Personal suggestions"
  consent) and asks `GET /v1/recommendations?recent=...`. Postgres scores in-stock products by category,
  colour, price and what others viewed together (`CatalogRepository.rankSimilar`). No AI service, no extension.
- With analytics consent, product pages send an anonymous beacon. `InterestService` adds views up in memory
  and saves totals every 5 s (`ProductViewHourly`, `ProductCoView`), so a drop never queues on one row.
  No shopper or visit id is sent or stored. Admin > Most viewed draws the heatmaps.

## Chat assistant

Answers shoppers from staff-written answers and the live catalog; see [assistant.md](assistant.md).

## Environments

| Env        | Where config lives                                   | Notes                                      |
| ---------- | ---------------------------------------------------- | ------------------------------------------ |
| local      | `apps/*/.env` from `.env.example`, `docker compose`  |                                            |
| test       | Testcontainers Postgres (or `TEST_DATABASE_URL`)     | CI runs this on every PR                   |
| staging    | GitHub Environment `staging` secrets/vars            | Production-like, separate DB               |
| production | GitHub Environment `production` (required reviewers) | `JWT_SECRET` example value refused at boot |
