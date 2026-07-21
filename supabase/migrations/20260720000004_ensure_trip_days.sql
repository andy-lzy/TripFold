-- Phase 1 step 1: materialize a trip's days.
-- ensure_trip_days generates Day 1..N (from the trip's date span, or a single
-- Day 1 when undated), idempotently, and returns them ordered. Editors get the
-- days created/re-dated; viewers just read whatever exists.

create or replace function public.ensure_trip_days(p_trip_id uuid)
returns setof public.trip_days
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip  public.trips;
  v_count int;
  i       int;
  v_date  date;
begin
  if not has_trip_role(p_trip_id, array['owner','editor','viewer']) then
    raise exception 'Not authorized';
  end if;

  select * into v_trip from trips where id = p_trip_id;
  if not found then
    raise exception 'Trip not found';
  end if;

  if v_trip.start_date is not null then
    v_count := (coalesce(v_trip.end_date, v_trip.start_date) - v_trip.start_date) + 1;
  else
    v_count := 1;  -- undated trip: at least one day to plan against
  end if;

  -- Only editors mutate; viewers fall through to the read below.
  if has_trip_role(p_trip_id, array['owner','editor']) then
    for i in 1..v_count loop
      v_date := case when v_trip.start_date is not null
                     then v_trip.start_date + (i - 1) else null end;
      insert into trip_days (trip_id, day_number, date)
      values (p_trip_id, i, v_date)
      on conflict (trip_id, day_number) do update set date = excluded.date;
    end loop;
  end if;

  return query
    select * from trip_days where trip_id = p_trip_id order by day_number;
end;
$$;
