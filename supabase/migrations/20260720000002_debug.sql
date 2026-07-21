-- TEMPORARY diagnostic — dropped in the next migration.
create or replace function public.debug_auth()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'uid', auth.uid(),
    'role', auth.role(),
    'trips_policies', (
      select jsonb_agg(jsonb_build_object('policy', policyname, 'cmd', cmd, 'qual', qual, 'with_check', with_check))
      from pg_policies where schemaname = 'public' and tablename = 'trips'
    )
  );
$$;
