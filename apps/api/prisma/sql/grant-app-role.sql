-- Least-privilege grants for the runtime role used by the API and worker.
-- The role itself is created by `pnpm db:provision` (or your cloud console).
-- It can read/write rows but cannot change the schema, drop tables,
-- bypass RLS or touch Prisma's migration history.
-- Idempotent: safe to run after every migration.

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO rosseti_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rosseti_app;
REVOKE ALL ON TABLE "_prisma_migrations" FROM rosseti_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rosseti_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rosseti_app;

-- pg-boss job queue (installed by the migrator, used by the app).
GRANT USAGE ON SCHEMA pgboss TO rosseti_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO rosseti_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA pgboss TO rosseti_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss TO rosseti_app;

-- Audit log is append-only for the application.
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "AuditLog" FROM rosseti_app;
