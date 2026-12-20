# Monitoring, performance and load testing

Everything here is free: Prometheus and Grafana run in Docker next to the shop
(or use the Grafana Cloud free tier), and nothing sends data to third parties.

## What is measured

| Signal                    | Where                                                     | Notes                                                              |
| ------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| Liveness / readiness      | `GET /health`, `GET /ready` (API)                         | Load balancer and uptime checks; `/ready` fails when Postgres does |
| Request rate, errors, p95 | `http_request_duration_seconds{method,route,status_code}` | Labelled by route pattern (`/v1/products/:slug`), never raw paths  |
| Unexpected errors         | `http_unhandled_errors_total`, JSON logs                  | 500 responses carry `requestId`; search the logs for it            |
| Runtime                   | `nodejs_eventloop_lag_*`, heap, GC, `process_*`           | prom-client defaults                                               |
| Database                  | `db_up`                                                   | Checked on every scrape                                            |
| Shoppers' Core Web Vitals | `web_vitals{name,page,rating}`                            | LCP, INP, CLS, FCP, TTFB; only after the shopper accepts analytics |
| Web server errors         | `src/instrumentation.ts` (`onRequestError`)               | One JSON line per failed render, with the error page's digest      |

Every request gets an `x-request-id` (kept from the load balancer when present).
nginx, the API and the web server log the same id, so one id finds a request
everywhere.

## Run it locally

```bash
docker compose --profile monitoring up --build
# Shop http://localhost:8080 · Prometheus http://localhost:9090 · Grafana http://localhost:3001
```

Grafana opens with the "Rosseti — API and storefront" dashboard. Alert rules live
in `infra/monitoring/alerts.yml`: API or database down, more than 1% 5xx,
p95 above 300 ms, checkout errors, a blocked event loop and LCP p75 above 2.5 s.
Send them to email or Telegram with Grafana alerting.

## Production

- Set `METRICS_TOKEN` (32+ characters). Without it `/metrics` is switched off in
  production. Prometheus sends it as a bearer token; nginx also refuses
  `/api/metrics` from outside.
- Point an uptime checker (UptimeRobot, Better Stack free tiers) at
  `https://<shop>/api/ready`.
- Ship container logs (JSON) to Grafana Loki or any log service.

## Performance budgets

`lighthouserc.json` runs in CI on the home, shop, product and an Albanian
category page. Accessibility, SEO and best practices must score at least 95 / 95 / 90 and
layout shift must stay under 0.1 (the build fails otherwise); performance below 85,
LCP above 2.5 s or more than 300 KB of script are warnings. The shop has no
third-party scripts, and the budget keeps it that way.

## Load testing

`perf/storefront.k6.js` mixes shoppers browsing pages and the API with a steady
stream of checkouts on the same few items (stock contention: every answer must be
201 or "sold out", never a 5xx).

```bash
k6 run perf/storefront.k6.js                 # smoke, 1 minute (runs in CI)
PROFILE=load k6 run perf/storefront.k6.js    # 50 shoppers for 10 minutes
PROFILE=stress k6 run perf/storefront.k6.js  # up to 400 shoppers
```

Thresholds: page p95 under 800 ms, API p95 under 300 ms, under 1% failed
requests. A load generator is a single IP, so run it against a staging stack
started with a high `RATE_LIMIT_MAX` and `CHECKOUT_RATE_LIMIT_MAX`, never
against the live shop.
