-- Booking calendar dates survive re-dating/trimming itinerary days.
alter table public.itinerary_items
  add column stay_check_in date,
  add column stay_check_out date,
  add constraint stay_dates_valid check (
    (stay_check_in is null and stay_check_out is null)
    or (type = 'lodging' and stay_check_in is not null and stay_check_out is not null
        and isfinite(stay_check_in) and isfinite(stay_check_out)
        and stay_check_out > stay_check_in)
  );

create table public.stay_night_overrides (
  trip_id uuid not null references public.trips(id) on delete cascade,
  night date not null check (isfinite(night)),
  reason text not null default 'No stay needed' check (length(trim(reason)) between 1 and 200),
  primary key (trip_id, night)
);
alter table public.stay_night_overrides enable row level security;
create policy stay_overrides_read on public.stay_night_overrides for select
  using (public.has_trip_role(trip_id, array['owner','editor','viewer']));
create policy stay_overrides_write on public.stay_night_overrides for all
  using (public.has_trip_role(trip_id, array['owner','editor']))
  with check (public.has_trip_role(trip_id, array['owner','editor']));
revoke all on public.stay_night_overrides from public, anon, authenticated;
grant select, insert, update, delete on public.stay_night_overrides to authenticated, service_role;
