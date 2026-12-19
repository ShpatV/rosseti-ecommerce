# PostgreSQL roles

| Role              | Used by                 | Can do                                                                                 |
| ----------------- | ----------------------- | -------------------------------------------------------------------------------------- |
| `rosseti` (owner) | migration job only      | DDL, migrations, installs pg-boss schema                                               |
| `rosseti_app`     | API + worker at runtime | Row reads/writes only. No DDL, no `_prisma_migrations`, subject to RLS (`NOBYPASSRLS`) |

`pnpm --filter @rosseti/api db:provision` creates/updates `rosseti_app` and applies
`apps/api/prisma/sql/grant-app-role.sql`. Run it after every `prisma migrate deploy`
(the `migrate` service in docker-compose and the deploy pipeline do this).

In production use a managed Postgres with a synchronous standby in another zone
(automatic failover), PITR backups, and a read replica for analytics.
