-- Let itinerary_items.created_by default to the caller, so item inserts don't
-- have to pass it (and it always satisfies the RLS check created_by = auth.uid()).
alter table public.itinerary_items alter column created_by set default auth.uid();
