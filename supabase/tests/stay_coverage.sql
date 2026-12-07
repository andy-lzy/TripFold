begin;
insert into auth.users (id) values ('20000000-0000-0000-0000-000000000001'), ('20000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
select set_config('test.trip_id', (public.create_trip('Stay test', null, '2026-10-01', '2026-10-10')).id::text, true);
insert into public.stay_night_overrides(trip_id, night) values (current_setting('test.trip_id')::uuid, '2026-10-09');
insert into public.itinerary_items(trip_id,title,type,order_key,stay_check_in,stay_check_out) values (current_setting('test.trip_id')::uuid,'Hotel','lodging','a0','2026-10-01','2026-10-09');
do $$ begin
  begin
    update public.itinerary_items set stay_check_out = stay_check_in where trip_id = current_setting('test.trip_id')::uuid;
    raise exception 'Zero nights accepted';
  exception when check_violation then null; end;
  begin
    update public.itinerary_items set stay_check_in = null where trip_id = current_setting('test.trip_id')::uuid;
    raise exception 'Incomplete dates accepted';
  exception when check_violation then null; end;
  begin
    update public.itinerary_items set type = 'note' where trip_id = current_setting('test.trip_id')::uuid;
    raise exception 'Non-stay dates accepted';
  exception when check_violation then null; end;
end $$;
reset role;
insert into public.trip_members(trip_id,user_id,role) values (current_setting('test.trip_id')::uuid,'20000000-0000-0000-0000-000000000002','viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
do $$ declare affected int; begin
  if (select count(*) from public.stay_night_overrides) <> 1 then raise exception 'Viewer cannot read override'; end if;
  delete from public.stay_night_overrides;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Viewer deleted override'; end if;
  begin
    insert into public.stay_night_overrides(trip_id,night) values (current_setting('test.trip_id')::uuid,'2026-10-08');
    raise exception 'Viewer inserted override';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from public.trip_members where user_id='20000000-0000-0000-0000-000000000002';
set local role authenticated;
do $$ begin
  if exists(select 1 from public.stay_night_overrides) then raise exception 'Outsider read override'; end if;
end $$;
rollback;
