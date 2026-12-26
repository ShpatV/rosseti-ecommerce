# Rosseti KS e-commerce

Custom, Shopify-free storefront and back office for **Rosseti KS** (Prishtina).
Secure N-tier, test-driven, no Redis. Architecture: [docs/architecture.md](docs/architecture.md).

| Path       | What                                                                             |
| ---------- | -------------------------------------------------------------------------------- |
| `apps/web` | Next.js 16 storefront + `/admin` back office (App Router, TypeScript)            |
| `apps/api` | Fastify 5 API (background jobs run in-process), Prisma 7, PostgreSQL 16, pg-boss |
| `infra/`   | nginx load balancer config, Postgres role notes                                  |

## Run the shop locally

Requirements: Node 22+, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
docker compose up -d postgres mailpit        # database + test inbox
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
echo 'SMTP_URL=smtp://localhost:1025' >> apps/api/.env
echo 'SHOP_NOTIFY_EMAIL=orders@rosseti-ks.com' >> apps/api/.env
pnpm --filter @rosseti/api db:deploy         # migrations
pnpm --filter @rosseti/api db:seed           # demo catalog, categories, banners
```

Create your admin login. The password is read from a prompt, so it never
lands in your shell history:

```bash
read -rsp 'Admin password (10+ chars): ' STAFF_PASSWORD && export STAFF_PASSWORD
STAFF_EMAIL=you@rosseti-ks.com STAFF_NAME="Your name" pnpm --filter @rosseti/api staff:create
unset STAFF_PASSWORD
```

Start everything:

```bash
pnpm dev        # shop http://localhost:3000 · admin http://localhost:3000/admin · api :4000
```

| What            | Where                                                                |
| --------------- | -------------------------------------------------------------------- |
| Shop (English)  | http://localhost:3000                                                |
| Shop (Albanian) | http://localhost:3000/sq                                             |
| Admin           | http://localhost:3000/admin                                          |
| Order emails    | http://localhost:8025 (Mailpit: nothing is really sent)              |
| Product photos  | uploaded in Admin → Products; stored in `apps/api/media` locally     |
| SEO             | http://localhost:3000/sitemap.xml · http://localhost:3000/robots.txt |

Full production-like stack (2× web, 2× api with in-process background jobs,
load balancer, Mailpit):

```bash
docker compose up --build    # http://localhost:8080, inbox http://localhost:8025
docker compose exec -e STAFF_EMAIL=you@rosseti-ks.com -e STAFF_PASSWORD api node dist/db/create-staff-cli.js
```

### Going live: what to plug in

Nothing below costs money to run locally; each is one setting in production.

| Setting                                          | What it does                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `DATABASE_URL` (as `rosseti_app`)                | Managed Postgres; the runtime role can't bypass RLS                                        |
| `MEDIA_STORAGE=s3`, `S3_*`, `MEDIA_PUBLIC_URL`   | Product photos in Cloudflare R2                                                            |
| `NEXT_PUBLIC_IMAGE_CDN`, `IMAGE_REMOTE_HOSTS`    | Cloudflare resizing to AVIF/WebP at the edge                                               |
| `SMTP_URL`, `MAIL_FROM`, `SHOP_NOTIFY_EMAIL`     | Real order emails through any SMTP provider                                                |
| `DELIVERY_FEE_CENTS`, `FREE_DELIVERY_FROM_CENTS` | Starting delivery price and free-delivery threshold; change them later in Admin > Settings |
| `NEXT_PUBLIC_SITE_URL`, `SHOP_URL`               | Public address used in sitemap, canonical links and email                                  |
| `INTERNAL_API_TOKEN` (API and web)               | Server-rendered catalog reads skip the per-IP rate limit (they all come from one IP)       |
| `METRICS_TOKEN`                                  | Turns on `GET /metrics` for Prometheus; see [docs/monitoring.md](docs/monitoring.md)       |

## Tests (TDD)

```bash
pnpm test:unit          # fast, no database
pnpm test:integration   # real Postgres via Testcontainers (needs Docker)
pnpm test               # everything
```

No Docker? Point integration tests at any Postgres:
`TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/rosseti_test pnpm test:integration`

End to end, performance and load (against a running, seeded stack):

```bash
pnpm --filter @rosseti/e2e e2e          # Playwright: shopping, consent, SEO, admin
npx @lhci/cli autorun                   # Lighthouse budgets (lighthouserc.json)
k6 run perf/storefront.k6.js            # load smoke test; PROFILE=load or stress for more
```

Workflow: write a failing test, make it pass, refactor. CI runs lint, typecheck,
unit, integration, a dependency audit and secret scan, Playwright end-to-end tests,
Lighthouse budgets, a k6 load smoke test, builds, and Docker images on every pull request.

## Features

| Area                          | Storefront                                                                                 | Admin                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Product & category management | `/shop`, `/shop/[category]`, `/products/[slug]`                                            | `/admin/products` (photo uploads), `/admin/categories`           |
| Advanced filtering & search   | URL-driven filters (size, color, price, sale, stock), search that knows Albanian and typos |                                                                  |
| Cart & checkout               | `/cart`, `/checkout` (cash or card on delivery, discount codes)                            |                                                                  |
| Orders & inventory            | order emails (EN/SQ)                                                                       | `/admin/orders`, `/admin/inventory`                              |
| Custom made (Me porosi)       | `/custom` builder, `/custom/request/[key]` private link                                    | `/admin/custom`, `/admin/custom/options`                         |
| Customer accounts             | `/login`, `/account`, `/account/orders`                                                    | `/admin/customers`                                               |
| Sales & discount codes        | old price crossed out, `/shop?sale=true`                                                   | `/admin/promotions` (a category or the whole shop), each product |
| Product reviews               | on the product page, buyers only                                                           | `/admin/reviews` (approve before showing)                        |
| Analytics & sales reports     |                                                                                            | `/admin` dashboard, `/admin/analytics`                           |
| Languages                     | English at clean URLs, Albanian under `/sq`                                                | English                                                          |
| SEO                           | sitemap with hreflang, robots, product structured data                                     |                                                                  |
