-- Fix: creating a trip via `.insert().select()` failed RLS because the
-- owner-membership (which the SELECT policy checks) was created by an
-- AFTER-INSERT trigger that fires only after the insert-and-return statement
-- completes — so the row was invisible at read-back time.
--
-- Replace the trigger with an atomic SECURITY DEFINER function that inserts
-- the trip AND the owner membership together and returns the row. Keeps the
-- SELECT policy purely membership-based (no created_by fast-path that could
-- leak a trip to a later-removed collaborator).

drop trigger if exists trg_trips_add_owner on public.trips;
drop function if exists public.add_trip_owner();
drop function if exists public.debug_auth();

create or replace function public.create_trip(
  p_name text,
  p_destination text default null,
  p_start_date date default null,
  p_end_date date default null
) returns public.trips
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_trip public.trips;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into trips (name, destination, start_date, end_date, created_by)
  values (p_name, nullif(p_destination, ''), p_start_date, p_end_date, v_uid)
  returning * into v_trip;

  insert into trip_members (trip_id, user_id, role)
  values (v_trip.id, v_uid, 'owner');

  return v_trip;
end;
$$;
