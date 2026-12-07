-- Explicit privileges for TripFold objects. RLS still controls row access.
-- Works without seed.sql or platform-specific automatic grants. Also removes
-- excess privileges left on these objects by the former local seed.
-- New objects must declare their own grants in their creating migration.
grant usage on schema public to authenticated, service_role;

revoke all on table public.trips, public.trip_members, public.trip_days,
  public.itinerary_items, public.share_links from public, anon, authenticated;

grant select, insert, update, delete on table public.trips, public.trip_days,
  public.itinerary_items, public.share_links to authenticated;
-- Membership writes belong to SECURITY DEFINER RPCs, not the client.
grant select on table public.trip_members to authenticated;
grant select, insert, update, delete on table public.trips, public.trip_members,
  public.trip_days, public.itinerary_items, public.share_links to service_role;

revoke all on function public.create_trip(text, text, date, date),
  public.ensure_trip_days(uuid), public.has_trip_role(uuid, text[]),
  public.set_updated_at() from public, anon, authenticated;
grant execute on function public.create_trip(text, text, date, date),
  public.ensure_trip_days(uuid), public.has_trip_role(uuid, text[])
  to authenticated, service_role;
-- set_updated_at is invoked only as a trigger; no client EXECUTE is needed.
