-- The two endpoints have independent calendar dates and local wall-clock times.
-- Departure reuses reservation_date and start_time. Arrival reuses end_time.
alter table public.itinerary_items
  add column arrival_date date check (arrival_date is null or isfinite(arrival_date)),
  add column departure_timezone text,
  add column arrival_timezone text;
