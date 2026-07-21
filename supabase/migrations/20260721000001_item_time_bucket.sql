-- Phase 1 step 4: part-of-day buckets.
-- time_bucket groups an item into Morning/Afternoon/Evening; NULL = "Anytime".
-- Coexists with the optional exact start_time.
alter table public.itinerary_items
  add column time_bucket text
  check (time_bucket in ('morning', 'afternoon', 'evening'));
