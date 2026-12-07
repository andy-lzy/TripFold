-- Run after migrations with psql -v ON_ERROR_STOP=1. Fixtures roll back.
begin;

do $$
declare t text; privilege text;
begin
  foreach t in array array['trips','trip_days','itinerary_items','share_links'] loop
    foreach privilege in array array['SELECT','INSERT','UPDATE','DELETE'] loop
      if not has_table_privilege('authenticated', 'public.' || t, privilege)
         or not has_table_privilege('service_role', 'public.' || t, privilege) then
        raise exception 'Missing % privilege on %', privilege, t;
      end if;
    end loop;
    if has_table_privilege('anon', 'public.' || t, 'SELECT')
       or has_table_privilege('authenticated', 'public.' || t, 'TRUNCATE') then
      raise exception 'Excess client privileges on %', t;
    end if;
  end loop;
  if not has_table_privilege('authenticated', 'public.trip_members', 'SELECT')
     or has_table_privilege('authenticated', 'public.trip_members', 'INSERT,UPDATE,DELETE') then
    raise exception 'Membership permissions must be read-only';
  end if;
  if has_function_privilege('anon', 'public.create_trip(text,text,date,date)', 'EXECUTE') then
    raise exception 'Anonymous create_trip must be denied';
  end if;
end $$;

insert into auth.users (id) values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002'),
  ('10000000-0000-0000-0000-000000000003');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select set_config('test.trip_id', (public.create_trip('Permissions test', null, '2026-10-01', '2026-10-02')).id::text, true);
select count(*) from public.ensure_trip_days(current_setting('test.trip_id')::uuid);
insert into public.itinerary_items (trip_id, title, type, order_key)
values (current_setting('test.trip_id')::uuid, 'Owner item', 'note', 'a0');
update public.itinerary_items set title = 'Owner updated' where trip_id = current_setting('test.trip_id')::uuid;
do $$ begin
  if (select count(*) from public.itinerary_items where trip_id = current_setting('test.trip_id')::uuid and title = 'Owner updated') <> 1 then
    raise exception 'Owner CRUD or update trigger failed';
  end if;
end $$;

reset role;
insert into public.trip_members (trip_id, user_id, role)
values (current_setting('test.trip_id')::uuid, '10000000-0000-0000-0000-000000000002', 'viewer');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
do $$
declare affected int;
begin
  if (select count(*) from public.trips where id = current_setting('test.trip_id')::uuid) <> 1 then
    raise exception 'Viewer cannot read shared trip';
  end if;
  update public.trips set name = 'Forbidden' where id = current_setting('test.trip_id')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Viewer wrote trip'; end if;
end $$;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
do $$ begin
  if exists (select 1 from public.trips where id = current_setting('test.trip_id')::uuid) then
    raise exception 'Outsider read private trip';
  end if;
  begin
    perform public.ensure_trip_days(current_setting('test.trip_id')::uuid);
    raise exception 'Outsider RPC succeeded';
  exception when raise_exception then
    if sqlerrm <> 'Not authorized' then raise; end if;
  end;
end $$;

set local role anon;
do $$ begin
  begin
    perform 1 from public.trips;
    raise exception 'Anonymous table access succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_trip('Forbidden');
    raise exception 'Anonymous RPC succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
delete from public.itinerary_items where trip_id = current_setting('test.trip_id')::uuid;
delete from public.trips where id = current_setting('test.trip_id')::uuid;
rollback;
