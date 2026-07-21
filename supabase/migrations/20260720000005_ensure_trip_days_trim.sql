-- Re-dating a trip should reshape its days: extend when lengthened, and trim
-- the tail when shortened. (Items on a trimmed day fall back to the Ideas
-- bucket via itinerary_items.day_id ON DELETE SET NULL.)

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
    v_count := 1;
  end if;

  if has_trip_role(p_trip_id, array['owner','editor']) then
    for i in 1..v_count loop
      v_date := case when v_trip.start_date is not null
                     then v_trip.start_date + (i - 1) else null end;
      insert into trip_days (trip_id, day_number, date)
      values (p_trip_id, i, v_date)
      on conflict (trip_id, day_number) do update set date = excluded.date;
    end loop;

    -- Trim days beyond the new length (trip was shortened).
    delete from trip_days where trip_id = p_trip_id and day_number > v_count;
  end if;

  return query
    select * from trip_days where trip_id = p_trip_id order by day_number;
end;
$$;
