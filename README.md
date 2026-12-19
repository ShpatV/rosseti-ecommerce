# Rosseti KS e-commerce

Custom, Shopify-free storefront and back office for **Rosseti KS** (Prishtina).
Secure N-tier, test-driven, no Redis. Architecture: [docs/architecture.md](docs/architecture.md).

| Path       | What                                                                             |
| ---------- | -------------------------------------------------------------------------------- |
| `apps/web` | Next.js 16 storefront + `/admin` back office (App Router, TypeScript)            |
| `apps/api` | Fastify 5 API (background jobs run in-process), Prisma 7, PostgreSQL 16, pg-boss |
| `infra/`   | nginx load balancer config, Postgres role notes                                  |

## Quick start

Requirements: Node 22+, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @rosseti/api db:deploy   # migrations
pnpm --filter @rosseti/api db:seed     # sample product
pnpm dev                               # web :3000, api :4000
```

Full production-like stack (2× web, 2× api with in-process background jobs, load balancer):

```bash
docker compose up --build    # http://localhost:8080
```

## Tests (TDD)

```bash
pnpm test:unit          # fast, no database
pnpm test:integration   # real Postgres via Testcontainers (needs Docker)
pnpm test               # everything
```

No Docker? Point integration tests at any Postgres:
`TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/rosseti_test pnpm test:integration`

Workflow: write a failing test, make it pass, refactor. CI runs lint, typecheck,
unit, integration, builds, and Docker images on every pull request.

## Feature roadmap

| Area                          | Storefront                                            | Admin                                  |
| ----------------------------- | ----------------------------------------------------- | -------------------------------------- |
| Product & category management | `/shop`, `/shop/[category]`, `/products/[slug]`       | `/admin/products`, `/admin/categories` |
| Advanced filtering            | URL-driven filters (size, color, price, sort, search) |                                        |
| Cart & checkout               | `/cart`, `/checkout` (COD, card on delivery)          |                                        |
| Orders & inventory            |                                                       | `/admin/orders`, `/admin/inventory`    |
| Customer accounts             | `/account`, `/account/orders`, `/login`               | `/admin/customers`                     |
| Promotions & discount codes   |                                                       | `/admin/promotions`                    |
| Analytics & sales reports     |                                                       | `/admin/analytics`                     |
| Dashboard                     |                                                       | `/admin`                               |

Done in this foundation: zero-oversell checkout API, security baseline, RLS, job queue.
Each remaining area lands as its own test-first PR.
