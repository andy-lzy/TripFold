-- Local-only setup, applied by `supabase start` / `supabase db reset`.
-- NOT applied to the hosted project.
--
-- Why this exists: the migrations contain no GRANT statements. The hosted
-- project works because it was created while Supabase still auto-exposed new
-- public-schema tables to the Data API roles. That behaviour is off by default
-- for new projects and the `auto_expose_new_tables` compat flag is removed on
-- 2026-10-30, so a fresh stack has no table privileges and every request fails
-- with "permission denied for table ...".
--
-- These grants reproduce the legacy behaviour locally so e2e can run. RLS is
-- untouched and still decides which ROWS each user may see — grants only decide
-- whether the role may touch the table at all.
--
-- TODO: replace with a real migration so the schema is self-contained
-- everywhere (see docs/decisions.md).

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to anon, authenticated, service_role;
grant all privileges on all sequences in schema public to anon, authenticated, service_role;
grant all privileges on all functions in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to anon, authenticated, service_role;
