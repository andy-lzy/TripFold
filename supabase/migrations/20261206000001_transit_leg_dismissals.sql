-- Keep these choices with the trip when its calendar dates change.
alter table public.trips
  add column outbound_not_needed boolean not null default false,
  add column return_not_needed boolean not null default false;
